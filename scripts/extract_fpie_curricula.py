"""Match FPIE's published semester lists to 2027-1 subject codes."""

import json
import re
import unicodedata
from pathlib import Path
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web/src/data"
BASE = "https://fpie.mxl.uabc.mx/programas-educativos/"
PAGES = {
    "Tronco común de Pedagogía": "tronco-comun/",
    "Licenciatura en Psicopedagogía": "licenciatura-en-psicopedagogia/",
    "Licenciatura en Docencia de las Ciencias": "docencia-de-las-ciencias/",
    "Licenciatura en Docencia de la Matemática": "docencia-de-la-matematica/",
    "Licenciatura en Docencia de la Lengua y la Literatura": "licenciatura-en-docencia-de-la-lengua-y-la-literatura/",
}
PSYCHOPEDAGOGY_PLAN = "https://sriagral.uabc.mx/secretaria_general/consejo/202305/13.pdf"
PSYCHOPEDAGOGY_ELECTIVES = {
    "Filosofía de la Ciencia", "Ética de la Profesión", "Estrategias de Enseñanza y de Aprendizaje",
    "Teorías de la Personalidad", "Educación Sexual Integral", "Autorregulación del Aprendizaje",
    "Intervención en Crisis", "Psicología Educativa", "Aprendizaje Asistido por TIC",
    "Psicopedagogía Hospitalaria", "Mediación y Resolución de Conflictos",
    "Orientación Educativa y Tutorías", "Orientación Vocacional y Ocupacional",
}
REQUIRED_ALIASES = {
    "Modelos y Enfoques de Intervención Familiar": "Modelos y Enfoques en Intervención Familiar",
    "Acompañamiento Psicopedagógico en la Infancia y Adolescencia": "Acompañamiento Psicopedagógico de la Infancia y la Adolescencia",
    "Educación Socio Emocional": "Educación Socioemocional",
    "Acompañamiento Psicopedagógico con Adultos Mayores": "Acompañamiento Psicopedagógico en Adultos Mayores",
}


def normalize(text):
    text = unicodedata.normalize("NFD", text.casefold())
    return re.sub(r"[^a-z0-9]+", " ", "".join(c for c in text if not unicodedata.combining(c))).strip()


def published_semesters(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0"})
    document = BeautifulSoup(urlopen(request, timeout=20).read(), "html.parser")
    result = {}
    for heading in document.find_all("h4"):
        label = heading.get_text(" ", strip=True)
        match = re.match(r"([1-8])\w*\.\s+Semestre", label)
        if not match:
            continue
        body = heading.find_next_sibling(class_="et_pb_blurb_description")
        if body:
            for item in body.find_all("li"):
                result[normalize(item.get_text(" ", strip=True))] = int(match[1])
    return result


def build():
    programs = json.loads((DATA / "recent-2027-1.json").read_text(encoding="utf8"))
    result = {"sources": [], "byCareer": {}}
    for name, slug in PAGES.items():
        url = BASE + slug
        semesters = published_semesters(url)
        if name in {"Tronco común de Pedagogía", "Licenciatura en Psicopedagogía"}:
            # The approved map includes this first-semester requirement, which
            # the faculty's short web list omits.
            semesters[normalize("Comunicación Estratégica")] = 1
        program = next(p for p in programs if p["name"] == name and p["campus"] == "Mexicali")
        key = f"{name} · Mexicali"
        codes = {}
        missing = set()
        for row in program["rows"]:
            semester = semesters.get(normalize(REQUIRED_ALIASES.get(row["materia"], row["materia"])))
            if semester:
                codes[row["clave"]] = {"semester": semester, "elective": False}
            elif name in {"Tronco común de Pedagogía", "Licenciatura en Psicopedagogía"} and normalize(row["materia"]) in {normalize(title) for title in PSYCHOPEDAGOGY_ELECTIVES}:
                codes[row["clave"]] = {"semester": None, "elective": True}
            else:
                missing.add((row["clave"], row["materia"]))
        result["byCareer"][key] = codes
        result["sources"].append({"career": key, "url": url, "plan": "published FPIE semester list"})
        if name == "Licenciatura en Psicopedagogía":
            result["sources"].append({"career": key, "url": PSYCHOPEDAGOGY_PLAN, "plan": "2023-2 optional subjects"})
        print(name, len(codes), "of", len({r["clave"] for r in program["rows"]}))
        for code, title in sorted(missing):
            print("  unmatched", code, title)
    (DATA / "curricula-2027-1.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
