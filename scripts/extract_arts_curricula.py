"""Build web/src/data/arts-curricula.json from official Facultad de Artes sources.

Claves come only from published 2026-2 timetable PDFs (never invented).
Named titles without a clave come from faculty mapas / plan de estudios PDFs.
"""

from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

import pymupdf

from extract_faculties_2027_1 import report


ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "scripts/pdf-cache"
DATA = ROOT / "web/src/data"
SMALL = {"a", "al", "con", "de", "del", "e", "el", "en", "la", "las", "los", "o", "para", "por", "sin", "sobre", "u", "y"}


def fold(value: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFD", value.lower()) if unicodedata.category(ch) != "Mn")


def title_case(value: str) -> str:
    cleaned = re.sub(r"\s+", " ", value).strip(" /-")
    cleaned = re.sub(r"\s*/\s*", " / ", cleaned)
    cleaned = re.sub(r"^(optativa\s*/\s*)", "", cleaned, flags=re.I)
    words = []
    for index, raw in enumerate(cleaned.split(" ")):
        lower = raw.lower()
        if re.fullmatch(r"i{1,3}|iv|v|vi{0,3}|ix|x|xix|xx|xxi|3d", lower):
            words.append("3D" if lower == "3d" else lower.upper())
            continue
        if index and fold(lower) in SMALL:
            words.append(lower)
            continue
        words.append(lower[:1].upper() + lower[1:] if lower else raw)
    text = " ".join(words)
    fixes = {
        "3d": "3D",
        "Facia": "Facial",
        "Critica": "Crítica",
        "Clinica": "Clínica",
        "Tecnologia": "Tecnología",
        "Acdémica": "Académica",
        "Folclóricos": "Folclóricos",
    }
    for src, dst in fixes.items():
        text = re.sub(rf"\b{src}\b", dst, text)
    return text


def entry(title: str, elective: bool = False, semester: int | None = None) -> dict:
    return {"semester": semester, "elective": elective, "title": title_case(title)}


def named(title: str, elective: bool = False) -> dict:
    return {"title": title_case(title), "elective": elective, "semester": None}


# Mexicali 2026-2 HORARIOS POR GRUPO — claves paired with the title block on each page.
AV_SCHEDULE = {
    "32086": entry("Ética", semester=1),
    "32087": entry("Introducción al Pensamiento Occidental", semester=1),
    "32088": entry("Lectura y Redacción", semester=1),
    "32089": entry("Paradigmas del Arte", semester=1),
    "32090": entry("Herramientas para la Búsqueda de la Información", semester=1),
    "32091": entry("Introducción a la Disciplina", semester=1),
    "38920": entry("Desarrollo de Habilidades Socioemocionales", True, 1),
    "47402": entry("Arte Antiguo y Medieval", semester=2),
    "47403": entry("Fundamentos del Dibujo", semester=2),
    "47404": entry("Fundamentos de la Pintura", semester=2),
    "47405": entry("Cerámica y Modelado", semester=2),
    "47406": entry("Fotografía", semester=2),
    "47407": entry("Estética", semester=2),
    "47441": entry("Conservación y Restauración Preventiva", True, 2),
    "47408": entry("Arte Moderno", semester=3),
    "47409": entry("Dibujo del Natural", semester=3),
    "47410": entry("Pintura al Óleo", semester=3),
    "47411": entry("Técnicas Escultóricas", semester=3),
    "47412": entry("Postproducción Fotográfica", semester=3),
    "47413": entry("Administración del Arte", semester=3),
    "47440": entry("Cerámica Avanzada", True, 3),
    "47414": entry("Vanguardias y Arte Contemporáneo", semester=4),
    "47415": entry("Dibujo Actual", semester=4),
    "47416": entry("Pintura Actual", semester=4),
    "47417": entry("Escultura Actual", semester=4),
    "47418": entry("Fundamentos del Grabado y la Obra Gráfica", semester=4),
    "47419": entry("Escritura para las Artes", semester=4),
    "47447": entry("Procesos Alternativos de Fotografía", True, 4),
    "47420": entry("Métodos de Investigación en las Artes", semester=5),
    "47421": entry("Taller de Integración I", semester=5),
    "47422": entry("Educación Artística Visual", semester=5),
    "47423": entry("Video", semester=5),
    "47424": entry("Fundamentos del Huecograbado", semester=5),
    "47450": entry("Escultura e Impresión 3D", True, 5),
    "47449": entry("Ilustración", True, 5),
    # Older plan still listed on the 2026-2 faculty timetable
    "13985": entry("Críticas Sociales del Arte"),
    "13986": entry("Didáctica Aplicada al Arte"),
    "13987": entry("Taller de Experimentación Tridimensional"),
    "13988": entry("Proyectos Artísticos Bidimensionales"),
    "13989": entry("Arte y Cultura"),
    "13990": entry("Dibujo Concepto"),
    "14012": entry("Museografía", True),
    "13991": entry("Críticas Semióticas del Arte"),
    "13992": entry("Prácticas en Educación Artística"),
    "13993": entry("Proyectos Artísticos Tridimensionales"),
    "13994": entry("Elaboración de Proyectos Culturales"),
    "13995": entry("Arte y Tecnología"),
    "12240": entry("Arte Público", True),
    "13996": entry("Taller de Crítica de Arte"),
    "13997": entry("Clínica de Producción"),
    "13998": entry("Gestión Cultural"),
    "14024": entry("Plan de Desarrollo para Creadores", True),
}

# Tijuana / Ensenada mapa curricular labels not present as 2026-2 Mexicali claves.
AV_MAP_TITLES = [
    named("Teorías del Arte Siglo XIX y XX"),
    named("Teorías del Arte Siglo XXI"),
    named("Taller de Integración II"),
    named("Proyectos de Producción de Obra I"),
    named("Proyectos de Producción de Obra II"),
    named("Didáctica de las Artes Visuales"),
    named("Prácticas Artísticas en Educación"),
    named("Gestión de Proyectos Artísticos"),
    named("Espacio y Acción"),
    named("Arte Sonoro"),
    named("Lenguajes Gráficos Contemporáneos"),
    named("Medios Digitales para la Producción"),
    named("Mercadotecnia del Arte"),
    named("Curaduría"),
    named("Historia del Arte Latinoamericano", True),
    named("Serigrafía", True),
    named("Litografía", True),
    named("Animación", True),
    named("Arte y Género", True),
    named("Psicología del Arte", True),
    named("Sociología del Arte", True),
    named("Performance", True),
    named("Arte Textil", True),
    named("Taller de Arte Público", True),
]

# Tijuana Teatro plan 2018-2 mapa (OCR of artes.tij.uabc.mx plan PDF). No claves on the brochure.
TEATRO_TITLES = [
    named("Introducción al Pensamiento Occidental"),
    named("Lectura y Redacción"),
    named("Paradigmas del Arte"),
    named("Herramientas para la Búsqueda de Información"),
    named("Introducción a la Disciplina"),
    named("Curso de Español Superior"),
    named("Historia del Teatro y las Ideas: Antigüedad"),
    named("Historia del Teatro y las Ideas: Edad Media y Renacimiento"),
    named("Historia del Teatro y las Ideas: Modernidad"),
    named("Historia del Teatro y las Ideas: Contemporáneo"),
    named("Estética y Teatralidad"),
    named("Principios del Drama"),
    named("Fonología y Respiración"),
    named("Método de Acciones Físicas"),
    named("Creación de Personaje"),
    named("Taller de Actuación"),
    named("Práctica Escénica"),
    named("Teoría y Metodología para la Escena y la Actuación"),
    named("Taller de Dramaturgia"),
    named("Dirección Escénica"),
    named("Puesta en Escena"),
    named("Diseño de Maquillaje y Vestuario"),
    named("Diseño de Escenografía e Iluminación"),
    named("Coordinación de Producción"),
    named("Producción Ejecutiva"),
    named("Gestión y Mercadotecnia de Productos Teatrales"),
    named("Pedagogía Teatral"),
    named("Introducción a la Pedagogía"),
    named("Diseño y Evaluación de Proyectos"),
    named("Proyecto Escénico"),
    named("Filosofía y Crítica del Teatro"),
]

DANZA_NAMED = [
    named("Ética"),
    named("Introducción al Pensamiento Occidental"),
    named("Lectura y Redacción"),
    named("Paradigmas del Arte"),
    named("Herramientas para la Búsqueda de Información"),
    named("Introducción a la Disciplina"),
    named("Acondicionamiento Físico", True),
    named("Técnica Académica II"),
    named("Técnica Académica III"),
    named("Técnica Académica IV"),
    named("Técnica de Danza II"),
    named("Arte, Danza y Pensamiento: El Cuerpo Significado"),
    named("Investigación de la Danza"),
    named("Taller de Ritmo y Movimiento"),
    named("Principios Técnica Horton", True),
    named("Principios de la Técnica Raza", True),
    named("Desarrollo Técnico de la Danza II"),
    named("Economía del Arte"),
    named("Taller de Experimentación Creativa"),
    named("Principios de la Técnica Graham", True),
    named("Recursos Actorales de la Danza", True),
    named("Tendencias Artísticas Contemporáneas"),
    named("Escenotecnia para la Danza"),
    named("Integración Técnica de la Danza I"),
    named("Metodología de la Enseñanza Dancística"),
    named("Repertorio de Bailes Folclóricos del Occidente de México", True),
    named("Taller de Video Experimental", True),
    named("Mercadotecnia Cultural", True),
    named("Repertorio de Danza Contemporánea", True),
    named("Técnicas Alternativas", True),
]

CINE_SCHEDULE = {
    "32086": entry("Ética", semester=1),
    "32087": entry("Introducción al Pensamiento Occidental", semester=1),
    "32088": entry("Lectura y Redacción", semester=1),
    "32089": entry("Paradigmas del Arte", semester=1),
    "32090": entry("Herramientas para la Búsqueda de Información", semester=1),
    "32091": entry("Introducción a la Disciplina", semester=1),
    "38920": entry("Desarrollo de Habilidades Socioemocionales", True, 1),
    "40563": entry("Fundamentos de la Escritura"),
    "40566": entry("Lenguaje Audiovisual"),
    "40568": entry("Imagen Digital"),
    "40570": entry("Emprendimiento"),
    "40571": entry("Taller de Escritura I"),
    "40572": entry("Gestión y Liderazgo"),
    "40580": entry("Cinefotografía I"),
    "40582": entry("Teorías Cinematográficas"),
    "40584": entry("Desarrollo de Proyectos Audiovisuales"),
    "40586": entry("Cinefotografía II"),
    "40589": entry("Preproducción"),
    "40591": entry("Corrección de Color"),
    "40593": entry("Seminario de Escritura"),
    "40597": entry("Comercialización Cinematográfica"),
    "40602": entry("Estética Cinematográfica", True),
    "40603": entry("Fotoperiodismo", True),
    "40604": entry("Géneros Cinematográficos", True),
    "40605": entry("Historia del Cine Mexicano", True),
    "40606": entry("Fotografía Comercial y de Servicio", True),
    "40608": entry("Adaptación Audiovisual", True),
    "40599": entry("Narrativas Contemporáneas", True),
    "54144": entry("Creatividad y Mindfulness", True),
    "52246": entry("Análisis Social del Cine", True),
    "52248": entry("Cine y Emociones", True),
    "40617": entry("Score", True),
}


def animacion_from_pdf() -> dict[str, dict]:
    path = CACHE / "mxl-animacion-2026-2.pdf"
    if not path.exists():
        raise FileNotFoundError(path)
    with pymupdf.open(path) as document:
        rows = list(report(document, period="2026-2"))
    out: dict[str, dict] = {}
    for row in rows:
        clave = row["clave"]
        title = title_case(row["materia"])
        if fold(title) in {"optativa"}:
            continue
        previous = out.get(clave)
        if not previous or len(title) >= len(previous["title"]):
            out[clave] = entry(title)
    return dict(sorted(out.items()))


def codes_from(entries: dict[str, dict]) -> dict[str, dict]:
    return {
        clave: {"semester": item["semester"], "elective": item["elective"]}
        for clave, item in entries.items()
    }


def titles_from(entries: dict[str, dict]) -> dict[str, str]:
    return {clave: item["title"] for clave, item in entries.items()}


def main() -> None:
    anim = animacion_from_pdf()
    av_campuses = ("Tijuana", "Mexicali", "Ensenada")
    sources = [
        {
            "career": "Artes Visuales",
            "url": "https://docs.wixstatic.com/ugd/40ea86_6993a2b87ce94f579aba8a7ed72df4f6.pdf",
            "plan": "2024-2 plan de estudios (Tijuana faculty brochure) + Mexicali 2026-2 timetable claves",
        },
        {
            "career": "Artes Visuales · Mexicali",
            "url": "http://www.facultaddeartesmexicaliuabc.com/wp-content/uploads/2026/06/ARTES-VISUALES-2026-2-.pdf",
            "plan": "2026-2 horarios por grupo (claves + titles)",
        },
        {
            "career": "Teatro · Tijuana",
            "url": "https://docs.wixstatic.com/ugd/40ea86_d35af1fa3b624b0085938b385e7f5f8d.pdf",
            "plan": "2018-2 mapa curricular (titles from brochure; no claves printed)",
        },
        {
            "career": "Danza · Mexicali",
            "url": "http://www.facultaddeartesmexicaliuabc.com/wp-content/uploads/2026/06/DANZA-2026-2.pdf",
            "plan": "2026-2 horarios por grupo (official titles; claves only when paired with tronco común)",
        },
        {
            "career": "Artes Cinematográficas y Producción Audiovisual · Mexicali",
            "url": "http://www.facultaddeartesmexicaliuabc.com/wp-content/uploads/2026/06/ARTES-CINEMATOGRAFICAS-2026-2.pdf",
            "plan": "2026-2 horarios por grupo (claves + titles when printed together)",
        },
        {
            "career": "Animación Digital y Efectos Visuales · Mexicali",
            "url": "http://www.facultaddeartesmexicaliuabc.com/wp-content/uploads/2026/06/AMINACION-Y-EFECTOS-VISUALES-1.pdf",
            "plan": "2026-2 RPLAN005 (claves + titles)",
        },
        {
            "career": "Artes Visuales · Ensenada",
            "url": "https://artes.ens.uabc.mx/assets/pdfs/mapaCurricular-ArtesPlasticas.pdf",
            "plan": "mapa curricular Artes Visuales / Plásticas (shared 2024-2 titles)",
        },
    ]

    by_career = {}
    titles_by_career = {}
    named_by_career = {}

    for campus in av_campuses:
        key = f"Artes Visuales · {campus}"
        by_career[key] = codes_from(AV_SCHEDULE)
        titles_by_career[key] = titles_from(AV_SCHEDULE)
        named_by_career[key] = AV_MAP_TITLES

    by_career["Teatro · Tijuana"] = {}
    titles_by_career["Teatro · Tijuana"] = {}
    named_by_career["Teatro · Tijuana"] = TEATRO_TITLES

    danza_codes = {
        "32086": entry("Ética", semester=1),
        "32087": entry("Introducción al Pensamiento Occidental", semester=1),
        "32088": entry("Lectura y Redacción", semester=1),
        "32089": entry("Paradigmas del Arte", semester=1),
        "32090": entry("Herramientas para la Búsqueda de Información", semester=1),
        "32091": entry("Introducción a la Disciplina", semester=1),
    }
    by_career["Danza · Mexicali"] = codes_from(danza_codes)
    titles_by_career["Danza · Mexicali"] = titles_from(danza_codes)
    named_by_career["Danza · Mexicali"] = DANZA_NAMED

    by_career["Artes Cinematográficas y Producción Audiovisual · Mexicali"] = codes_from(CINE_SCHEDULE)
    titles_by_career["Artes Cinematográficas y Producción Audiovisual · Mexicali"] = titles_from(CINE_SCHEDULE)

    by_career["Animación Digital y Efectos Visuales · Mexicali"] = codes_from(anim)
    titles_by_career["Animación Digital y Efectos Visuales · Mexicali"] = titles_from(anim)

    output = {
        "sources": sources,
        "byCareer": by_career,
        "titlesByCareer": titles_by_career,
        "namedByCareer": named_by_career,
    }
    path = DATA / "arts-curricula.json"
    path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(json.dumps({
        "out": str(path),
        "careers": list(by_career),
        "avClaves": len(AV_SCHEDULE),
        "avNamed": len(AV_MAP_TITLES),
        "teatroNamed": len(TEATRO_TITLES),
        "danzaNamed": len(DANZA_NAMED),
        "cineClaves": len(CINE_SCHEDULE),
        "animClaves": len(anim),
    }, indent=2))


if __name__ == "__main__":
    main()
