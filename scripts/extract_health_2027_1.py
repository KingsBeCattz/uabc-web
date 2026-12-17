"""Stage FMed Mexicali's two different spreadsheet layouts for academic review.

Run with openpyxl installed. Never infer enrollment controls from professor IDs
or combine hospital rotations and subgroups automatically.
"""
import datetime
import io
import json
import re
import urllib.request
from pathlib import Path

import openpyxl

SOURCES = {
    "Medicina": "1HEQn4L5UQlOclUl3m8L_sPFC-PtHyKD2",
    "Nutrición": "1qcVLQqAMl79auTZncpbhAVKB5oZphlxRfjS6l0V_V1s",
}
DAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]


def clean(value):
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value or "").strip()


def clock(value):
    if isinstance(value, datetime.time):
        return value.strftime("%H:%M")
    digits = clean(value).replace(":", "").zfill(4)
    if len(digits) == 4 and digits.isdigit() and int(digits[:2]) < 24 and int(digits[2:]) < 60:
        return digits[:2] + ":" + digits[2:]
    return None


def medicine(sheet):
    subject = group = kind = subgroup = teacher = ""
    for n, row in enumerate(sheet.values, 1):
        if re.match(r"^\d{4,5}\s", clean(row[1])):
            subject = clean(row[1])
            group = ""
        if "GRUPO" in clean(row[0]).upper():
            group = clean(row[1])
            kind = subgroup = teacher = ""
        if not group or not subject or clean(row[8]) in ("", "ENTRADA"):
            continue
        if clean(row[1]):
            kind, subgroup, teacher = map(clean, (row[1], row[0], row[3]))
        yield dict(fila=n, materia=subject, grupo=group, subgrupo=subgroup,
                   tipo=kind, docente=teacher, inicio=clock(row[8]), fin=clock(row[9]),
                   dias=[d for d, mark in zip(DAYS, row[10:17]) if clean(mark).upper() == "X"])


def nutrition(sheet):
    spans = {(r.min_row, r.min_col): r for r in sheet.merged_cells.ranges}
    day = None
    for col in range(2, sheet.max_column + 1):
        header = clean(sheet.cell(2, col).value).lower()
        if header in DAYS:
            day = header
        if not day:
            continue
        for row in range(4, sheet.max_row + 1):
            cell = sheet.cell(row, col)
            if not cell.value:
                continue
            span = spans.get((row, col))
            last = span.max_row if span else row
            times = [re.findall(r"\d{1,2}:\d{2}", clean(sheet.cell(i, 1).value)) for i in [row, last]]
            if all(len(pair) == 2 for pair in times):
                yield dict(celda=str(span or cell.coordinate), dia=day, bloque=clean(cell.value),
                           inicio=times[0][0].zfill(5), fin=times[1][1].zfill(5))


if __name__ == "__main__":
    staged = {}
    for program, key in SOURCES.items():
        url = f"https://docs.google.com/spreadsheets/d/{key}/export?format=xlsx"
        book = openpyxl.load_workbook(io.BytesIO(urllib.request.urlopen(url, timeout=45).read()), data_only=True)
        sheets = {}
        for sheet in book.worksheets:
            if "2027-1" not in sheet.title + clean(sheet["A1"].value) + clean(sheet["B1"].value):
                continue
            sheets[sheet.title] = list((medicine if program == "Medicina" else nutrition)(sheet))
        if not sheets:
            raise ValueError(program)
        print(program, len(sheets), sum(map(len, sheets.values())))
        staged[program] = dict(fuente=url, hojas=sheets)
    Path(__file__).with_name("health-2027-1.staging.json").write_text(
        json.dumps(staged, ensure_ascii=False, indent=2), encoding="utf-8")

