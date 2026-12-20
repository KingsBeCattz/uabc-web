"""Match FCQI's published curricular maps against its 2027-1 offerings.

Only unambiguous OCR matches are accepted. The schedule PDFs do not state the
study-plan version, so subjects absent from a map remain unclassified.
"""

import json
import re
import tempfile
import urllib.request
from difflib import SequenceMatcher
from pathlib import Path

import pymupdf
from bs4 import BeautifulSoup
from rapidocr_onnxruntime import RapidOCR

from extract_sciences_curricula import norm


DATA = Path(__file__).resolve().parents[1] / "web/src/data"
BASE = "https://fcqi.tij.uabc.mx/wp-content/uploads/"
MAPS = {
    "Tronco común (Área de Ingeniería)": [(BASE + "2023/05/II_Mapa-Ideal-2019-2.pdf", 125, 200, 145, 1100, .5)],
    "Tronco común (Área de Ciencias Químicas)": [(BASE + "2026/04/Mapa_Ideal_QFB_2024_2.pdf", 130, 210, 215, 1050, 2)],
    "Ingeniería en Computación": [(BASE + "2023/05/IC_Mapa-Ideal_2020_1.pdf", 155, 164, 180, 820, 2)],
    "Ingeniería en Software y Tecnologías Emergentes": [(BASE + "2024/01/Mapa_ISTE.pdf", 226, 155, 300, 1000, 2)],
    "Ingeniería en Electrónica": [(BASE + "2024/04/Mapa_IE_rotated.pdf", 120, 190, 250, 1000, 2)],
    "Ingeniería Industrial": [(BASE + "2023/05/II_Mapa-Ideal-2019-2.pdf", 125, 200, 145, 1100, .5)],
    "Licenciatura en Química Industrial": [(BASE + "2026/10/QI-2024-1.pdf", 135, 188, 240, 1050, 2)],
    "Químico Farmacobiólogo": [(BASE + "2026/04/Mapa_Ideal_QFB_2014_2.pdf", 150, 182, 260, 1050, 2)],
    "Licenciatura en Química Farmacéutica Biológica": [(BASE + "2026/04/Mapa_Ideal_QFB_2024_2.pdf", 130, 210, 215, 1050, 2)],
}
CHEMICAL_ENGINEERING_URL = "https://fcqi.tij.uabc.mx/programas-educativos/licenciaturas/ing-quimico/plan-de-estudios-ingeniero-quimico/"
INDUSTRIAL_ELECTIVE_CODES = {
    # White outlined subjects in FCQI's 2019-2 industrial map legend.
    "34929", "34930", "34936", "34937", "34933", "34932", "34938", "34931",
    "34924", "34943", "34939", "34942", "34941", "34945", "9809",
}
COMPUTING_ELECTIVE_CODES = {
    "29697", "36305", "36312", "36310", "36319", "36316", "36306", "36313",
    "36314", "36309", "36315", "36303", "36307", "36308", "36325", "36320",
    "36311", "36318",
}


def map_candidates(url, x0, step, min_y, max_y, scale, ocr, cache, page_number=0, columns=8):
    path = cache / url.rsplit("/", 1)[-1]
    urllib.request.urlretrieve(url, path)
    with pymupdf.open(path) as document:
        image = cache / (path.stem + ".png")
        document[page_number].get_pixmap(matrix=pymupdf.Matrix(scale, scale)).save(image)
    result, _ = ocr(str(image))
    columns = [[] for _ in range(columns)]
    for box, text, score in result or []:
        x = (box[0][0] + box[2][0]) / 2
        y = (box[0][1] + box[2][1]) / 2
        semester = round((x - x0) / step)
        if not 0 <= semester < len(columns) or not min_y <= y <= max_y or score < .5:
            continue
        if len(norm(text)) < 5 or norm(text) in {"optativa", "obligatoria"}:
            continue
        columns[semester].append((y, text))
    candidates = []
    for semester, blocks in enumerate(columns, 1):
        blocks.sort()
        for start, (y, _) in enumerate(blocks):
            for size in (1, 2, 3):
                window = blocks[start:start + size]
                if len(window) == size and window[-1][0] - y <= 40:
                    candidates.append((semester, " ".join(text for _, text in window)))
    return candidates


def chemical_engineering_candidates():
    request = urllib.request.Request(CHEMICAL_ENGINEERING_URL, headers={"User-Agent": "Mozilla/5.0"})
    document = BeautifulSoup(urllib.request.urlopen(request).read(), "html.parser")
    result = []
    for heading in document.select("p:has(strong)"):
        label = norm(heading.get_text(" ", strip=True))
        match = re.search(r"(primer|segundo|tercer|cuarto|quinto|sexto|septimo|octavo)semestre", label)
        if not match:
            continue
        semester = ["primer", "segundo", "tercer", "cuarto", "quinto", "sexto", "septimo", "octavo"].index(match[1]) + 1
        sibling = heading.find_next_sibling("ul")
        if sibling:
            result.extend((semester, item.get_text(" ", strip=True)) for item in sibling.find_all("li"))
    return result


def match_courses(rows, candidates):
    codes = {}
    for code, title in sorted({(row["clave"], row["materia"]) for row in rows}):
        target = norm(title)
        if not target or target == "optativa":
            continue
        matches = sorted(((SequenceMatcher(None, target, norm(text)).ratio(), semester, text)
                         for semester, text in candidates), reverse=True)
        if not matches:
            continue
        best = matches[0]
        roman = re.search(r"\b(I{1,3}|IV)$", title, re.I)
        if roman and not re.search(rf"\b{roman[1]}$", best[2], re.I):
            continue
        others = [item for item in matches if item[1] != best[1]]
        if best[0] >= (.96 if len(target) < 13 else .88) and (not others or others[0][0] < best[0] - .06):
            codes[code] = {"semester": best[1], "elective": False}
    return codes


def build():
    programs = json.loads((DATA / "recent-2027-1.json").read_text(encoding="utf8"))
    result = {"sources": [], "byCareer": {}}
    ocr = RapidOCR()
    with tempfile.TemporaryDirectory() as directory:
        cache = Path(directory)
        for program in programs:
            name = program["name"]
            if program["campus"] != "Tijuana":
                continue
            if name in MAPS:
                url, x0, step, min_y, max_y, scale = MAPS[name][0]
                candidates = map_candidates(url, x0, step, min_y, max_y, scale, ocr, cache)
            elif name == "Ingeniería Química":
                url = CHEMICAL_ENGINEERING_URL
                candidates = chemical_engineering_candidates()
            else:
                continue
            codes = match_courses(program["rows"], candidates)
            if name == "Ingeniería Industrial":
                for code in INDUSTRIAL_ELECTIVE_CODES & codes.keys():
                    codes[code]["elective"] = True
            if name == "Ingeniería en Computación":
                offered = {row["clave"] for row in program["rows"]}
                for code in COMPUTING_ELECTIVE_CODES & offered:
                    codes[code] = {"semester": None, "elective": True}
            key = f"{name} · Tijuana"
            result["sources"].append({"career": key, "url": url, "plan": "published FCQI curricular map"})
            result["byCareer"][key] = codes
            print(name.encode("ascii", "backslashreplace").decode(), len(codes), "of", len({row["clave"] for row in program["rows"]}), "candidates", len(candidates), flush=True)
    (DATA / "fcqi-curricula.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
