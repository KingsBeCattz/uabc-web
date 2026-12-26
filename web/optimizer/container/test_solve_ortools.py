"""Small behavioral tests for the actual CP-SAT engine."""

import unittest

from solve_ortools import optimize


PREFERENCES = {
    "start": "07:00", "end": "21:00", "blockedDay": "ninguno",
    "freeStart": "13:00", "freeEnd": "14:00", "requireFreeBlock": False,
}


def option(name, course, day, start, end, teachers=None):
    return {
        "id": name, "clave": course, "controls": [name],
        "teachers": teachers or [],
        "sessions": [{"dia": day, "inicio": start, "fin": end}],
    }


class SolverTests(unittest.TestCase):
    def request(self, courses, **changes):
        return {
            "courses": courses, "preferences": PREFERENCES,
            "lostControls": [], "confirmed": {}, "previous": {},
            "mode": "desde-cero", **changes,
        }

    def test_lost_control_and_confirmed_course(self):
        courses = [
            {"clave": "M1", "materia": "Materia 1", "bundles": [
                option("A", "M1", "lunes", "08:00", "09:00"),
                option("B", "M1", "martes", "08:00", "09:00"),
            ]},
            {"clave": "M2", "materia": "Materia 2", "bundles": [
                option("X", "M2", "lunes", "09:00", "10:00"),
                option("Y", "M2", "martes", "09:00", "10:00"),
            ]},
        ]
        result = optimize(self.request(courses, lostControls=["A"], confirmed={"M2": "X"}))
        self.assertTrue(result["plans"])
        self.assertTrue(all(set(p["bundleIds"]) == {"B", "X"} for p in result["plans"]))

    def test_overlap_and_consecutive_classes(self):
        courses = [
            {"clave": "M1", "materia": "Materia 1", "bundles": [option("A", "M1", "lunes", "08:00", "09:00")]},
            {"clave": "M2", "materia": "Materia 2", "bundles": [
                option("bad", "M2", "lunes", "08:59", "10:00"),
                option("good", "M2", "lunes", "09:00", "10:00"),
            ]},
        ]
        result = optimize(self.request(courses))
        self.assertEqual(result["plans"][0]["bundleIds"], ["A", "good"])
        self.assertEqual(result["plans"][0]["gapMinutes"], 0)

    def test_required_free_block_returns_nearest_calendar(self):
        courses = [{"clave": "M1", "materia": "Materia 1", "bundles": [option("A", "M1", "lunes", "13:00", "14:00")]}]
        result = optimize(self.request(courses, preferences={**PREFERENCES, "requireFreeBlock": True}))
        self.assertTrue(result["relaxed"])
        self.assertEqual(result["plans"][0]["bundleIds"], ["A"])
        self.assertEqual(result["plans"][0]["deviation"]["freeBlockMinutes"], 60)

    def test_relaxed_calendar_chooses_fewest_minutes_outside_limits(self):
        courses = [{"clave": "M1", "materia": "Materia 1", "bundles": [
            option("early", "M1", "lunes", "06:30", "08:00"),
            option("late", "M1", "martes", "20:30", "21:10"),
        ]}]
        result = optimize(self.request(courses))
        self.assertTrue(result["relaxed"])
        self.assertEqual(result["plans"][0]["bundleIds"], ["late"])
        self.assertEqual(result["plans"][0]["deviation"]["lateMinutes"], 10)
        self.assertEqual(result["plans"][0]["deviation"]["endShiftMinutes"], 10)

    def test_relaxed_calendar_keeps_lost_controls_excluded(self):
        courses = [{"clave": "M1", "materia": "Materia 1", "bundles": [
            option("lost", "M1", "lunes", "21:01", "22:00"),
            option("remaining", "M1", "martes", "20:00", "22:00"),
        ]}]
        result = optimize(self.request(courses, lostControls=["lost"]))
        self.assertEqual(result["plans"][0]["bundleIds"], ["remaining"])
        self.assertEqual(result["plans"][0]["deviation"]["lateMinutes"], 60)

    def test_sunday_groups_never_enter_a_calendar(self):
        courses = [{"clave": "M1", "materia": "Materia 1", "bundles": [option("sunday", "M1", "domingo", "10:00", "11:00")]}]
        result = optimize(self.request(courses))
        self.assertEqual(result["plans"], [])

    def test_saturday_groups_can_enter_a_calendar(self):
        courses = [{"clave": "M1", "materia": "Materia 1", "bundles": [option("saturday", "M1", "sabado", "10:00", "11:00")]}]
        result = optimize(self.request(courses))
        self.assertEqual(result["plans"][0]["bundleIds"], ["saturday"])

    def test_preferred_teacher_wins_equal_schedule(self):
        courses = [{"clave": "M1", "materia": "Materia 1", "bundles": [
            option("other", "M1", "lunes", "08:00", "09:00", ["Docente A"]),
            option("preferred", "M1", "lunes", "08:00", "09:00", ["Docente B"]),
        ]}]
        result = optimize(self.request(courses, teacherPreferences={"M1": {"preferred": ["Docente B"], "vetoed": []}}))
        self.assertEqual(result["plans"][0]["bundleIds"], ["preferred"])

    def test_teacher_order_changes_first_plan(self):
        courses = [{"clave": "M1", "materia": "Materia 1", "bundles": [
            option("a", "M1", "lunes", "08:00", "09:00", ["Docente A"]),
            option("b", "M1", "lunes", "08:00", "09:00", ["Docente B"]),
        ]}]
        first = optimize(self.request(courses, teacherPreferences={"M1": {"preferred": ["Docente A", "Docente B"], "vetoed": []}}))
        second = optimize(self.request(courses, teacherPreferences={"M1": {"preferred": ["Docente B", "Docente A"], "vetoed": []}}))
        self.assertEqual(first["plans"][0]["bundleIds"], ["a"])
        self.assertEqual(second["plans"][0]["bundleIds"], ["b"])

    def test_vetoed_teacher_stays_excluded_when_time_filters_relax(self):
        courses = [{"clave": "M1", "materia": "Materia 1", "bundles": [
            option("vetoed", "M1", "lunes", "08:00", "09:00", ["Docente A"]),
            option("remaining", "M1", "martes", "06:00", "07:00", ["Docente B"]),
        ]}]
        result = optimize(self.request(courses, teacherPreferences={"M1": {"preferred": [], "vetoed": ["Docente A"]}}))
        self.assertTrue(result["relaxed"])
        self.assertEqual(result["plans"][0]["bundleIds"], ["remaining"])

    def test_infeasible_selection_explains_conflict_and_offers_workable_removal(self):
        courses = [
            {"clave": "M1", "materia": "Materia 1", "bundles": [option("A", "M1", "lunes", "08:00", "09:00")]},
            {"clave": "M2", "materia": "Materia 2", "bundles": [option("B", "M2", "lunes", "08:30", "09:30")]},
            {"clave": "M3", "materia": "Materia 3", "bundles": [option("C", "M3", "martes", "10:00", "11:00")]},
        ]
        result = optimize(self.request(courses))
        self.assertEqual(result["plans"], [])
        self.assertIn("Materia 1", result["explanation"])
        self.assertIn("Materia 2", result["explanation"])
        self.assertNotIn("Materia 3", result["explanation"])
        self.assertEqual({tuple(s["removeKeys"]) for s in result["suggestions"]}, {("M1",), ("M2",)})


if __name__ == "__main__":
    unittest.main()
