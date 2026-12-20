"""Match 2027-1 FIAD/FCITEC subjects to UABC's published curriculum maps."""

import json
import tempfile
from pathlib import Path

from rapidocr_onnxruntime import RapidOCR

from extract_fcqi_curricula import map_candidates, match_courses


DATA = Path(__file__).resolve().parents[1] / "web/src/data"
BASE = "https://cgfp.uabc.mx/wp-content/uploads/"
MAPS = {
    "Ingeniería Mecánica": "2024/07/Ingenieria-Mecanica.pdf",
    "Ingeniería Civil": "2024/07/Ingenieria-Civil.pdf",
    "Tronco común de Ingeniería": "2024/07/Ingenieria-Civil.pdf",
    "Ingeniería en Electrónica": "2025/03/Ing_en_electronica.pdf",
    "Ingeniería en Computación": "2024/07/Ingenieria-en-Computacion.pdf",
    "Ingeniería Industrial": "2025/03/Ingenieria_Industrial.pdf",
    "Bioingeniería": "2025/01/Bioingenieria.pdf",
    "Ingeniería en Nanotecnología": "2024/07/Ingenieria-en-Nanotecnologia.pdf",
    "Ingeniería en Software y Tecnologías Emergentes": "2024/07/Ingenieria-en-Software-y-Tecnologias-Emergentes.pdf",
    "Ingeniería Aeroespacial": "2024/07/Ingenieria-Aeroespacial.pdf",
    "Ingeniería Eléctrica": "2024/07/Ingenieria-Electrica.pdf",
    "Ingeniería en Energías Renovables": "2024/07/Ingenieria-en-Energias-Renovables.pdf",
    "Ingeniería en Mecatrónica": "2025/03/Ingenieria_Mecatronica.pdf",
}


def build():
    programs = json.loads((DATA / "engineering-2027-1.json").read_text(encoding="utf8"))
    result = {"sources": [], "byCareer": {}}
    ocr = RapidOCR()
    with tempfile.TemporaryDirectory() as directory:
        cache = Path(directory)
        for program in programs:
            name = program["name"]
            if name not in MAPS:
                continue
            url = BASE + MAPS[name]
            # CGFP's landscape brochure template uses eight equally spaced
            # semester columns. The header and footer are excluded from OCR.
            candidates = map_candidates(url, 155, 194, 255, 920, 2, ocr, cache, 6, 8)
            codes = match_courses(program["rows"], candidates)
            site = "Valle de las Palmas" if program["campus"] == "Tijuana" else "Ensenada"
            key = f"{name} · {site}"
            result["byCareer"][key] = codes
            result["sources"].append({"career": key, "url": url, "plan": "published CGFP curricular map"})
            print(name.encode("ascii", "backslashreplace").decode(), program["campus"], len(codes), "of", len({row["clave"] for row in program["rows"]}), "candidates", len(candidates), flush=True)
    (DATA / "engineering-curricula.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
