"""Read UABC curricular maps for additional 2027-1 degree schedules."""

import json
import tempfile
from pathlib import Path

from rapidocr_onnxruntime import RapidOCR

from extract_fcqi_curricula import map_candidates, match_courses


DATA = Path(__file__).resolve().parents[1] / "web/src/data"
BASE = "https://cgfp.uabc.mx/wp-content/uploads/"
# PDF, curriculum-map page, first semester centre, spacing, first title y,
# number of semesters. Coordinates refer to the brochure rendered at 2x.
MAPS = {
    "Ciencias de la Educación": ("2024/06/01.-Lic.-Cs.-de-la-Educacion.pdf", 6, 125, 200, 230, 8),
    "Ciencias de la Comunicación": ("2024/06/04.-Lic.-Cs.-de-la-Comunicacion.pdf", 6, 125, 208, 235, 8),
    "Inteligencia de Negocios": ("2025/03/Licenciatura_en_Inteligencia_de_Negocios-2.pdf", 6, 125, 200, 225, 8),
    "Psicología": ("2024/06/Licenciatura_en_Psicologia_H.pdf", 6, 105, 207, 235, 8),
    "Tronco común de Ciencias Sociales": ("2024/06/Licenciatura_en_Psicologia_H.pdf", 6, 105, 207, 235, 8),
    "Derecho": ("2025/03/Licenciatura_en_Derecho.pdf", 6, 125, 200, 210, 8),
    "Sociología": ("2024/06/03.Lic_.-Sociologia.pdf", 6, 125, 200, 230, 8),
    "Administración de Empresas": ("2025/03/Licenciatura_en_administracion_de_Empresas.pdf", 6, 130, 202, 220, 8),
    "Historia": ("2024/07/03.-Lic.-Historia.pdf", 6, 125, 200, 230, 8),
    "Medicina": ("2024/09/Licenciatura_en_medicina.pdf", 6, 95, 149, 240, 11),
    "Nutrición": ("2024/05/05.-Lic.-Nutricion.pdf", 6, 150, 200, 225, 8),
    "Arquitectura": ("2024/04/Licenciatura_en_Arquitectura.pdf", 8, 110, 165, 230, 9),
    "Tronco común de Arquitectura y Diseño": ("2024/04/Licenciatura_en_Arquitectura.pdf", 8, 110, 165, 230, 9),
}


def build():
    programs = json.loads((DATA / "additional-2027-1.json").read_text(encoding="utf8"))
    result = {"sources": [], "byCareer": {}}
    ocr = RapidOCR()
    with tempfile.TemporaryDirectory() as directory:
        cache = Path(directory)
        for program in programs:
            name = program["name"]
            if name not in MAPS:
                continue
            path, page, x0, step, min_y, columns = MAPS[name]
            url = BASE + path
            candidates = map_candidates(url, x0, step, min_y, 950, 2, ocr, cache, page, columns)
            codes = match_courses(program["rows"], candidates)
            key = f"{name} · {program['campus']}"
            result["byCareer"][key] = codes
            result["sources"].append({"career": key, "url": url, "plan": "published CGFP curricular map"})
            print(name.encode("ascii", "backslashreplace").decode(), program["campus"], len(codes), "of", len({row["clave"] for row in program["rows"]}), flush=True)
    (DATA / "additional-curricula.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
