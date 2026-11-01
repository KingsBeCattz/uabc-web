"""Match the 2024-2 offerings to official FIM curriculum stages.

Run from the repository root with the project virtual environment. The official
study plans are downloaded once to the OS temporary directory, not committed.
Unknown offerings stay unclassified rather than receiving a guessed stage.
"""

from __future__ import annotations

import json
import re
import tempfile
import unicodedata
from pathlib import Path
from urllib.request import urlretrieve

import pymupdf


ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "web/src/data/oferta-2024-2.json"
OUTPUT = ROOT / "web/src/data/etapas-2024-2.json"
CACHE = Path(tempfile.gettempdir()) / "uabc-curricula-2024-2"

# Physical PDF page numbers for section 5.4, "Unidades de aprendizaje por etapas".
SOURCES = {
    "INGENIERO CIVIL": ("civil", "2020-1", 122, 124, "https://ingenieria.mxl.uabc.mx/pe_ici/wp-content/uploads/2024/02/planestudios20201.pdf"),
    "INGENIERO EN COMPUTACION": ("computacion", "2020-1", 123, 125, "https://ingenieria.mxl.uabc.mx/pe_ico/wp-content/uploads/2023/10/plan_estudios_computacion_2020-1.pdf"),
    "BIOINGENIERO": ("bioingenieria", "2020-1", 122, 124, "https://ingenieria.mxl.uabc.mx/pe_ibi/wp-content/uploads/2024/02/plan_estudios_bioingenieria_2020-1.pdf"),
    "INGENIERO EN MECATRONICA": ("mecatronica", "2019-2", 97, 99, "https://ingenieria.mxl.uabc.mx/pe_ima/wp-content/uploads/2024/02/plan_estudios_mecatronica_2019-2.pdf"),
    "INGENIERO INDUSTRIAL": ("industrial", "2019-2", 93, 95, "https://ingenieria.mxl.uabc.mx/pe_iin/wp-content/uploads/2024/03/plan_estudios_industrial_2019-2.pdf"),
}

# Reviewed against the exact section: typo in the offer, and a title that also
# appears as part of longer optional-course names in the PDF.
OVERRIDES = {
    ("INGENIERO CIVIL", "36024"): "disciplinaria",  # Contreto -> Concreto
    ("INGENIERO EN MECATRONICA", "33552"): "disciplinaria",
    ("INGENIERO INDUSTRIAL", "33552"): "disciplinaria",
}


def normalize(value: str) -> str:
    folded = "".join(char for char in unicodedata.normalize("NFKD", value.casefold()) if not unicodedata.combining(char))
    return re.sub(r"[^a-z0-9]+", " ", folded).strip()


def stage_sections(pdf: Path, first: int, last: int) -> dict[str, list[str]]:
    document = pymupdf.open(pdf)
    text = "\n".join(document[page - 1].get_text() for page in range(first, last + 1))
    lines = "\n".join(normalize(line) for line in text.splitlines())
    chunks = re.split(r"etapa (basica|disciplinaria|terminal) (obligatoria|optativa)", lines)
    sections: dict[str, list[str]] = {}
    for index in range(1, len(chunks), 3):
        sections.setdefault(chunks[index], []).append(chunks[index + 2])
    if set(sections) != {"basica", "disciplinaria", "terminal"}:
        raise ValueError(f"Missing stage headings in {pdf}")
    return sections


def exact_titles(sections: dict[str, list[str]]) -> dict[str, set[str]]:
    """Read table row titles, keeping short names separate from longer ones."""
    titles: dict[str, set[str]] = {}
    for stage, parts in sections.items():
        for part in parts:
            lines = [line for line in part.splitlines() if line]
            for index, line in enumerate(lines[:-1]):
                inline = re.match(r"^\d{1,5}\s+([a-z].+)$", line)
                if inline:
                    title = inline.group(1)
                elif re.fullmatch(r"\d{1,5}", line) and re.match(r"^[a-z]", lines[index + 1]):
                    title = lines[index + 1]
                else:
                    continue
                if title not in {"optativa", "clave", "nombre de la unidad de aprendizaje"}:
                    titles.setdefault(title, set()).add(stage)
    return titles


def main() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    stages: dict[str, dict[str, str]] = {}
    unresolved: dict[str, list[dict[str, str]]] = {}
    provenance = []

    for career, (filename, plan, first, last, url) in SOURCES.items():
        pdf = CACHE / f"{filename}.pdf"
        if not pdf.is_file() or not pdf.stat().st_size:
            download = pdf.with_suffix(".part")
            urlretrieve(url, download)
            download.replace(pdf)
        sections = stage_sections(pdf, first, last)
        titles = exact_titles(sections)
        offerings = {row["clave"]: row["materia"] for row in catalog["ofertas"] if row["carrera"] in {career, "TRONCO COMUN (AREA DE INGENIERIA)"}}
        mapped: dict[str, str] = {}
        missing: list[dict[str, str]] = []
        for key, name in sorted(offerings.items()):
            if (career, key) in OVERRIDES:
                mapped[key] = OVERRIDES[career, key]
                continue
            term = normalize(re.sub(r"\s+0\s+VACANTE$", "", name, flags=re.I))
            matches = sorted(titles.get(term, set()))
            if not matches and len(term.split()) > 1:
                pattern = re.compile(r"(?<![a-z0-9])" + re.escape(term) + r"(?![a-z0-9])")
                matches = [stage for stage, parts in sections.items() if any(pattern.search(part.replace("\n", " ")) for part in parts)]
            if len(matches) == 1:
                mapped[key] = matches[0]
            else:
                missing.append({"clave": key, "materia": name})
        stages[career] = mapped
        unresolved[career] = missing
        provenance.append({"carrera": career, "plan": plan, "url": url, "paginasPdf": [first, last]})
        print(f"{career}: {len(mapped)}/{len(offerings)} classified; {len(missing)} pending")

    OUTPUT.write_text(json.dumps({"periodo": "2024-2", "fuentes": provenance, "porCarrera": stages, "sinEtapaConfirmada": unresolved}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
