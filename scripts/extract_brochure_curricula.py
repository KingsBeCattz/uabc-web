"""Read official CGFP curricular maps for 2027-1 programs beyond FCQI/FPIE.

The brochures place subject cards in semester columns on page seven. Only
unambiguous course-title matches are emitted; blank elective slots remain
unassigned until a named elective can be verified against a plan.
"""

import json
import tempfile
from pathlib import Path

from rapidocr_onnxruntime import RapidOCR

from extract_fcqi_curricula import map_candidates, match_courses


DATA = Path(__file__).resolve().parents[1] / "web/src/data"
BASE = "https://cgfp.uabc.mx/wp-content/uploads/"
MAPS = {
    "Licenciatura en Cirujano Dentista": ("2024/05/02.-Lic.-Cirujano-Dentista.pdf", 160, 168, 298, 900, 9),
    "Administración de Empresas": ("2025/03/Licenciatura_en_administracion_de_Empresas.pdf", 130, 202, 220, 900, 8),
    "Tronco común de Ciencias Administrativas": ("2025/03/Licenciatura_en_administracion_de_Empresas.pdf", 130, 202, 220, 900, 8),
    "Contaduría": ("2025/03/Licenciatura_en_Contaduria.pdf", 125, 197, 220, 900, 8),
    "Ciencias de la Comunicación": ("2024/06/04.-Lic.-Cs.-de-la-Comunicacion.pdf", 125, 208, 235, 900, 8),
    "Derecho": ("2025/03/Licenciatura_en_Derecho.pdf", 125, 200, 210, 900, 8),
}


def build():
    programs = json.loads((DATA / "recent-2027-1.json").read_text(encoding="utf8"))
    result = {"sources": [], "byCareer": {}}
    ocr = RapidOCR()
    with tempfile.TemporaryDirectory() as directory:
        cache = Path(directory)
        for program in programs:
            name = program["name"]
            if name not in MAPS:
                continue
            path, x0, step, min_y, max_y, columns = MAPS[name]
            url = BASE + path
            candidates = map_candidates(url, x0, step, min_y, max_y, 2, ocr, cache, 6, columns)
            codes = match_courses(program["rows"], candidates)
            key = f"{name} · {program['campus']}"
            result["byCareer"][key] = codes
            result["sources"].append({"career": key, "url": url, "plan": "published CGFP curricular map"})
            print(name.encode("ascii", "backslashreplace").decode(), len(codes), "of", len({row["clave"] for row in program["rows"]}), "candidates", len(candidates), flush=True)
    (DATA / "brochure-curricula.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
