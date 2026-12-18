"""2027-1 undergraduate imports. Run with Python, pymupdf and openpyxl."""

import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory

import openpyxl
import pymupdf

DAYS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]
DATA = Path(__file__).resolve().parents[1] / "web/src/data"
CORE = "Tronco común de Ciencias Sociales"
SCHOOLS = {
    "0": ("Ensenada", "Facultad de Ciencias Administrativas y Sociales", "fcays.ens"),
    "5": ("Mexicali", "Facultad de Ciencias Humanas", "fch.mxl"),
}
REPORTS = {
    "0-4": ("Ciencias de la Educación", "CIENCIAS-DE-LA-EDUCACION-27-1"),
    "0-5": ("Inteligencia de Negocios", "LIN-27-1"),
    "0-6": ("Psicología", "PSICOLOGIA-27-1"),
    "0-7": ("Derecho", "DERECHO-SEMI-27-1"),
    "0-8": ("Sociología", "SOCIOLOGIA-27-1"),
    "0-9": (CORE, "TC-CS-SOCIALES-27-1"),
    "0-10": (CORE, "TC-CS.-SOCIALES-SEMI-27-1"),
    "0-11": ("Administración de Empresas", "LAE-27-1"),
    "5-1": (CORE, "HORARIO-56"),
    "5-2": ("Psicología", "HORARIO-2"),
    "5-3": ("Ciencias de la Educación", "HORARIO-1"),
    "5-4": ("Ciencias de la Comunicación", "HORARIO-3"),
    "5-5": ("Sociología", "HORARIO-10"),
    "5-6": ("Historia", "HORARIO-12"),
    "5-7": (CORE, "HORARIO-58"),
    "5-8": ("Psicología", "HORARIO-8"),
    "5-9": ("Ciencias de la Educación", "HORARIO-7"),
    "5-10": ("Ciencias de la Comunicación", "HORARIO-9"),
}
SHEETS = {
    "Medicina": "1HEQn4L5UQlOclUl3m8L_sPFC-PtHyKD2",
    "Nutrición": "1qcVLQqAMl79auTZncpbhAVKB5oZphlxRfjS6l0V_V1s",
}


def fetch(url, path):
    if not path.exists():
        subprocess.run(
            ["curl", "-fsSL", "--retry", "2", url, "-o", str(path)], check=True
        )
    return path


def session(day, start, end):
    return dict(dia=DAYS[day], inicio=start, fin=end)


def report(pdf, period="2027-1"):
    # RPLAN005 uses a pair of vertically aligned times per weekday and
    # a subject key above its control number at the left of each row.
    for page in pdf:
        text = page.get_text()
        if "RPLAN005" not in text:
            continue
        if f"Periodo: {period}" not in text:
            raise ValueError("Unexpected report or term")
        group = re.search(r"GRUPO:\s*(\d+)", text)
        if not group:
            continue
        words = [
            (round((x + r) / 2), y, t) for x, y, r, _, t, *_ in page.get_text("words")
        ]
        for x, y, key in words:
            if x > 55 or y < 140 or not re.fullmatch(r"\d{5}", key):
                continue
            row = [(cx, t) for cx, cy, t in words if y - 12 < cy < y + 17]
            control = next(
                (t for cx, t in row if cx < 55 and t != key and t.isdigit()), None
            )
            kind = next(
                (t for cx, t in row if 270 <= cx <= 285 and t in ("C", "T", "L", "P")),
                None,
            )
            desc = " ".join(t for cx, t in row if 60 <= cx < 190)
            desc = re.sub(r" 0 VACANTE.*$", "", desc)
            title, _, teacher = (
                re.split(r"\b(\d{4,6})\b", desc, maxsplit=1)
                if re.search(r"\b\d{4,6}\b", desc)
                else (desc, "", "")
            )
            times = defaultdict(list)
            for cx, t in row:
                if re.fullmatch(r"\d\d:\d\d", t):
                    day = min(
                        range(7),
                        key=lambda i: abs(cx - [308, 348, 387, 427, 467, 506, 536][i]),
                    )
                    times[day].append(t)
            if (
                not control
                or not kind
                or not title.strip()
                or not times
                or any(len(pair) != 2 or pair[0] >= pair[1] for pair in times.values())
            ):
                continue
            yield dict(
                grupoPagina=group[1],
                clave=key,
                tipo=kind,
                control=control,
                materia=title.strip().replace("SE/AS", "SEÑAS"),
                docente=teacher.strip(),
                paginaPdf=page.number + 1,
                sesiones=[session(day, *pair) for day, pair in times.items()],
            )


def clock(value):
    if hasattr(value, "strftime"):
        return value.strftime("%H:%M")
    if isinstance(value, (float, int)):
        return f"{int(value)//100:02}:{int(value)%100:02}"
    return ""


def medicine(book):
    for n, sheet in enumerate(book, 1):
        if "2027-1" not in sheet.title:
            continue
        current = group = subject = None
        for i, row in enumerate(sheet.values, 1):
            match = re.match(r"(\d{5})\s+(.+)", str(row[1]))
            if match:
                subject, group, current = match, None, None
            if str(row[0]).strip().startswith("GRUPO"):
                group, current = str(row[1]).split(".")[0], None
            if not group or not subject:
                continue
            if row[1]:
                current = None
                kind = {
                    "Clase": "C",
                    "Laboratorio": "L",
                    "Taller": "T",
                    "Práctica": "P",
                }.get(str(row[1]).strip())
                if kind:
                    current = dict(
                        grupoPagina=group,
                        clave=subject[1],
                        materia=subject[2].strip().lstrip("- "),
                        tipo=kind,
                        control=f"med-{n}-{i}",
                        docente=str(row[3] or ""),
                        paginaPdf=n,
                        sesiones=[],
                    )
                    yield current
            if current:
                start, end = map(clock, row[8:10])
                if start and start < end:
                    current["sesiones"].extend(
                        session(d, start, end)
                        for d, x in enumerate(row[10:17])
                        if str(x).strip().upper() == "X"
                    )


def nutrition(book):
    for n, sheet in enumerate(book, 1):
        if "2027-1" not in str(sheet["B1"].value or sheet["A1"].value):
            continue
        # Some semesters split weekdays into additional clinical rotations.
        # Keep only the regular two-column (one per group) layout.
        if [c.column for c in sheet[2] if c.value][:6] != [1, 2, 4, 6, 8, 10]:
            continue
        groups = {}
        for area in sorted(
            sheet.merged_cells.ranges, key=lambda a: (a.min_row, a.min_col)
        ):
            r, c = area.min_row, area.min_col
            if r < 4 or c < 2 or area.max_col > 11:
                continue
            text = str(sheet.cell(r, c).value or "").strip()
            title = re.split(r"[\n·/]", text)[0].strip()
            if not title or len(title) < 4:
                continue

            def span(i):
                return re.findall(r"\d{1,2}:\d\d", str(sheet.cell(i, 1).value))

            first, last = span(r), span(area.max_row)
            if len(first) != 2 or len(last) != 2:
                continue
            for col in range(c, area.max_col + 1):
                group = f"{n}-{1+(col-2)%2}"
                key = (title.casefold(), group)
                if key not in groups:
                    groups[key] = dict(
                        grupoPagina=group,
                        clave=f"nut-{n}-{title.casefold()}",
                        materia=title,
                        tipo="C",
                        control=f"nut-{n}-{area}-{group}",
                        docente="",
                        paginaPdf=n,
                        sesiones=[],
                    )
                groups[key]["sesiones"].append(
                    session((col - 2) // 2, first[0].zfill(5), last[1].zfill(5))
                )
        yield from groups.values()


def design(pdf, core):
    # aSc renders each period as a filled rectangle, with adjacent
    # rectangles for consecutive sessions. Bounds come from the two PDFs.
    left, top, width, height = (
        (94, 110, 147.4, 35.05) if core else (89, 113.2, 115.2, 33.45)
    )
    for page in pdf:
        group = re.search(r"(\d+) (?:Arquitectura|- TCAD)$", page.get_text().strip())[1]
        subjects = {}
        for drawing in page.get_drawings():
            box = drawing["rect"]
            if (
                drawing["type"] != "f"
                or abs(box.width - width) > 1
                or box.height < height - 1
            ):
                continue
            day = round((box.x0 - left) / width)
            start = 8 + round((box.y0 - top) / height)
            end = start + round(box.height / height)
            lines = page.get_text(clip=box).strip().splitlines()
            match = re.match(r"(\d{5}) \[([CTLP])\] (.+)", lines[0]) if lines else None
            if not match or not (0 <= day <= 5 and 8 <= start < end <= 22):
                continue
            key, kind, title = match.groups()
            if len(lines) > 3 and not re.match(r"\d{4,5} ", lines[1]):
                title += " " + lines[1]
            row = subjects.setdefault(
                (key, kind),
                dict(
                    grupoPagina=group,
                    clave=key,
                    materia=title.replace("HIstoria", "Historia"),
                    tipo=kind,
                    control=f"design-{group}-{key}-{kind}",
                    docente="",
                    paginaPdf=page.number + 1,
                    sesiones=[],
                ),
            )
            row["sesiones"].append(session(day, f"{start:02}:00", f"{end:02}:00"))
        yield from subjects.values()


def architecture(pdf):
    # FIAD prints shared schedules for pairs of groups. Require a full
    # match against each page's subject table and published contact hours.
    def compact(text):
        return re.sub("[^A-ZÁÉÍÓÚÑ0-9]", "", text.upper())

    for page in pdf:
        group = re.search(r"Grupo:\s*([\d Yy]+)", page.get_text())
        if not group or "2027-1" not in page.get_text():
            continue
        tables = page.find_tables().tables
        grid = next(
            (t for t in tables if t.col_count == 6 and t.extract()[0][0] == "HORA"),
            None,
        )
        summary = next(
            (t for t in tables if t.col_count == 12 and t.extract()[0][0] == "CLAVE"),
            None,
        )
        if not grid or not summary:
            continue
        cells = defaultdict(str)
        slot = None
        for row in grid.extract()[1:]:
            if row[0]:
                hours = re.findall(r"(\d\d):00", row[0])
                slot = (
                    hours
                    if len(hours) == 2 and int(hours[1]) == int(hours[0]) + 1
                    else None
                )
            if slot:
                for d, cell in enumerate(row[1:]):
                    cells[d, *slot] += compact(cell or "")
        for i, row in enumerate(summary.extract()):
            if not re.fullmatch(r"\d{5}", row[0] or "") or not row[1]:
                continue
            title = " ".join(page.get_text(clip=summary.rows[i].cells[1]).split())
            if not title or any(v and not v.isdigit() for v in row[3:7]):
                continue
            expected = sum(int(x or 0) for x in row[3:7])
            slots = [
                session(d, start + ":00", end + ":00")
                for (d, start, end), text in cells.items()
                if text.startswith(compact(title))
            ]
            if not expected or len(slots) != expected:
                continue
            for number in re.findall(r"\d{3}", group[1]):
                specific = re.findall(r"GRUPO\s+(\d{3})", title, re.I)
                if specific and number not in specific:
                    continue
                yield dict(
                    grupoPagina=number,
                    clave=row[0],
                    materia=title,
                    tipo="C",
                    control=f"fiad-{number}-{row[0]}",
                    docente="",
                    paginaPdf=page.number + 1,
                    sesiones=slots,
                )


def build(cache):
    programs = {}
    for code, (name, filename) in REPORTS.items():
        campus, faculty, host = SCHOOLS[code[0]]
        url = f"https://{host}.uabc.mx/wp-content/uploads/2026/12/{filename}.pdf"
        program = programs.setdefault(
            (campus, name),
            dict(campus=campus, faculty=faculty, name=name, urls=[], rows=[]),
        )
        with pymupdf.open(fetch(url, cache / f"{code}.pdf")) as pdf:
            program["rows"].extend(report(pdf))
        program["urls"].append(url)
    for i, (name, sheet) in enumerate(SHEETS.items()):
        url = f"https://docs.google.com/spreadsheets/d/{sheet}/export?format=xlsx"
        book = openpyxl.load_workbook(
            fetch(url, cache / f"med{i}.xlsx"), data_only=True
        )
        rows = list((medicine if i == 0 else nutrition)(book))
        programs["Mexicali", name] = dict(
            campus="Mexicali",
            faculty="Facultad de Medicina y Nutrición",
            name=name,
            urls=[url],
            rows=rows,
        )
    for code, name, filename in [
        ("4-3", "Tronco común de Arquitectura y Diseño", "Horarios-2027-1-TCAD.pdf"),
        ("4-5", "Arquitectura", "Arq_FCITEC_2027_1_v10_Clases.pdf"),
    ]:
        url = f"https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/{filename}"
        with pymupdf.open(fetch(url, cache / f"{code}.pdf")) as pdf:
            programs["Tijuana", name] = dict(
                campus="Tijuana",
                faculty="Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas",
                name=name,
                urls=[url],
                rows=list(design(pdf, code == "4-3")),
            )
    url = "https://fiad.ens.uabc.mx/perch/resources/horariosarquitectura2027-1.pdf"
    with pymupdf.open(fetch(url, cache / "3-16.pdf")) as pdf:
        programs["Ensenada", "Arquitectura"] = dict(
            campus="Ensenada",
            faculty="Facultad de Ingeniería, Arquitectura y Diseño",
            name="Arquitectura",
            urls=[url],
            rows=list(architecture(pdf)),
        )
    for program in programs.values():
        # The same control can occupy several lines with different hours.
        # Keep all meetings together so the solver cannot select a single day.
        controls = {}
        for row in program["rows"]:
            key = (row["grupoPagina"], row["clave"], row["control"])
            entry = controls.setdefault(key, {**row, "sesiones": []})
            for meeting in row["sesiones"]:
                if meeting not in entry["sesiones"]:
                    entry["sesiones"].append(meeting)
        program["rows"] = [r for r in controls.values() if r["sesiones"]]
        print(program["campus"], program["name"], len(program["rows"]))
    (DATA / "additional-2027-1.json").write_text(
        json.dumps(list(programs.values()), ensure_ascii=False, separators=(",", ":")),
        encoding="utf8",
    )


if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        build(Path(directory))
