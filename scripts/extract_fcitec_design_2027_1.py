"""Extract FCITEC's 2027-1 design grids from their published PDFs.

Each printed subject code belongs to one hourly grid cell. Reject ambiguous
cells rather than guessing a day or time from nearby text.
"""

import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import quote
from urllib.request import urlretrieve

import pymupdf


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "web/src/data/design-2027-1.json"
SOURCES = (
    ("Diseño Gráfico", "https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/Horarios_Diseño-Gráfico_2027-1.pdf"),
    ("Diseño Industrial", "https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/FORMATO-OFICIAL-HORARIOS-DE-GRUPOS-2027-1.xlsx.pdf"),
)
DAYS = ("lunes", "martes", "miercoles", "jueves", "viernes", "sabado")
TIME = re.compile(r"^\d{1,2}:00$")
CODE = re.compile(r"(?m)^(\d{5})\s+(?:\[[CTLP]\]\s*)?(.+)")
SKIP_TEACHER = re.compile(r"^(VACANTE|POR ASIGNAR|SIN ASIGNAR|PENDIENTE|DOCENTE)\b", re.I)


def clean_teacher(name):
    name = re.sub(r"\s+", " ", name).strip()
    name = re.sub(r"^\d{4,5}\s+", "", name)
    name = re.sub(r"\s+[A-Z]?\d{1,3}$", "", name)
    if not name or SKIP_TEACHER.match(name) or len(name.split()) < 2:
        return ""
    return name


def normalized(value):
    return "".join(ch for ch in unicodedata.normalize("NFD", value.lower()) if unicodedata.category(ch) != "Mn")


def page_rows(page, name):
    text = page.get_text()
    match = re.search(r"GRUPO:.{0,80}?\b(\d{3})\b", text[:350], re.S)
    if not match:
        raise ValueError(f"page {page.number + 1}: missing group")
    group = match[1]
    words = page.get_text("words")
    headers = sorted((normalized(token), (x + x1) / 2) for x, y, x1, _, token, *_ in words
                     if normalized(token) in DAYS and 100 < y < 145)
    days = {name: x for name, x in headers}
    if len(days) != 6:
        raise ValueError(f"page {page.number + 1}: missing day headers")
    day_positions = sorted((x, name) for name, x in days.items())
    first_day = day_positions[0][0]
    header_y = min(y for x, y, x1, _, token, *_ in words if normalized(token) == "lunes")
    times = [(y, token) for x, y, x1, _, token, *_ in words
             if x1 < first_day - 40 and TIME.fullmatch(token) and header_y < y < 525]
    cells = [item["rect"] for item in page.get_drawings()
             if 15 <= item["rect"].height <= 42 and 55 < item["rect"].width < 220
             and item["rect"].x0 > first_day - 65 and item["rect"].y0 > header_y]
    slots = defaultdict(set)
    titles = defaultdict(list)
    teachers = defaultdict(list)
    rejected = 0
    for block in page.get_text("dict")["blocks"]:
        lines = block.get("lines", [])
        line_texts = [" ".join(span["text"] for span in item.get("spans", [])).strip() for item in lines]
        for index, line in enumerate(lines):
            spans = line.get("spans", [])
            label = line_texts[index]
            found = CODE.match(label)
            if not found:
                continue
            code, title = found.groups()
            if name == "Diseño Gráfico" and not re.match(r"^\d{5}\s+\[[CTLP]\]", label):
                continue
            # The first line of a subject cell carries the curricular code;
            # a staff ID on the following line does not.
            if not re.fullmatch(r"\[[CTLP]\]", label.split(" ", 2)[1] if len(label.split(" ", 2)) > 1 else ""):
                if index and any(CODE.match(other) for other in line_texts[:index]):
                    continue
            continuation = []
            teacher = ""
            for following in line_texts[index + 1:]:
                if re.match(r"^\d{4,5}\s+\[[CTLP]\]", following):
                    break
                if re.match(r"^\d{4,5}\s+[A-ZÁÉÍÓÚÑ]", following) or re.match(
                    r"^(?:(?:Dra?|Mtra?|Ing|Lic|Arq|Mtro)\.?\s+)?(?:[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+\s+){2}[A-ZÁÉÍÓÚÑ]",
                    following,
                ):
                    teacher = clean_teacher(following)
                    break
                if re.match(r"^\d{4,5}\b", following):
                    break
                if following and not following.startswith("VIR ") and len(continuation) < 2:
                    continuation.append(following)
            title = " ".join([title, *continuation])
            x0, y0, x1, y1 = line["bbox"]
            x, y = (x0 + x1) / 2, (y0 + y1) / 2
            matches = [rect for rect in cells if rect.x0 - 1 <= x <= rect.x1 + 1 and rect.y0 - 1 <= y <= rect.y1 + 1]
            if not matches:
                rejected += 1
                continue
            rect = min(matches, key=lambda item: item.get_area())
            row_times = [token for ty, token in times if rect.y0 - 1 <= ty <= rect.y1 + 1]
            # The left time column has one start and one end per row.
            row_times = list(dict.fromkeys(row_times))
            if len(row_times) != 2:
                rejected += 1
                continue
            start, end = map(lambda value: int(value.split(":")[0]), row_times)
            if end != start + 1:
                rejected += 1
                continue
            day = min(day_positions, key=lambda pair: abs(pair[0] - x))[1]
            if abs(days[day] - x) > 60:
                rejected += 1
                continue
            slots[code].add((day, start, end))
            titles[code].append(title.strip())
            if teacher:
                teachers[code].append(teacher)
    rows = []
    for code, sessions in slots.items():
        title = max(titles[code], key=len)
        title = re.sub(r"\s+\d{4,5}\b.*", "", title).strip()
        title = re.sub(r"\s+VACANTE$", "", title, flags=re.I)
        if not title or len(sessions) > 30:
            continue
        merged = []
        for day, start, end in sorted(sessions, key=lambda item: (DAYS.index(item[0]), item[1])):
            if merged and merged[-1]["dia"] == day and merged[-1]["fin"] == f"{start:02}:00":
                merged[-1]["fin"] = f"{end:02}:00"
            else:
                merged.append({"dia": day, "inicio": f"{start:02}:00", "fin": f"{end:02}:00"})
        docente = teachers[code][0] if teachers[code] else ""
        rows.append({"paginaPdf": page.number + 1, "grupoPagina": group, "clave": code,
                     "materia": title, "docente": docente, "sesiones": merged})
    return rows, rejected


def build():
    programs = []
    with TemporaryDirectory() as directory:
        for name, url in SOURCES:
            path = Path(directory) / f"{len(programs)}.pdf"
            urlretrieve(quote(url, safe=":/%"), path)
            rows = []
            rejected = 0
            with pymupdf.open(path) as pdf:
                for page in pdf:
                    page_data, count = page_rows(page, name)
                    rows.extend(page_data)
                    rejected += count
                print(name, "pages", len(pdf), "groups", len({r["grupoPagina"] for r in rows}),
                      "courses", len(rows), "unassigned labels", rejected)
            programs.append({"campus": "Tijuana", "name": name, "url": url, "rows": rows})
    OUTPUT.write_text(json.dumps(programs, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    build()
