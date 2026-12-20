"""Read official UABC maps for Mexicali engineering schedules in 2027-1."""

import json
import tempfile
from pathlib import Path

from rapidocr_onnxruntime import RapidOCR

from extract_fcqi_curricula import map_candidates, match_courses


DATA = Path(__file__).resolve().parents[1] / "web/src/data"
BASE = "https://cgfp.uabc.mx/wp-content/uploads/"
MAPS = {
    "BIOINGENIERO": "2025/01/Bioingenieria.pdf",
    "INGENIERO AEROESPACIAL": "2024/07/Ingenieria-Aeroespacial.pdf",
    "INGENIERO CIVIL": "2024/07/Ingenieria-Civil.pdf",
    "INGENIERO ELECTRICISTA": "2024/07/Ingenieria-Electrica.pdf",
    "INGENIERO EN COMPUTACION": "2024/07/Ingenieria-en-Computacion.pdf",
    "INGENIERO EN ELECTRONICA": "2025/03/Ing_en_electronica.pdf",
    "INGENIERO EN ENERGIAS RENOVABLES": "2024/07/Ingenieria-en-Energias-Renovables.pdf",
    "INGENIERO EN MECATRONICA": "2025/03/Ingenieria_Mecatronica.pdf",
    "INGENIERO EN SEMICONDUCTORES Y MICROELECTRONICA": "2024/07/Ingenieria-en-Semiconductores-y-Microelectronica.pdf",
    "INGENIERO INDUSTRIAL": "2025/03/Ingenieria_Industrial.pdf",
    "INGENIERO MECANICO": "2024/07/Ingenieria-Mecanica.pdf",
    "LICENCIADO EN SISTEMAS COMPUTACIONALES": "2024/07/Licenciatura-en-Sistemas-Computacionales.pdf",
    "TRONCO COMUN (AREA DE INGENIERIA)": "2024/07/Ingenieria-Civil.pdf",
}


def build():
    raw = json.loads((DATA / "oferta-2027-1.json").read_text(encoding="utf8"))
    result = {"sources": [], "byCareer": {}}
    ocr = RapidOCR()
    with tempfile.TemporaryDirectory() as directory:
        cache = Path(directory)
        for name, path in MAPS.items():
            rows = [row for row in raw["ofertas"] if row["carrera"] == name]
            url = BASE + path
            candidates = map_candidates(url, 155, 194, 245, 920, 2, ocr, cache, 6, 8)
            codes = match_courses(rows, candidates)
            result["byCareer"][name] = codes
            result["sources"].append({"career": name, "url": url, "plan": "published CGFP curricular map"})
            print(name, len(codes), "of", len({row["clave"] for row in rows}), flush=True)
    (DATA / "mexicali-curricula.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
