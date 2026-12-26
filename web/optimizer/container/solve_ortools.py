"""CP-SAT schedule optimizer. Reads one JSON request on stdin, writes one JSON response.

The Next.js API derives all options from the checked-in PDF catalog before calling
this process. Run directly with `python web/optimizer/container/solve_ortools.py < request.json`.
"""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from itertools import combinations
from typing import Any

from ortools.sat.python import cp_model


DAYS = ("lunes", "martes", "miercoles", "jueves", "viernes", "sabado")


def minutes(value: str) -> int:
    hours, minute = map(int, value.split(":"))
    return hours * 60 + minute


def overlaps(first: dict, second: dict) -> bool:
    return (
        first["dia"] == second["dia"]
        and minutes(first["inicio"]) < minutes(second["fin"])
        and minutes(second["inicio"]) < minutes(first["fin"])
    )


def allowed(option: dict, preferences: dict, lost_controls: set[str]) -> bool:
    if lost_controls.intersection(option["controls"]):
        return False
    day_off = preferences["blockedDay"]
    first = minutes(preferences["start"])
    last = minutes(preferences["end"])
    free_start = minutes(preferences["freeStart"])
    free_end = minutes(preferences["freeEnd"])
    for session in option["sessions"]:
        if session["dia"] not in DAYS:
            return False
        if session["dia"] == day_off:
            return False
        if minutes(session["inicio"]) < first or minutes(session["fin"]) > last:
            return False
        if preferences["requireFreeBlock"] and free_start < free_end:
            if minutes(session["inicio"]) < free_end and free_start < minutes(session["fin"]):
                return False
    return True


def teacher_allowed(option: dict, teacher_preferences: dict) -> bool:
    return not set(option.get("teachers", [])).intersection(teacher_preferences.get("vetoed", []))


def teacher_penalty(option: dict, teacher_preferences: dict) -> int:
    preferred = teacher_preferences.get("preferred", [])
    if not preferred:
        return 0
    ranks = [preferred.index(name) for name in option.get("teachers", []) if name in preferred]
    return 15 * min(ranks) if ranks else 45 * len(preferred)


def plan_metrics(options: list[dict], previous: dict[str, str], mode: str, teacher_preferences: dict | None = None) -> dict:
    by_day: dict[str, list[dict]] = defaultdict(list)
    for option in options:
        for session in option["sessions"]:
            by_day[session["dia"]].append(session)
    gap_minutes = 0
    campus_minutes = 0
    for sessions in by_day.values():
        earliest = min(minutes(session["inicio"]) for session in sessions)
        latest = max(minutes(session["fin"]) for session in sessions)
        occupied = sum(minutes(session["fin"]) - minutes(session["inicio"]) for session in sessions)
        campus_minutes += latest - earliest
        gap_minutes += latest - earliest - occupied
    changes = sum(
        previous.get(option["clave"]) not in (None, option["id"])
        for option in options
    ) if mode == "conservar" else 0
    days_used = len(by_day)
    teacher_preferences = teacher_preferences or {}
    unfavored = sum(teacher_penalty(option, teacher_preferences.get(option["clave"], {})) for option in options)
    return {
        "gapMinutes": gap_minutes,
        "campusMinutes": campus_minutes,
        "daysUsed": days_used,
        "score": 2 * gap_minutes + 0.25 * campus_minutes + 30 * days_used + 45 * changes + unfavored,
    }


def session_deviation(session: dict, preferences: dict) -> dict[str, int]:
    start = minutes(session["inicio"])
    end = minutes(session["fin"])
    earliest = minutes(preferences["start"])
    latest = minutes(preferences["end"])
    free_start = minutes(preferences["freeStart"])
    free_end = minutes(preferences["freeEnd"])
    return {
        "earlyMinutes": max(0, min(end, earliest) - start),
        "lateMinutes": max(0, end - max(start, latest)),
        "dayOffMinutes": end - start if session["dia"] == preferences["blockedDay"] else 0,
        "freeBlockMinutes": max(0, min(end, free_end) - max(start, free_start))
        if preferences["requireFreeBlock"] else 0,
    }


def plan_deviation(options: list[dict], preferences: dict) -> dict[str, int]:
    totals = {key: 0 for key in ("earlyMinutes", "lateMinutes", "dayOffMinutes", "freeBlockMinutes")}
    sessions = [session for option in options for session in option["sessions"]]
    for option in options:
        for session in option["sessions"]:
            for key, value in session_deviation(session, preferences).items():
                totals[key] += value
    totals["totalMinutes"] = sum(totals.values())
    totals["startShiftMinutes"] = max(0, minutes(preferences["start"]) - min(minutes(session["inicio"]) for session in sessions))
    totals["endShiftMinutes"] = max(0, max(minutes(session["fin"]) for session in sessions) - minutes(preferences["end"]))
    return totals


def suggest_relaxed(request: dict[str, Any]) -> dict[str, Any] | None:
    """Keep all subjects, lost controls and confirmations; soften only time filters."""
    courses = request["courses"]
    preferences = request["preferences"]
    lost_controls = set(request.get("lostControls", []))
    confirmed = request.get("confirmed", {})
    previous = request.get("previous", {})
    mode = request.get("mode", "desde-cero")
    teacher_preferences = request.get("teacherPreferences", {})
    available = [
        [option for option in course["bundles"]
         if not lost_controls.intersection(option["controls"])
         and teacher_allowed(option, teacher_preferences.get(course["clave"], {}))
         and all(session["dia"] in DAYS for session in option["sessions"])
         and (course["clave"] not in confirmed or confirmed[course["clave"]] == option["id"])]
        for course in courses
    ]
    if any(not group for group in available):
        return None

    model = cp_model.CpModel()
    flat = []
    for course_index, group in enumerate(available):
        variables = []
        for option_index, option in enumerate(group):
            variable = model.new_bool_var(f"r_{course_index}_{option_index}")
            variables.append(variable)
            flat.append((course_index, option, variable))
        model.add_exactly_one(variables)
    for left_index, (left_course, left, left_var) in enumerate(flat):
        for right_course, right, right_var in flat[left_index + 1:]:
            if left_course != right_course and any(
                overlaps(a, b) for a in left["sessions"] for b in right["sessions"]
            ):
                model.add(left_var + right_var <= 1)

    violation_terms = []
    violated_filter_terms = []
    for _, option, variable in flat:
        deviation = plan_deviation([option], preferences)
        violation_terms.append(deviation["totalMinutes"] * variable)
        violated_filter_terms.append(sum(deviation[key] > 0 for key in ("earlyMinutes", "lateMinutes", "dayOffMinutes", "freeBlockMinutes")) * variable)
    day_terms = []
    for day in DAYS:
        choices = [variable for _, option, variable in flat if any(session["dia"] == day for session in option["sessions"])]
        if choices:
            used = model.new_bool_var(f"relaxed_day_{day}")
            model.add_max_equality(used, choices)
            day_terms.append(used)
    # One minute outside a filter dominates all tie-break preferences.
    model.minimize(
        10_000_000 * sum(violation_terms)
        + 100_000 * sum(violated_filter_terms)
        + 1_000 * sum(day_terms)
        + 4 * sum(teacher_penalty(option, teacher_preferences.get(option["clave"], {})) * variable
                    for _, option, variable in flat)
        + sum(min(minutes(session["inicio"]) for session in option["sessions"]) * variable
              for _, option, variable in flat)
    )
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 4.0
    solver.parameters.num_search_workers = 4
    status = solver.solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None
    chosen = [option for _, option, variable in flat if solver.value(variable)]
    return {
        "plans": [{"bundleIds": [option["id"] for option in chosen],
                   **plan_metrics(chosen, previous, mode, teacher_preferences),
                   "deviation": plan_deviation(chosen, preferences)}],
        "relaxed": True,
        "capped": status == cp_model.FEASIBLE,
        "explored": solver.num_branches,
        "explanation": "No hay un horario que respete todos los filtros. Esta es la combinación sin choques que menos se aleja de ellos.",
    }


def feasible_subset(available: list[list[dict]], indices: tuple[int, ...]) -> bool | None:
    """Check only hard constraints; returns None when the time limit is inconclusive."""
    model = cp_model.CpModel()
    choices = []
    for index in indices:
        group = []
        for option in available[index]:
            variable = model.new_bool_var(f"f_{index}_{len(group)}")
            group.append(variable)
            choices.append((index, option, variable))
        model.add_exactly_one(group)
    for left_index, (left_course, left, left_var) in enumerate(choices):
        for right_course, right, right_var in choices[left_index + 1:]:
            if left_course != right_course and any(
                overlaps(a, b) for a in left["sessions"] for b in right["sessions"]
            ):
                model.add(left_var + right_var <= 1)
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 0.5
    solver.parameters.num_search_workers = 4
    status = solver.solve(model)
    if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return True
    if status == cp_model.INFEASIBLE:
        return False
    return None


def diagnose_infeasible(courses: list[dict], available: list[list[dict]]) -> dict:
    """Find a small conflicting set and closest workable course selections."""
    core = list(range(len(courses)))
    for index in tuple(core):
        trial = tuple(other for other in core if other != index)
        if trial and feasible_subset(available, trial) is False:
            core.remove(index)
    suggestions = []
    for drop_count in range(1, len(courses)):
        for omitted in combinations(range(len(courses)), drop_count):
            kept = tuple(index for index in range(len(courses)) if index not in omitted)
            if feasible_subset(available, kept) is True:
                suggestions.append({
                    "removeKeys": [courses[index]["clave"] for index in omitted],
                    "removeNames": [courses[index]["materia"] for index in omitted],
                })
                if len(suggestions) >= 3:
                    break
        if suggestions:
            break
    names = ", ".join(courses[index]["materia"] for index in core)
    return {
        "explanation": f"Estas materias no caben juntas con los grupos y límites elegidos: {names}.",
        "suggestions": suggestions,
    }


def optimize(request: dict[str, Any]) -> dict[str, Any]:
    courses = request["courses"]
    preferences = request["preferences"]
    lost_controls = set(request.get("lostControls", []))
    confirmed = request.get("confirmed", {})
    previous = request.get("previous", {})
    mode = request.get("mode", "desde-cero")
    teacher_preferences = request.get("teacherPreferences", {})
    if not courses:
        return {"plans": [], "capped": False, "explored": 0, "explanation": "Elige al menos una materia."}

    available: list[list[dict]] = []
    for course in courses:
        options = [
            option for option in course["bundles"]
            if allowed(option, preferences, lost_controls)
            and teacher_allowed(option, teacher_preferences.get(course["clave"], {}))
            and (course["clave"] not in confirmed or confirmed[course["clave"]] == option["id"])
        ]
        if not options:
            relaxed = suggest_relaxed(request)
            if relaxed:
                return relaxed
            return {
                "plans": [], "capped": False, "explored": 0,
                "explanation": f"{course['materia']} no tiene un grupo compatible con tus límites, docentes vetados, grupos perdidos o confirmaciones.",
            }
        available.append(options)

    model = cp_model.CpModel()
    flat: list[tuple[int, dict, cp_model.IntVar]] = []
    for course_index, options in enumerate(available):
        variables = []
        for option_index, option in enumerate(options):
            variable = model.new_bool_var(f"x_{course_index}_{option_index}")
            variables.append(variable)
            flat.append((course_index, option, variable))
        model.add_exactly_one(variables)

    # A pair of choices from different subjects cannot share any class time.
    for left_index, (left_course, left, left_var) in enumerate(flat):
        for right_course, right, right_var in flat[left_index + 1:]:
            if left_course != right_course and any(
                overlaps(a, b) for a in left["sessions"] for b in right["sessions"]
            ):
                model.add(left_var + right_var <= 1)

    # Linearized daily span. Inactive candidates use 1440/0 sentinels so
    # min(start) and max(end) select the actual earliest/latest class.
    cost_terms = []
    for day_index, day in enumerate(DAYS):
        daily = [
            (option, variable, [s for s in option["sessions"] if s["dia"] == day])
            for _, option, variable in flat
        ]
        daily = [(option, variable, sessions) for option, variable, sessions in daily if sessions]
        if not daily:
            continue
        used = model.new_bool_var(f"used_{day_index}")
        model.add_max_equality(used, [variable for _, variable, _ in daily])
        first_candidates = []
        last_candidates = []
        occupied_terms = []
        for option_index, (_, variable, sessions) in enumerate(daily):
            first = min(minutes(s["inicio"]) for s in sessions)
            last = max(minutes(s["fin"]) for s in sessions)
            duration = sum(minutes(s["fin"]) - minutes(s["inicio"]) for s in sessions)
            first_candidate = model.new_int_var(0, 1440, f"first_{day_index}_{option_index}")
            last_candidate = model.new_int_var(0, 1440, f"last_{day_index}_{option_index}")
            model.add(first_candidate == first).only_enforce_if(variable)
            model.add(first_candidate == 1440).only_enforce_if(variable.Not())
            model.add(last_candidate == last).only_enforce_if(variable)
            model.add(last_candidate == 0).only_enforce_if(variable.Not())
            first_candidates.append(first_candidate)
            last_candidates.append(last_candidate)
            occupied_terms.append(duration * variable)
        earliest = model.new_int_var(0, 1440, f"earliest_{day_index}")
        latest = model.new_int_var(0, 1440, f"latest_{day_index}")
        span = model.new_int_var(0, 1440, f"span_{day_index}")
        gap = model.new_int_var(0, 1440, f"gap_{day_index}")
        model.add_min_equality(earliest, first_candidates)
        model.add_max_equality(latest, last_candidates)
        model.add(span == latest - earliest).only_enforce_if(used)
        model.add(span == 0).only_enforce_if(used.Not())
        model.add(gap == span - sum(occupied_terms))
        # Multiply the documented score by four to keep CP-SAT integers.
        cost_terms.extend((8 * gap, span, 120 * used))

    if mode == "conservar":
        for _, option, variable in flat:
            if previous.get(option["clave"]) == option["id"]:
                cost_terms.append(180 * (1 - variable))
        # A previous option that is now excluded contributes a constant cost;
        # it cannot alter which current solution is best, so we omit it here.
    for _, option, variable in flat:
        cost_terms.append(4 * teacher_penalty(option, teacher_preferences.get(option["clave"], {})) * variable)
    model.minimize(sum(cost_terms))

    plans = []
    capped = False
    explored = 0
    for _ in range(3):
        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = 3.0
        solver.parameters.num_search_workers = 4
        solver.parameters.random_seed = 0
        status = solver.solve(model)
        explored += solver.num_branches
        if status == cp_model.UNKNOWN:
            capped = True
            break
        if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            break
        if status == cp_model.FEASIBLE:
            capped = True
        chosen = [(option, variable) for _, option, variable in flat if solver.value(variable)]
        chosen_options = [option for option, _ in chosen]
        plans.append({
            "bundleIds": [option["id"] for option in chosen_options],
            **plan_metrics(chosen_options, previous, mode, teacher_preferences),
        })
        model.add(sum(variable for _, variable in chosen) <= len(chosen) - 1)

    if not plans:
        message = "No hay una combinación sin choques para todas las materias. Amplía el horario o quita una materia."
        if capped:
            message = "El optimizador agotó su tiempo sin hallar un horario. Reduce materias o intenta de nuevo."
        if not capped:
            relaxed = suggest_relaxed(request)
            if relaxed:
                relaxed["explored"] += explored
                return relaxed
            return {"plans": [], "capped": False, "explored": explored, **diagnose_infeasible(courses, available)}
        return {"plans": [], "capped": capped, "explored": explored, "explanation": message}
    return {"plans": plans, "capped": capped, "explored": explored}


if __name__ == "__main__":
    try:
        payload = json.loads(sys.stdin.buffer.read().decode("utf-8"))
        sys.stdout.write(json.dumps(optimize(payload), ensure_ascii=True))
    except Exception as exc:
        print(f"OR-Tools request failed: {exc}", file=sys.stderr)
        raise
