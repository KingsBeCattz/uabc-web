"""Collect public UABC professor metadata without storing review text.

Run: python scripts/scrape_misprofesores.py
Use --profiles to enrich all records with tags, subjects and received grades.
The profile crawl resumes from the existing JSON file and writes checkpoints.
Use --refresh-profiles to update already enriched records on a later run.
"""

import argparse
import json
import re
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urljoin
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup


BASE = "https://www.misprofesores.com"
SEARCHES = [
    f"{BASE}/Buscar?buscar=Escuelas&buscar_texto=uabc",
    f"{BASE}/Buscar?buscar=Escuelas&buscar_texto=universidad+autonoma+de+baja+california",
]
OUTPUT = Path(__file__).resolve().parents[1] / "web/src/data/misprofesores-uabc.json"
INDEX = OUTPUT.with_name("misprofesores-uabc-index.json")
AGENT = "UABCAppAcademicMetadata/1.0 (public facts only; no review text)"


def fetch(url: str) -> BeautifulSoup:
    for attempt in range(4):
        try:
            request = Request(url, headers={"User-Agent": AGENT})
            with urlopen(request, timeout=25) as response:
                return BeautifulSoup(response.read(), "html.parser")
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 3:
                raise RuntimeError(f"Failed to fetch {url}: HTTP {error.code}") from error
            time.sleep(1.5 * (attempt + 1))
        except (URLError, TimeoutError) as error:
            if attempt == 3:
                raise RuntimeError(f"Failed to fetch {url}: {error}") from error
            time.sleep(1.5 * (attempt + 1))
    raise AssertionError("unreachable")


def normalized(value: str) -> str:
    value = unicodedata.normalize("NFKD", value)
    return "".join(char for char in value if not unicodedata.combining(char)).lower()


def display_name(value: str) -> str:
    words = value.strip(" ?¡¿").split()
    particles = {"de", "del", "la", "las", "el", "los", "y", "e", "en"}
    return " ".join(word.lower() if index and word.lower() in particles else word.title() for index, word in enumerate(words))


def sentence_case(value: str) -> str:
    value = " ".join(value.split()).lower()
    accents = {
        "algebra": "álgebra", "calculo": "cálculo", "quimica": "química",
        "matematicas": "matemáticas", "estadistica": "estadística",
        "programacion": "programación", "comunicacion": "comunicación",
        "introduccion": "introducción", "ingenieria": "ingeniería",
        "diseno": "diseño", "dinamica": "dinámica", "mecanica": "mecánica",
        "metodos": "métodos", "administracion": "administración",
        "ingles": "inglés", "fisica": "física", "bioquimica": "bioquímica",
    }
    value = re.sub(r"\b\w+\b", lambda match: accents.get(match.group(), match.group()), value)
    value = value[:1].upper() + value[1:]
    return re.sub(r"\b(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)\b", lambda match: match.group().upper(), value)


def grouped_labels(labels: list[dict], count_key: str) -> list[dict]:
    grouped: dict[str, dict] = {}
    names = [" ".join(label["name"].split()) for label in labels]
    def canonical_key(name: str) -> str:
        words = re.findall(r"[a-z0-9]+", normalized(name))
        if len(words) < 2:
            return normalized(name)
        matches = []
        for candidate in names:
            candidate_words = re.findall(r"[a-z0-9]+", normalized(candidate))
            if len(candidate_words) != len(words) or candidate_words == words:
                continue
            if all(short == long or (len(short) >= 2 and long.startswith(short)) for short, long in zip(words, candidate_words)):
                matches.append(normalized(candidate))
        return matches[0] if len(set(matches)) == 1 else normalized(name)

    for label in labels:
        raw_name = " ".join(label["name"].split())
        key = canonical_key(raw_name) if count_key == "mentions" else normalized(raw_name)
        if not key or (count_key == "mentions" and key in {"---", "clase", "materia", "n/a", "na"}):
            continue
        count = label.get(count_key, 0)
        current = grouped.get(key)
        # Prefer the source spelling with accents, then the most frequent one.
        quality = (len(raw_name.split()), sum(char.lower() != normalized(char) for char in raw_name), count)
        if current is None:
            grouped[key] = {"name": sentence_case(raw_name), count_key: count, "quality": quality}
        else:
            current[count_key] += count
            if quality > current["quality"]:
                current["name"] = sentence_case(raw_name)
                current["quality"] = quality
    return [{"name": item["name"], count_key: item[count_key]} for item in sorted(grouped.values(), key=lambda item: (-item[count_key], item["name"]))]


def campus_for(school: str) -> str | None:
    name = normalized(school)
    if any(word in name for word in ("tijuana", "valle de las palmas", "rosarito", "tecate")):
        return "Tijuana"
    if any(word in name for word in ("mexicali", "mxli", "fca mexicali", "san felipe", "ciudad morelos")):
        return "Mexicali"
    if any(word in name for word in ("ensenada", "fiad", "san quintin")) or name.endswith("ens"):
        return "Ensenada"
    return None


def is_uabc_school(name: str) -> bool:
    key = normalized(name)
    if any(token in key for token in (
        "uabcs", "baja california sur", "san luis", "durango",
        "estado de morelos", "del estado de morelos", "uaem",
    )):
        return False
    if "uabc" in key:
        return True
    return "universidad autonoma de baja california" in key or "universidada autonoma de baja california" in key


def school_list() -> list[dict]:
    schools = {}
    for search in SEARCHES:
        soup = fetch(search)
        for link in soup.select('a[href*="/escuelas/"]'):
            name = link.get_text(" ", strip=True)
            url = urljoin(BASE, link["href"])
            if not is_uabc_school(name):
                continue
            schools[url] = {"name": name, "url": url, "campus": campus_for(name)}
        time.sleep(0.35)
    return sorted(schools.values(), key=lambda school: school["url"])


def listing(school: dict) -> list[dict]:
    soup = fetch(school["url"])
    for script in soup.select("script"):
        match = re.search(r"var dataSet\s*=\s*(\[.*?\]);", script.string or "", re.S)
        if match:
            return json.loads(match.group(1))
    return []


def profile_url(professor: dict) -> str:
    slug = normalized(f"{professor['given_name']} {professor['surname']}")
    slug = re.sub(r"[^a-z0-9]+", "-", slug).strip("-")
    return f"{BASE}/profesores/{quote(slug)}_{professor['id']}"


def profile_city(soup: BeautifulSoup) -> str | None:
    label = soup.find(string=lambda value: value and "Ciudad:" in value)
    return label.strip().split("Ciudad:", 1)[1].split(",", 1)[0].strip() if label else None


def enrich(professor: dict, pause: float) -> None:
    url = profile_url(professor)
    courses: dict[str, int] = {}
    grades: list[float] = []
    first = fetch(url)
    professor["profile_city"] = profile_city(first)
    professor["tags"] = []
    for tag in first.select(".tag-box .tag-box-choosetags"):
        label = tag.get_text(" ", strip=True)
        match = re.match(r"(.+?)\s*\((\d+)\)$", label)
        if match:
            professor["tags"].append({"name": match.group(1).strip(), "count": int(match.group(2))})
    pages = [first]
    page_numbers = [int(match.group(1)) for link in first.select('a[href*="pag="]') if (match := re.search(r"[?&]pag=(\d+)", link.get("href", "")))]
    for page in range(2, max(page_numbers, default=1) + 1):
        time.sleep(pause)
        pages.append(fetch(f"{url}?pag={page}"))
    for soup in pages:
        # Only the class column is accessed. The adjacent comment column is ignored.
        for cell in soup.select("td.class"):
            subject = cell.select_one("span.name > span.response")
            if subject:
                name = subject.get_text(" ", strip=True)
                if name:
                    courses[name] = courses.get(name, 0) + 1
            grade = cell.select_one("span.grade > span.response")
            if grade:
                value = grade.get_text(" ", strip=True).replace(",", ".")
                try:
                    number = float(value)
                    if 0 <= number <= 10:
                        grades.append(number)
                except ValueError:
                    pass
    professor["subjects"] = [{"name": name, "mentions": count} for name, count in sorted(courses.items(), key=lambda entry: (-entry[1], entry[0]))]
    professor["average_grade_received"] = round(sum(grades) / len(grades), 2) if grades else None
    professor["grade_count"] = len(grades)
    professor["profile_url"] = url
    professor["profile_fetched"] = True


def save(data: dict) -> None:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUTPUT.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temp.replace(OUTPUT)
    save_index(data)


def save_index(data: dict) -> None:
    summary = [{
        "id": item["id"],
        "name": display_name(f"{item['given_name']} {item['surname']}"),
        "catalog_key": f"{item['surname']} {item['given_name']}".strip(),
        "rating_10": item.get("rating_10", 0),
        "rating_count": item.get("rating_count", 0),
        "campuses": sorted({campus for campus in [campus_for(item.get("profile_city") or ""), *(school["campus"] for school in item["schools"]), *(campus_for(school.get("name") or "") for school in item["schools"])] if campus}),
        "departments": sorted({display_name(school["department"]) for school in item["schools"] if school["department"]}),
        "school_names": sorted({school["name"] for school in item["schools"] if school.get("name")}),
        "subjects": grouped_labels(item.get("subjects", []), "mentions"),
        "tags": grouped_labels(item.get("tags", []), "count"),
        "average_grade_received": item.get("average_grade_received"),
        "grade_count": item.get("grade_count", 0),
        "profile_url": item.get("profile_url", profile_url(item)),
    } for item in data["professors"]]
    index_temp = INDEX.with_suffix(".tmp")
    index_temp.write_text(json.dumps(summary, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    index_temp.replace(INDEX)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profiles", action="store_true", help="Fetch tags, subjects and received grades from every profile")
    parser.add_argument("--refresh-profiles", action="store_true", help="Re-fetch profiles already present in the data file")
    parser.add_argument("--resolve-campus", action="store_true", help="Resolve profiles from school pages without a campus label")
    parser.add_argument("--pause", type=float, default=0.35)
    parser.add_argument("--max-profiles", type=int, default=0, help="Limit this run for development; 0 means all")
    parser.add_argument("--workers", type=int, default=1, help="Concurrent profiles; keep this low to respect the source")
    args = parser.parse_args()
    previous = json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {"professors": []}
    existing = {item["id"]: item for item in previous["professors"]}
    schools = school_list()
    print(f"Found {len(schools)} UABC school pages", flush=True)
    professors: dict[str, dict] = {}
    for index, school in enumerate(schools, 1):
        try:
            rows = listing(school)
        except RuntimeError as error:
            print(error, flush=True)
            continue
        for row in rows:
            identifier = str(row["i"])
            entry = professors.setdefault(identifier, existing.get(identifier, {
                "id": identifier,
                "given_name": row.get("n", "").strip(),
                "surname": row.get("a", "").strip(),
            }))
            entry["rating_count"] = max(int(row.get("m") or 0), entry.get("rating_count", 0))
            score = float(row.get("c") or 0)
            entry.setdefault("rating_10", 0)
            if score > (entry.get("rating_10") or 0):
                entry["rating_10"] = round(score, 2)
            entry.setdefault("schools", [])
            if school["url"] not in [item["url"] for item in entry["schools"]]:
                entry["schools"].append({**school, "department": row.get("d", "").strip()})
        print(f"Schools {index}/{len(schools)}; professors {len(professors)}", flush=True)
        time.sleep(args.pause)
    for professor in professors.values():
        professor["schools"].sort(key=lambda school: school["url"])
        professor.setdefault("profile_url", profile_url(professor))
    data = {"source": BASE, "fetched_at": datetime.now(timezone.utc).isoformat(), "schools": schools, "professors": sorted(professors.values(), key=lambda professor: int(professor["id"]))}
    save(data)
    if args.profiles:
        pending = [entry for entry in data["professors"] if (args.refresh_profiles or not entry.get("profile_fetched")) and entry["rating_count"] > 0]
        if args.max_profiles:
            pending = pending[:args.max_profiles]
        with ThreadPoolExecutor(max_workers=max(1, min(args.workers, 4))) as pool:
            jobs = {pool.submit(enrich, professor, args.pause): professor for professor in pending}
            for index, job in enumerate(as_completed(jobs), 1):
                try:
                    job.result()
                except RuntimeError as error:
                    print(error, flush=True)
                if index % 25 == 0 or index == len(pending):
                    save(data)
                    print(f"Profiles {index}/{len(pending)}", flush=True)
    if args.resolve_campus:
        pending = [entry for entry in data["professors"] if not any(school["campus"] for school in entry["schools"]) and not entry.get("profile_city")]
        for index, professor in enumerate(pending, 1):
            try:
                professor["profile_city"] = profile_city(fetch(profile_url(professor)))
            except RuntimeError as error:
                print(error, flush=True)
            if index % 25 == 0 or index == len(pending):
                save(data)
                print(f"Campus {index}/{len(pending)}", flush=True)
            time.sleep(args.pause)


if __name__ == "__main__":
    main()
