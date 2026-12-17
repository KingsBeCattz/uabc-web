"""Extract Mexicali engineering and Ensenada science programs from the official 2027-1 timetable."""
import urllib.request
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

import pymupdf


ROOT = Path(__file__).resolve().parents[1]
SOURCE = "https://ingenieria.mxl.uabc.mx/fim/wp-content/uploads/2026/12/Horarios-2027-1.pdf"
OUTPUT = ROOT / "web/src/data/oferta-2027-1.json"
DAYS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]
REPAIRS = {
    "Ingenier�a": "Ingeniería",
    "ingenier�a": "ingeniería",
    "C�lculo": "Cálculo",
    "c�lculo": "cálculo",
    "Matem�ticas": "Matemáticas",
    "Matem�tica": "Matemática",
    "F�sica": "Física",
    "Qu�mica": "Química",
    "El�ctrica": "Eléctrica",
    "Electr�nica": "Electrónica",
    "Mec�nica": "Mecánica",
    "Metodolog�a": "Metodología",
    "Investigaci�n": "Investigación",
    "Programaci�n": "Programación",
    "Administraci�n": "Administración",
    "Introducci�n": "Introducción",
    "Comunicaci�n": "Comunicación",
    "Computaci�n": "Computación",
    "Estad�stica": "Estadística",
    "Num�rico": "Numérico",
    "B�sica": "Básica",
    "Bioqu�mica": "Bioquímica",
    "Dise�o": "Diseño",
    "Energ�a": "Energía",
    "Termodin�mica": "Termodinámica",
    "Hidr�ulica": "Hidráulica",
    "Topograf�a": "Topografía",
    "Geolog�a": "Geología",
    "Biolog�a": "Biología",
    "�lgebra": "Álgebra",
    "An�lisis": "Análisis",
    "Econ�mica": "Económica",
    "Planeaci�n": "Planeación",
    "Optimizaci�n": "Optimización",
    "Ingenier�a": "Ingeniería",
}


def repair(value: str) -> str:
    for broken, fixed in REPAIRS.items():
        value = value.replace(broken, fixed)
    return value.replace("�", "?").strip()


def day_for_x(x: float) -> str | None:
    for limit, day in zip([325, 365, 405, 445, 485, 515, 550], DAYS):
        if x < limit:
            return day
    return None


def sorted_line(words: list[tuple]) -> str:
    return " ".join(w[4] for w in sorted(words, key=lambda item: (round(item[1] / 6), item[0])))


SCIENCE = [
    f"https://ciencias.ens.uabc.mx/documentos/horarios/2027/Horarios_{name}_2027-1.pdf"
    for name in ("TCCE", "TCCN", "Biologia", "Fisica", "Ciencias_Computacionales", "Matematicas_Aplicadas", "Ciencia_de_Datos")
]


def extract(source: str) -> dict:
    document = pymupdf.open(stream=urllib.request.urlopen(source, timeout=60).read(), filetype="pdf")
    offerings = []
    skipped = Counter()
    omitted_rows = []
    pages_by_career = Counter()

    for page_index, page in enumerate(document):
        page_text = page.get_text()
        match = re.search(r"(?:FACULTAD DE INGENIERIA MXLI|FACULTAD DE CIENCIAS)\n([^\n]+)", page_text)
        if "Periodo: 2027-1" not in page_text or not match:
            continue
        career = match.group(1).strip()
        pages_by_career[career] += 1
        plan_match = re.search(r"PLAN DE ESTUDIOS:\n\d+\n\d+\n([^\n]+)", page_text)
        group_match = re.search(r"GRUPO:\n(\d+)", page_text)
        plan = plan_match.group(1) if plan_match else "desconocido"
        page_group = group_match.group(1) if group_match else "?"
        words = page.get_text("words")
        # Each offering begins with a course key in the first column. The row
        # height varies, so the next key determines the lower boundary.
        starts = sorted(
            [(w[1], w[4]) for w in words if 28 <= w[0] <= 40 and w[4].isdigit()
             and len(w[4]) == 5 and w[1] >= 125],
            key=lambda item: item[0],
        )
        for row_index, (start_y, course_key) in enumerate(starts):
            end_y = starts[row_index + 1][0] if row_index + 1 < len(starts) else 810
            row = [w for w in words if start_y - 8.5 <= w[1] < end_y - 8.5]
            name_area = [w for w in row if 65 <= w[0] < 190]
            teacher_ids = [w for w in name_area if w[4].isdigit() and len(w[4]) in {4, 5}]
            teacher_y = min((w[1] for w in teacher_ids), default=start_y + 8)
            title = repair(sorted_line([w for w in name_area if w[1] < teacher_y - 0.5]))
            teacher = repair(sorted_line([w for w in name_area if w[1] >= teacher_y and w not in teacher_ids]))
            control_words = [w[4] for w in row if 30 <= w[0] < 60 and w[1] >= start_y + 4 and w[4].isdigit()]
            type_words = [w[4] for w in row if 270 <= w[0] < 287 and w[4] in {"C", "T", "L", "P"}]
            capacity_words = [w[4] for w in row if 251 <= w[0] < 267 and w[4].isdigit()]
            room_words = [w[4] for w in row if 220 <= w[0] < 245 and w[4].isalnum()]
            times = defaultdict(list)
            for w in row:
                if w[0] >= 290 and re.fullmatch(r"\d{2}:\d{2}", w[4]):
                    day = day_for_x(w[0])
                    if day:
                        times[day].append((w[1], w[4]))
            sessions = []
            for day, values in times.items():
                ordered = [value for _, value in sorted(values)]
                for i in range(0, len(ordered) - 1, 2):
                    if ordered[i] < ordered[i + 1]:
                        sessions.append({"dia": day, "inicio": ordered[i], "fin": ordered[i + 1]})
            if not title or not control_words or not type_words or not sessions:
                reason = "missing_" + ",".join(name for name, value in [("title", title), ("control", control_words), ("type", type_words), ("sessions", sessions)] if not value)
                skipped[reason] += 1
                omitted_rows.append({"paginaPdf": page_index + 1, "clave": course_key, "razon": reason})
                continue
            offerings.append({
                "id": f"{career}-{page_index+1}-{control_words[0]}-{type_words[0]}",
                "carrera": career,
                "plan": plan,
                "grupoPagina": page_group,
                "clave": course_key,
                "control": control_words[0],
                "materia": title,
                "docente": teacher,
                "tipo": type_words[0],
                "capacidad": int(capacity_words[0]) if capacity_words else None,
                "salon": room_words[0] if room_words else None,
                "sesiones": sessions,
                "paginaPdf": page_index + 1,
            })

    raw_rows = len(offerings)
    merged = {}
    for offering in offerings:
        existing = merged.get(offering["id"])
        if existing is None:
            merged[offering["id"]] = offering
            continue
        seen = {(s["dia"], s["inicio"], s["fin"]) for s in existing["sesiones"]}
        for session in offering["sesiones"]:
            key = (session["dia"], session["inicio"], session["fin"])
            if key not in seen:
                existing["sesiones"].append(session)
                seen.add(key)

    result = {
        "periodo": "2027-1",
        "fechaDocumento": "2026-12-14",
        "fuente": SOURCE,
        "nota": "CAP no representa cupos actuales y ASG no se pudo interpretar como inscritos.",
        "carreras": sorted(pages_by_career),
        "paginasPorCarrera": dict(pages_by_career),
        "filasOmitidas": dict(skipped),
        "detalleFilasOmitidas": omitted_rows,
        "filasExtraidas": raw_rows,
        "ofertas": list(merged.values()),
    }
    if sum(pages_by_career.values()) != len(document) or not merged:
        raise ValueError("Incomplete timetable")
    return result


def build():
    result = extract(SOURCE)
    result["fuentes"] = [SOURCE, *SCIENCE]
    result["carrerasEnsenada"] = []
    for url in SCIENCE:
        extra = extract(url)
        if extra["filasOmitidas"]:
            raise ValueError((url, extra["filasOmitidas"]))
        result["ofertas"].extend(extra["ofertas"])
        result["filasExtraidas"] += extra["filasExtraidas"]
        result["carrerasEnsenada"].extend(extra["carreras"])
        result["paginasPorCarrera"].update(extra["paginasPorCarrera"])
    result["carreras"].extend(result["carrerasEnsenada"])
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return result


if __name__ == "__main__":
    data = build()
    print(f"Extracted {len(data['ofertas'])} rows across {len(data['carreras'])} careers")
    print(data["paginasPorCarrera"])
    print("Skipped:", data["filasOmitidas"])
