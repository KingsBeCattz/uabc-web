"""Match FCITEC's 2027-1 design subjects to official CGFP maps."""

import json
import tempfile
from pathlib import Path

from rapidocr_onnxruntime import RapidOCR

from extract_fcqi_curricula import map_candidates, match_courses


DATA = Path(__file__).resolve().parents[1] / "web/src/data"
MAPS = {
    "Diseño Gráfico": ("https://cgfp.uabc.mx/wp-content/uploads/2024/05/Licenciatura-en-Diseno-Grafico.pdf", 6),
    "Diseño Industrial": ("https://cgfp.uabc.mx/wp-content/uploads/2024/07/Licenciatura-en-Diseno-Industrial.pdf", 7),
}


def build():
    programs = json.loads((DATA / "design-2027-1.json").read_text(encoding="utf8"))
    result = {"sources": [], "byCareer": {}}
    ocr = RapidOCR()
    with tempfile.TemporaryDirectory() as directory:
        for program in programs:
            name = program["name"]
            url, page = MAPS[name]
            candidates = map_candidates(url, 155, 194, 255, 920, 2, ocr, Path(directory), page, 8)
            codes = match_courses(program["rows"], candidates)
            if name == "Diseño Gráfico":
                # Both labels are legible in the third-semester column, but
                # OCR splits their accented names into separate fragments.
                codes.update({code: {"semester": 3, "elective": False} for code in ("40091", "40092")})
            key = f"{name} · Valle de las Palmas"
            result["byCareer"][key] = codes
            result["sources"].append({"career": key, "url": url, "plan": "published CGFP curricular map"})
            print(name.encode("ascii", "backslashreplace").decode(), len(codes), "of",
                  len({row["clave"] for row in program["rows"]}), "subjects matched")
    (DATA / "design-curricula.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
