"""Import verified UABC timetable PDFs for the current catalog and ranking history.

Historical rows are deliberately written to a separate file, never to the
schedule creator's 2027-1 catalog. Run with Python and pymupdf.
"""

import json
import re
import urllib.request
from collections import Counter
from pathlib import Path

import pymupdf

from extract_faculties_2027_1 import report


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web/src/data"
FCQI_BASE = "https://fcqi.tij.uabc.mx/wp-content/uploads/2026/12/"
FPIE_URL = "https://fpie.mxl.uabc.mx/wp-content/uploads/2026/12/Horarios_licenciatura_2027-1_FPIE.pdf"
ODO_URL = "https://odontologia.mxl.uabc.mx/odo3/wp-content/uploads/2026/12/Horarios.pdf"
FCAYS_2027 = "https://fcays.ens.uabc.mx/wp-content/uploads/2026/12/"
FCQI = {
    "TCI": "Tronco común (Área de Ingeniería)",
    "TCQ": "Tronco común (Área de Ciencias Químicas)",
    "IC": "Ingeniería en Computación",
    "ISTE": "Ingeniería en Software y Tecnologías Emergentes",
    "IE": "Ingeniería en Electrónica",
    "II": "Ingeniería Industrial",
    "IQ": "Ingeniería Química",
    "QI": "Licenciatura en Química Industrial",
    "QFB": "Químico Farmacobiólogo",
    "LQFB": "Licenciatura en Química Farmacéutica Biológica",
}
FACULTY_FCQI = "Facultad de Ciencias Químicas e Ingeniería"
HISTORICAL = [
    *(dict(campus="Ensenada", faculty="Facultad de Ciencias", period="2026-2",
            url=f"https://ciencias.ens.uabc.mx/documentos/horarios/2026/2/{name}_2026-2.pdf")
      for name in ("TCCE", "TCCN", "Biologia", "Fisica", "Ciencias_Computacionales", "Matematicas_Aplicadas", "Ciencia_de_Datos")),
    dict(campus="Mexicali", faculty="Facultad de Ingeniería", period="2026-2",
         url="https://ingenieria.mxl.uabc.mx/fim/wp-content/uploads/2026/06/Horarios-2026-2.pdf"),
    dict(campus="Tijuana", faculty=FACULTY_FCQI, period="2026-2",
         url="https://fcqi.tij.uabc.mx/wp-content/uploads/2026/09/7_Ingeniero_Industrial_2026-2.pdf"),
    dict(campus="Tijuana", faculty="Facultad de Contaduría y Administración", period="2026-2",
         url="https://fca.tij.uabc.mx/documents/content/wyVxQczmTUSc4sgintLjdAo78e"),
    dict(campus="Mexicali", faculty="Facultad de Pedagogía e Innovación Educativa", period="2026-2",
         url="https://fpie.mxl.uabc.mx/wp-content/uploads/2026/06/FPIE_Horarios-2026-2.pdf"),
    *(dict(campus="Ensenada", faculty="Facultad de Ciencias", period="2026-1",
            url=f"https://ciencias.ens.uabc.mx/documentos/horarios/2026/1/{name}.pdf")
      for name in ("TCCE", "TCCN", "Biologia", "Fisica", "CienciasComputacionales", "MatematicasAplicadas", "CienciadeDatos")),
    dict(campus="Mexicali", faculty="Facultad de Ingeniería", period="2025-2",
         url="https://ingenieria.mxl.uabc.mx/fim/wp-content/uploads/2025/06/Horarios-2025-2.pdf"),
    *(dict(campus="Ensenada", faculty="Facultad de Ciencias", period="2025-2",
            url=f"https://ciencias.ens.uabc.mx/documentos/horarios/2025/2/{name}.pdf")
      for name in ("Biologia", "Fisica", "LCC", "LMA", "TCCE", "TCCN", "LCD")),
    *(dict(campus="Ensenada", faculty="Facultad de Ciencias Administrativas y Sociales", period="2025-2",
            url=f"https://fcays.ens.uabc.mx/wp-content/uploads/2025/06/{name}.pdf")
      for name in ("LAE-escolarizado-1-1", "Contaduria-1", "Comunicacion", "Educacion",
                   "Inteligencia-de-Negocios-4-1", "Psicologia", "Derecho-escolarizado-2-1",
                   "Sociologia", "TCCAdministrativas", "TCCS-Escolarizado",
                   "TCCS-Semiescolarizado", "Administracion-Semi", "Derecho-Semi-4-1")),
]


def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": "UABC-app-schedule-index/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        content = response.read()
    if not content.startswith(b"%PDF"):
        raise ValueError(f"Not a PDF: {url}")
    return pymupdf.open(stream=content, filetype="pdf")


def known_names():
    by_key = {}
    catalog = json.loads((DATA / "oferta-2027-1.json").read_text(encoding="utf-8"))
    for row in catalog["ofertas"]:
        by_key.setdefault(row["clave"], set()).add(row["materia"])
    for program in json.loads((DATA / "additional-2027-1.json").read_text(encoding="utf-8")):
        for row in program["rows"]:
            by_key.setdefault(row["clave"], set()).add(row["materia"])
    for program in json.loads((DATA / "engineering-2027-1.json").read_text(encoding="utf-8")):
        for row in program["rows"]:
            by_key.setdefault(row["clave"], set()).add(row["materia"])
    return by_key


def clean_title(value, key, names):
    value = re.sub(r"\s+", " ", value).strip()
    if "�" not in value:
        return value
    pattern = re.compile("^" + re.escape(value).replace("�", ".") + "$", re.I)
    matches = [name for name in names.get(key, ()) if pattern.fullmatch(name)]
    if len(matches) == 1:
        return matches[0]
    # The PDF font loses accented glyphs. Keep the course key authoritative
    # and repair only unambiguous words; never publish a replacement glyph.
    words = {"C�lculo": "Cálculo", "Qu�mica": "Química", "F�sica": "Física",
             "Ingenier�a": "Ingeniería", "Electr�nica": "Electrónica",
             "Matem�ticas": "Matemáticas", "Mec�nica": "Mecánica",
             "Programaci�n": "Programación", "Introducci�n": "Introducción",
             "Administraci�n": "Administración", "Comunicaci�n": "Comunicación",
             "Investigaci�n": "Investigación", "Metodolog�a": "Metodología",
             "Estad�stica": "Estadística", "Biolog�a": "Biología",
             "�lgebra": "Álgebra", "Dise�o": "Diseño"}
    for broken, fixed in words.items():
        value = value.replace(broken, fixed)
    return value if "�" not in value else None


def merge_rows(rows):
    merged = {}
    for row in rows:
        key = (row["grupoPagina"], row["clave"], row["control"], row["tipo"], row["docente"])
        if key not in merged:
            merged[key] = dict(row, sesiones=list(row["sesiones"]))
            continue
        sessions = merged[key]["sesiones"]
        seen = {(item["dia"], item["inicio"], item["fin"]) for item in sessions}
        sessions.extend(item for item in row["sesiones"]
                        if (item["dia"], item["inicio"], item["fin"]) not in seen)
    return list(merged.values())


def main():
    names = known_names()
    current = []
    history = []
    stats = []
    for code, career in FCQI.items():
        url = f"{FCQI_BASE}Horarios-{code}-2027-1.pdf"
        rows = list(report(download(url)))
        if not rows:
            raise ValueError(f"No rows found: {url}")
        cleaned = []
        for row in rows:
            title = clean_title(row["materia"], row["clave"], names)
            if not title:
                continue
            row["materia"] = title
            cleaned.append(row)
            names.setdefault(row["clave"], set()).add(title)
        current.append(dict(campus="Tijuana", faculty=FACULTY_FCQI,
                            name=career, urls=[url], rows=merge_rows(cleaned)))
        stats.append(dict(url=url, period="2027-1", rows=len(rows), imported=len(cleaned)))
    for url, campus, faculty, career in [
        (ODO_URL, "Mexicali", "Facultad de Odontología", "Licenciatura en Cirujano Dentista"),
        *((FCAYS_2027 + filename + ".pdf", "Ensenada", "Facultad de Ciencias Administrativas y Sociales", career)
          for filename, career in (
              ("ADMINISTACION-2", "Administración de Empresas"),
              ("CONTADURIA", "Contaduría"),
              ("CIENCIAS-DE-LA-COMUNICACION", "Ciencias de la Comunicación"),
              ("DERECHO", "Derecho"),
              ("TC-CONTABLE-ADMTVA", "Tronco común de Ciencias Administrativas"),
          )),
    ]:
        try:
            rows = list(report(download(url)))
        except (OSError, ValueError, urllib.error.URLError) as error:
            stats.append(dict(url=url, period="2027-1", error=str(error)))
            continue
        cleaned = [dict(row, materia=title) for row in rows
                   if (title := clean_title(row["materia"], row["clave"], names))]
        current.append(dict(campus=campus, faculty=faculty, name=career, urls=[url], rows=merge_rows(cleaned)))
        stats.append(dict(url=url, period="2027-1", rows=len(rows), imported=len(cleaned)))
        for row in cleaned:
            names.setdefault(row["clave"], set()).add(row["materia"])
    fpie_names = {
        "63": "Tronco común de Pedagogía", "7": "Licenciatura en Docencia de la Matemática",
        "8": "Licenciatura en Docencia de la Lengua y la Literatura",
        "14": "Licenciatura en Psicopedagogía", "13": "Licenciatura en Docencia de las Ciencias",
    }
    fpie_rows = {name: [] for name in fpie_names.values()}
    for page in download(FPIE_URL):
        text = page.get_text()
        if "RPLAN005" not in text:
            continue
        match = re.search(r"CARRERA:\s*PLAN DE ESTUDIOS:\s*(?:108\s*)?(\d+)\s*20\d\d-\d", text)
        if not match or match[1] not in fpie_names:
            continue
        for row in report([page]):
            title = clean_title(row["materia"], row["clave"], names)
            if title:
                fpie_rows[fpie_names[match[1]]].append(dict(row, materia=title))
                names.setdefault(row["clave"], set()).add(title)
    for career, rows in fpie_rows.items():
        if rows:
            current.append(dict(campus="Mexicali", faculty="Facultad de Pedagogía e Innovación Educativa",
                                name=career, urls=[FPIE_URL], rows=merge_rows(rows)))
    stats.append(dict(url=FPIE_URL, period="2027-1", imported=sum(map(len, fpie_rows.values()))))
    # Current schedules also provide official spelling for historical titles.
    for source in HISTORICAL:
        try:
            rows = list(report(download(source["url"]), source["period"]))
        except (OSError, ValueError, urllib.error.URLError) as error:
            stats.append({**source, "error": str(error)})
            continue
        added = 0
        for row in rows:
            title = clean_title(row["materia"], row["clave"], names)
            teacher = re.sub(r"\s+", " ", row["docente"]).strip()
            if not title or not teacher or "�" in teacher or teacher == "VACANTE":
                continue
            history.append({**{key: source[key] for key in ("campus", "faculty", "period", "url")},
                            "key": row["clave"], "subject": title, "teacher": teacher})
            added += 1
        stats.append({**source, "rows": len(rows), "imported": added})
    history = list({(row["campus"], row["faculty"], row["period"], row["key"],
                     row["teacher"]): row for row in history}.values())
    (DATA / "recent-2027-1.json").write_text(json.dumps(current, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (DATA / "ranking-history.json").write_text(json.dumps(history, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (DATA / "ranking-schedule-sources.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")
    print("2027-1 recent:", sum(len(p["rows"]) for p in current), "rows")
    print("2026 history:", len(history), "unique teacher-subject rows")
    for item in stats:
        print(item.get("period"), item["url"], item.get("imported", item.get("error")))


if __name__ == "__main__":
    main()
