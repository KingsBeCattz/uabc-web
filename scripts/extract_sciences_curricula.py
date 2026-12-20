"""Read official science curriculum maps and match offered subjects by title.

The older maps are scanned images. OCR is only accepted when a title has one
clear semester match; ambiguous titles stay unassigned for manual review.
"""

import json
import re
import tempfile
import unicodedata
import urllib.request
from difflib import SequenceMatcher
from pathlib import Path

import pymupdf
from rapidocr_onnxruntime import RapidOCR


DATA = Path(__file__).resolve().parents[1] / "web/src/data"
MAPS = {
    "Biología": [
        ("https://sriagral.uabc.mx/Secretaria_General/consejo/202610/17.pdf", 54, 2027, 234, 174, 340),
        ("https://ciencias.ens.uabc.mx/documentos/nuevoplan/mapa-biologia.pdf", 0, 2017, 267, 151, 280),
    ],
    "Física": [("https://ciencias.ens.uabc.mx/documentos/nuevoplan/mapa-fisica.pdf", 0, 2017, 186, 151, 280)],
    "Ciencias Computacionales": [("https://ciencias.ens.uabc.mx/documentos/nuevoplan/mapa-computacion.pdf", 0, 2017, 212, 151, 320)],
    "Matemáticas Aplicadas": [("https://ciencias.ens.uabc.mx/documentos/nuevoplan/MapaCurricularLMA.pdf", 0, 2017, 258, 153, 320)],
    "Ciencia de Datos": [("https://ciencias.ens.uabc.mx/documentos/lcd/MapaCurricular.pdf", 0, 2022, 132, 237, 80)],
}
MAPS["Tronco común de Ciencias Exactas"] = MAPS["Física"]
MAPS["Tronco común de Ciencias Naturales"] = MAPS["Biología"][1:]
BIOLOGY_2017_PLAN = "https://ciencias.ens.uabc.mx/documentos/planes/bio/PlanBio_2017-2.pdf"
EXACT_SCIENCES_2027_PLAN = "https://sriagral.uabc.mx/Secretaria_General/consejo/202610/16.pdf"
# The 2027-1 physics resolution names exactly five first-semester subjects in
# the renewed common core. Their codes appear in the faculty's 2027-1 grid.
EXACT_SCIENCES_2027_FIRST = {"55732", "55733", "55734", "55735", "55736"}
BIOLOGY_ELECTIVES = {
    "Ictiología", "Biología de la Conservación", "Ecología Intermareal",
    "Histología Básica y Aplicada", "Botánica Económica", "Ecología del Plancton",
    "Geobotánica", "Bioestadística",
}


def norm(text):
    text = unicodedata.normalize("NFD", text.casefold())
    return re.sub(r"[^a-z0-9]+", "", "".join(c for c in text if not unicodedata.combining(c)))


def map_text(url, page_number, x0, step, min_y, ocr, cache):
    path = cache / (url.rsplit("/", 1)[-1])
    if not path.exists():
        urllib.request.urlretrieve(url, path)
    with pymupdf.open(path) as document:
        page = document[page_number]
        image = cache / f"{path.stem}-{page_number}.png"
        page.get_pixmap(matrix=pymupdf.Matrix(2, 2)).save(image)
    result, _ = ocr(str(image))
    columns = [[] for _ in range(8)]
    for box, text, score in result or []:
        x = (box[0][0] + box[2][0]) / 2
        y = (box[0][1] + box[2][1]) / 2
        semester = round((x - x0) / step)
        if not 0 <= semester < 8 or not min_y <= y <= 1050 or score < 0.5:
            continue
        if len(norm(text)) < 4 or norm(text) in {"hpc", "optativa", "obligatoria"}:
            continue
        columns[semester].append((y, text))
    candidates = []
    for semester, blocks in enumerate(columns, 1):
        blocks.sort()
        for start, (y, _) in enumerate(blocks):
            for size in (1, 2, 3):
                window = blocks[start:start + size]
                if len(window) == size and window[-1][0] - y <= 35:
                    candidates.append((semester, " ".join(text for _, text in window)))
    return candidates


def build():
    programs = json.loads((DATA / "sciences-2027-1.json").read_text(encoding="utf8"))
    output = {"sources": [], "byCareer": {}}
    ocr = RapidOCR()
    with tempfile.TemporaryDirectory() as directory:
        cache = Path(directory)
        for program in programs:
            name = program["name"]
            if name not in MAPS:
                continue
            sources = MAPS[name]
            candidates = []
            for url, page, plan, x0, step, min_y in sources:
                candidates.extend((plan, semester, title) for semester, title in map_text(url, page, x0, step, min_y, ocr, cache))
            codes = {}
            unmatched = []
            for code, title, course_plan in sorted({(row["clave"], row["materia"], row["plan"]) for row in program["rows"]}):
                title_norm = norm(title)
                if name == "Tronco común de Ciencias Exactas" and course_plan == "2027-1" and code in EXACT_SCIENCES_2027_FIRST:
                    codes[code] = {"semester": 1, "elective": False}
                    continue
                if name == "Biología" and course_plan.startswith("2017") and title_norm in {norm(value) for value in BIOLOGY_ELECTIVES}:
                    codes[code] = {"semester": None, "elective": True}
                    continue
                plan_year = int(course_plan[:4])
                matches = sorted(((SequenceMatcher(None, title_norm, norm(candidate)).ratio(), plan, semester, candidate)
                                  for plan, semester, candidate in candidates if plan == plan_year), reverse=True)
                if not matches:
                    unmatched.append((code, title, (0, plan_year, 0, "no matching plan")))
                    continue
                best = matches[0]
                roman = re.search(r"\b(I{1,3}|IV)$", title, re.I)
                if roman and not re.search(rf"\b{roman[1]}$", best[3], re.I):
                    unmatched.append((code, title, best))
                    continue
                by_semester = {}
                for match in matches:
                    by_semester.setdefault(match[2], match)
                second = sorted(by_semester.values(), reverse=True)[1:2]
                if best[0] >= (0.96 if len(title_norm) < 13 else 0.83) and \
                        (not second or second[0][0] < best[0] - 0.05):
                    codes[code] = {"semester": best[2], "elective": False}
                    if best[0] < 0.94:
                        print("  review", code, title, "=>", best)
                else:
                    unmatched.append((code, title, best))
            key = f"{name} · Ensenada"
            output["byCareer"][key] = codes
            output["sources"].append({"career": key, "url": sources[0][0], "plan": str(sources[0][2])})
            if name == "Biología":
                output["sources"].append({"career": key, "url": BIOLOGY_2017_PLAN, "plan": "2017-2 optional subjects"})
            if name == "Tronco común de Ciencias Exactas":
                output["sources"].append({"career": key, "url": EXACT_SCIENCES_2027_PLAN, "plan": "2027-1 first semester"})
            print(name, len(codes), "of", len({r["clave"] for r in program["rows"]}))
            for code, title, best in unmatched:
                print("  unmatched", code, title, "=>", best)
    (DATA / "sciences-curricula.json").write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
