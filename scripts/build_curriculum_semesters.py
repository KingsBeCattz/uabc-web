"""Match offered courses to semesters on the official curriculum maps.

The maps are image-only PDF pages. Install the optional OCR dependency with
`pip install -r scripts/requirements-curriculum.txt` before running this file.
Unclear OCR matches deliberately remain without a semester.
"""

from __future__ import annotations

import json
import re
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path
from urllib.request import urlretrieve

import numpy as np
import pymupdf
from rapidocr_onnxruntime import RapidOCR

from build_curriculum_stages import CACHE, CATALOG, ROOT, SOURCES


OUTPUT = ROOT / "web/src/data/semestres-2024-2.json"
# Physical PDF page, rotation for OCR, first column's center, column spacing,
# and the first course row. Maps have eight semester columns.
MAPS = {
    "INGENIERO CIVIL": (130, 0, 305, 255, 450),
    "INGENIERO EN COMPUTACION": (129, 0, 286, 256, 342),
    "BIOINGENIERO": (129, 0, 303, 253, 455),
    "INGENIERO EN MECATRONICA": (103, 0, 243, 266, 420),
    "INGENIERO INDUSTRIAL": (100, 90, 237, 271, 385),
}
# Checked directly against the corresponding map. These repair OCR errors,
# especially I/II suffixes that a similarity score cannot distinguish safely.
OVERRIDES = {
    ("INGENIERO CIVIL", "36025"): 5,  # Hidráulica II
    ("INGENIERO CIVIL", "36037"): 7,  # Diseño de Estructuras de Acero y Ligeras
    ("INGENIERO CIVIL", "33529"): 1,  # Inglés I
    ("INGENIERO CIVIL", "33535"): 2,  # Inglés II
    ("INGENIERO EN MECATRONICA", "33523"): 1,
    ("INGENIERO EN MECATRONICA", "33524"): 1,
    ("INGENIERO EN MECATRONICA", "33530"): 2,
    ("INGENIERO EN MECATRONICA", "33532"): 2,
    ("INGENIERO EN MECATRONICA", "33534"): 2,
    ("INGENIERO EN MECATRONICA", "33535"): 2,
    ("INGENIERO EN MECATRONICA", "33537"): 3,
    ("INGENIERO EN MECATRONICA", "33538"): 3,
    ("INGENIERO EN MECATRONICA", "34955"): 5,
    ("INGENIERO EN MECATRONICA", "34964"): 6,
    ("INGENIERO EN MECATRONICA", "34968"): 8,
}


def normalize(value: str) -> str:
    letters = "".join(char for char in unicodedata.normalize("NFKD", value.casefold()) if not unicodedata.combining(char))
    return re.sub(r"[^a-z0-9]", "", letters)


def map_candidates(pdf: Path, page_number: int, rotation: int, x_first: int, x_step: int, y_first: int, ocr: RapidOCR) -> list[tuple[int, str]]:
    page = pymupdf.open(pdf)[page_number - 1]
    pixmap = page.get_pixmap(matrix=pymupdf.Matrix(3, 3).prerotate(rotation), alpha=False)
    image = np.frombuffer(pixmap.samples, dtype=np.uint8).reshape(pixmap.height, pixmap.width, 3)
    recognized, _ = ocr(image)
    columns: list[list[tuple[int, str]]] = [[] for _ in range(8)]
    for box, text, _confidence in recognized or []:
        x = sum(point[0] for point in box) / 4
        y = sum(point[1] for point in box) / 4
        column = round((x - x_first) / x_step)
        if not 0 <= column < 8 or abs(x - (x_first + column * x_step)) >= 110 or y < y_first:
            continue
        if not re.search(r"[A-Za-zÁÉÍÓÚáéíóúÑñ]", text) or normalize(text) in {"hc", "hl", "ht", "hpc", "he", "cr", "vr", "optativa"}:
            continue
        columns[column].append((round(y), text))

    candidates = []
    for column, items in enumerate(columns, 1):
        items.sort()
        for start in range(len(items)):
            for length in (1, 2, 3):
                part = items[start:start + length]
                if len(part) < length or any(part[index + 1][0] - part[index][0] > 32 for index in range(length - 1)):
                    continue
                candidates.append((column, normalize(" ".join(text for _, text in part))))
    return candidates


def main() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    offerings = json.loads(CATALOG.read_text(encoding="utf-8"))["ofertas"]
    ocr = RapidOCR()
    mapped_by_career: dict[str, dict[str, int]] = {}
    sources = []
    for career, (filename, plan, _first, _last, url) in SOURCES.items():
        pdf = CACHE / f"{filename}.pdf"
        if not pdf.is_file() or not pdf.stat().st_size:
            download = pdf.with_suffix(".part")
            urlretrieve(url, download)
            download.replace(pdf)
        page, rotation, x_first, x_step, y_first = MAPS[career]
        candidates = map_candidates(pdf, page, rotation, x_first, x_step, y_first, ocr)
        course_names = {row["clave"]: row["materia"] for row in offerings if row["carrera"] in {career, "TRONCO COMUN (AREA DE INGENIERIA)"}}
        mapped = {}
        for key, title in sorted(course_names.items()):
            if (career, key) in OVERRIDES:
                mapped[key] = OVERRIDES[career, key]
                continue
            title = re.sub(r"\s+0\s+VACANTE$", "", title, flags=re.I)
            scores = sorted(((SequenceMatcher(None, normalize(title), candidate).ratio(), semester) for semester, candidate in candidates), reverse=True)
            if scores and scores[0][0] >= 0.90 and not any(score >= scores[0][0] - 0.02 and semester != scores[0][1] for score, semester in scores[1:]):
                mapped[key] = scores[0][1]
        mapped_by_career[career] = mapped
        sources.append({"carrera": career, "plan": plan, "url": url, "paginaMapaPdf": page})
        print(f"{career}: {len(mapped)}/{len(course_names)} semesters confirmed")
    OUTPUT.write_text(json.dumps({"periodo": "2024-2", "fuentes": sources, "porCarrera": mapped_by_career}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
