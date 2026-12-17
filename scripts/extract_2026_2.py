"""Import the official 2026-2 FIM timetable text, preserving source rows.

Run from the repository root: python scripts/extract_2026_2.py
The FIM document itself replaces some accented letters with U+FFFD.
"""

from __future__ import annotations

import json
import re
import urllib.request
from collections import Counter
from pathlib import Path


SOURCE = "https://ingenieria.mxl.uabc.mx/fim/wp-content/uploads/2026/10/Horario-Clases-2026-2-v8.txt"
OUTPUT = Path(__file__).resolve().parents[1] / "web/src/data/oferta-2026-2.json"
DAYS = ("lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo")
COURSE = re.compile(r"^\s*(\d{3,5})\s{2,}(.+?)\s*(\d{1,3})\s+([CTLP])\s*$")
CAREER = re.compile(r"^CARRERA:\s*\d+\s+(.+?)\s+PLAN:\s*(\S+)")
GROUP = re.compile(r"GRUPO:\s*'(\d+)'", re.I)
TEACHER = re.compile(r"^\s*(\d{4,6})\s{2,}(.+?)(?:\s{2,}\d+)?\s*$")


def time(value: str) -> str | None:
    value = value.strip()
    if not re.fullmatch(r"\d{1,2}:\d{2}", value):
        return None
    hour, minute = map(int, value.split(":"))
    return f"{hour:02d}:{minute:02d}" if hour < 24 and minute < 60 else None


def slots(line: str) -> list[str]:
    return line.split("|")[1:8]


def extract(source: str = SOURCE) -> dict:
    raw = urllib.request.urlopen(source, timeout=40).read().decode("utf-16")
    lines = raw.splitlines()
    offerings: list[dict] = []
    skipped = Counter()
    pages = Counter()
    career = plan = group = ""
    page = 0
    for index, line in enumerate(lines):
        if "UNIVERSIDAD AUT" in line:
            page += 1
        group_match = GROUP.search(line)
        if group_match:
            group = group_match.group(1)
        career_match = CAREER.search(line)
        if career_match:
            career, plan = (part.strip() for part in career_match.groups())
            pages[career] += 1
        if not re.match(r"^\s*\d{3,5}\s{2,}", line) or "|" not in line or not career or index + 2 >= len(lines):
            continue
        left = line.split("|")[0]
        match = COURSE.match(left)
        if not match:
            skipped["unparsed_course"] += 1
            continue
        clave, materia, capacity, kind = match.groups()
        teacher_line, room_line = lines[index + 1:index + 3]
        teacher_match = TEACHER.match(teacher_line.split("|")[0])
        if not teacher_match or "|" not in teacher_line or "|" not in room_line:
            skipped["missing_teacher_or_room"] += 1
            continue
        teacher_id, teacher_name = teacher_match.groups()
        sessions = []
        for day, starts, ends in zip(DAYS, slots(line), slots(teacher_line)):
            begin, finish = time(starts), time(ends)
            if begin and finish and begin < finish:
                sessions.append({"dia": day, "inicio": begin, "fin": finish})
        if not sessions:
            skipped["missing_sessions"] += 1
            continue
        room = next((value.strip() for value in slots(room_line) if value.strip()), None)
        offerings.append({
            "id": f"2026-2-{career}-{group}-{clave}-{teacher_id}-{kind}-{index}",
            "carrera": career,
            "plan": plan,
            "grupoPagina": group,
            "clave": clave,
            "control": teacher_id,
            "materia": materia.strip().replace("�", ""),
            "docente": teacher_name.strip().replace("�", ""),
            "tipo": kind,
            "capacidad": int(capacity),
            "salon": room,
            "sesiones": sessions,
            "paginaPdf": page,
        })
    result = {
        "periodo": "2026-2",
        "fechaDocumento": "2026-10",
        "fuente": source,
        "nota": "Facultad de Ingeniería Mexicali; archivo oficial v8. Los caracteres dañados provienen del archivo fuente.",
        "carreras": sorted(pages),
        "paginasPorCarrera": dict(pages),
        "filasOmitidas": dict(skipped),
        "detalleFilasOmitidas": [],
        "filasExtraidas": len(offerings),
        "ofertas": offerings,
    }
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return result


if __name__ == "__main__":
    data = extract()
    print("Careers:", len(data["carreras"]), "offerings:", data["filasExtraidas"], "skipped:", data["filasOmitidas"])
    print(data["paginasPorCarrera"])
