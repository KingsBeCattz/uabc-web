"""Import the Faculty of Sciences' published 2027-1 RPLAN005 schedules."""

import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory

import pymupdf

from extract_faculties_2027_1 import fetch, report


DATA = Path(__file__).resolve().parents[1] / "web/src/data/sciences-2027-1.json"
BASE = "https://ciencias.ens.uabc.mx/documentos/horarios/2027/"
PROGRAMS = {
    "TCCE": "Tronco común de Ciencias Exactas",
    "TCCN": "Tronco común de Ciencias Naturales",
    "Biologia": "Biología",
    "Fisica": "Física",
    "Ciencias_Computacionales": "Ciencias Computacionales",
    "Matematicas_Aplicadas": "Matemáticas Aplicadas",
    "Ciencia_de_Datos": "Ciencia de Datos",
}


def build(cache: Path):
    programs = []
    for stem, name in PROGRAMS.items():
        url = f"{BASE}Horarios_{stem}_2027-1.pdf"
        with pymupdf.open(fetch(url, cache / f"{stem}.pdf")) as pdf:
            rows = list(report(pdf))
            page_plans = {}
            for page in pdf:
                match = re.search(r"PLAN DE ESTUDIOS:\s*\n\d+\n\d+\n([\d-]+)", page.get_text())
                if match:
                    page_plans[page.number + 1] = match[1]
            for row in rows:
                row["plan"] = page_plans[row["paginaPdf"]]
            assert rows and all(row["sesiones"] for row in rows), name
        # Consecutive lines of the report may represent one control with
        # different meeting days. Preserve the entire bundle for the solver.
        controls = {}
        for row in rows:
            key = (row["grupoPagina"], row["clave"], row["control"])
            entry = controls.setdefault(key, {**row, "sesiones": []})
            for meeting in row["sesiones"]:
                if meeting not in entry["sesiones"]:
                    entry["sesiones"].append(meeting)
        programs.append({
            "campus": "Ensenada", "faculty": "Facultad de Ciencias",
            "name": name, "urls": [url], "rows": list(controls.values()),
        })
        print(name, len(controls))
    DATA.write_text(json.dumps(programs, ensure_ascii=False, separators=(",", ":")), encoding="utf8")


if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        build(Path(directory))
