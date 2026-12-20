"""Identify named electives from UABC CGFP's required/optional subject tables."""

import json
import urllib.parse
import urllib.request
from pathlib import Path

from bs4 import BeautifulSoup

from extract_sciences_curricula import norm


DATA = Path(__file__).resolve().parents[1] / "web/src/data"
SEARCH = "https://cgfp.uabc.mx/wp-json/wp/v2/search?per_page=100&search="
LEGACY_NAMES = {
    "BIOINGENIERO": "Bioingeniería",
    "INGENIERO AEROESPACIAL": "Ingeniería Aeroespacial",
    "INGENIERO CIVIL": "Ingeniería Civil",
    "INGENIERO ELECTRICISTA": "Ingeniería Eléctrica",
    "INGENIERO EN COMPUTACION": "Ingeniería en Computación",
    "INGENIERO EN ELECTRONICA": "Ingeniería en Electrónica",
    "INGENIERO EN ENERGIAS RENOVABLES": "Ingeniería en Energías Renovables",
    "INGENIERO EN MECATRONICA": "Ingeniería en Mecatrónica",
    "INGENIERO EN SEMICONDUCTORES Y MICROELECTRONICA": "Ingeniería en Semiconductores y Microelectrónica",
    "INGENIERO INDUSTRIAL": "Ingeniería Industrial",
    "INGENIERO MECANICO": "Ingeniería Mecánica",
    "LICENCIADO EN SISTEMAS COMPUTACIONALES": "Licenciatura en Sistemas Computacionales",
}


def find_page(name):
    request = urllib.request.Request(SEARCH + urllib.parse.quote(name), headers={"User-Agent": "Mozilla/5.0"})
    results = json.load(urllib.request.urlopen(request, timeout=15))
    canonical = lambda value: norm(value).removeprefix("licenciaturaen")
    match = next((item for item in results if canonical(item["title"]) == canonical(name) and "elementor_library" not in item["url"]), None)
    return match["url"] if match else None


def listed_electives(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    document = BeautifulSoup(urllib.request.urlopen(request, timeout=15).read(), "html.parser")
    electives = set()
    for table in document.find_all("table"):
        rows = table.find_all("tr")
        if not rows:
            continue
        headers = [norm(cell.get_text(" ", strip=True)) for cell in rows[0].find_all(["th", "td"])]
        if not (headers and "asignatura" in headers[0] and "obligatoria" in headers):
            continue
        required_index = headers.index("obligatoria")
        for row in rows[1:]:
            cells = row.find_all(["th", "td"])
            if len(cells) <= required_index:
                continue
            title = cells[0].get_text(" ", strip=True)
            required = cells[required_index].get_text(" ", strip=True)
            if title and not required:
                electives.add(norm(title))
    return electives


def build():
    programs = []
    for filename in ("recent-2027-1.json", "engineering-2027-1.json", "sciences-2027-1.json", "additional-2027-1.json", "design-2027-1.json"):
        entries = json.loads((DATA / filename).read_text(encoding="utf8"))
        if filename == "engineering-2027-1.json":
            for entry in entries:
                site = "Valle de las Palmas" if entry["campus"] == "Tijuana" else "Ensenada"
                entry["key"] = f"{entry['name']} · {site}"
        if filename == "design-2027-1.json":
            for entry in entries:
                entry["key"] = f"{entry['name']} · Valle de las Palmas"
        programs.extend(entries)
    raw = json.loads((DATA / "oferta-2027-1.json").read_text(encoding="utf8"))
    for old_name, title in LEGACY_NAMES.items():
        programs.append({"name": title, "key": old_name, "campus": "Mexicali",
                         "rows": [row for row in raw["ofertas"] if row["carrera"] == old_name]})
    output = {"sources": [], "byCareer": {}}
    page_cache = {}
    for program in programs:
        name = program["name"]
        variant = "psychology_humanities" if name == "Psicología" and program.get("faculty", "").startswith("Facultad de Ciencias") else name
        if name == "Psicología" and program["campus"] == "Mexicali":
            variant = "psychology_humanities"
        if variant not in page_cache:
            try:
                url = "https://cgfp.uabc.mx/licenciatura-en-psicologia-hs/" if variant == "psychology_humanities" else find_page(name)
                page_cache[variant] = (url, listed_electives(url) if url else set())
            except Exception as exc:
                page_cache[variant] = (None, set())
                print("unavailable", name.encode("ascii", "backslashreplace").decode(), str(exc)[:50], flush=True)
        url, electives = page_cache[variant]
        if not electives:
            continue
        key = program.get("key", f"{name} · {program['campus']}")
        codes = {row["clave"]: {"semester": None, "elective": True} for row in program["rows"] if norm(row["materia"]) in electives}
        if codes:
            if not any(source["career"] == key and source["url"] == url for source in output["sources"]):
                output["sources"].append({"career": key, "url": url, "plan": "published CGFP optional subjects"})
            output["byCareer"][key] = {**output["byCareer"].get(key, {}), **codes}
            print(name.encode("ascii", "backslashreplace").decode(), program["campus"], len(codes), "named electives", flush=True)
    (DATA / "cgfp-electives.json").write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    build()
