"""Rebuild web/src/data/missing-curricula.json from official tables already verified.

Does not download. Source URLs and remaining gaps: CURRICULA-GAPS.md.
Claves were taken only from published plans / FCA semester lists — never invented.
"""

from __future__ import annotations

import json
from pathlib import Path


DATA = Path(__file__).resolve().parents[1] / "web/src/data"

# Enseñanza de Lenguas plan 2015-2 (plan de estudios) matched to Mapa-Curricular-LEL.pdf
LEL_OBLIGATORY = {
    "20238": 1, "20239": 1, "20240": 1, "20241": 1, "20242": 1, "20248": 1, "20243": 1, "20249": 1,
    "20244": 2, "20245": 2, "20246": 2, "20247": 2, "20428": 2, "20425": 2,
    "20429": 3, "20426": 3, "20427": 3, "20471": 3, "20477": 3,
    "20468": 4, "20469": 4, "20470": 4, "20476": 4, "20472": 4,
    "20473": 5, "20474": 5, "20475": 5, "20480": 5,
    "20478": 6, "20479": 6, "20481": 6,
    "20482": 7, "20484": 7, "20483": 7,
    "20485": 8,
}
LEL_ELECTIVES = [
    "20430", "20431", "20432", "20433", "20434", "20435",
    "20487", "20488", "20489", "20490", "20491", "20492", "20493", "20494", "20495", "20496",
    "20497", "20498", "20499", "20500", "20501", "20502", "20503", "20504", "20505", "20506",
    "20507", "20508", "20509", "20510", "20511", "20512", "20513", "20514", "20515",
]

# Traducción: only claves that appear as registered codes in the 2017 plan / consejo tables
TRAD_OBLIGATORY = {
    "20238": 1, "20239": 1, "20241": 1, "20240": 1, "20242": 1, "20243": 1, "20249": 1,
    "20244": 2, "20245": 2, "20247": 2, "20246": 2, "20248": 2,
}
TRAD_ELECTIVES = [
    "20430", "20431", "20432", "20433", "20434", "20435",
    "20487", "20488", "20489", "20490", "20491", "20492", "20493", "20494", "20495", "20496",
]

# Gestión Turística 2022-2 from https://fca.uabc.mx/lic.gestionturistica.php
GT = {
    1: ["38970", "38976", "38972", "38973", "38975", "38974", "38971"],
    2: ["38977", "38981", "38982", "38978", "38979", "38980", "38983"],
    3: ["40252", "40253", "40254", "40255", "40256", "38984"],
    4: ["40257", "40258", "40259", "40260", "40261", "40262", "40263"],
    5: ["40264", "40265", "40266", "40267", "40268", "40269", "40270"],
    6: ["40271", "40272", "40273", "40274", "40275", "40276"],
    7: ["39013", "40277"],
    8: ["40278", "40279"],
}
GT_ELECTIVES = [str(n) for n in range(40280, 40302)]


def entries(semester_map: dict[str, int], electives: list[str]) -> dict:
    out = {code: {"semester": sem, "elective": False} for code, sem in semester_map.items()}
    for code in electives:
        out[code] = {"semester": None, "elective": True}
    return out


def from_semesters(by_sem: dict[int, list[str]], electives: list[str]) -> dict:
    out = {}
    for sem, codes in by_sem.items():
        for code in codes:
            out[code] = {"semester": sem, "elective": False}
    for code in electives:
        out[code] = {"semester": None, "elective": True}
    return out


def build() -> None:
    lel = entries(LEL_OBLIGATORY, LEL_ELECTIVES)
    trad = entries(TRAD_OBLIGATORY, TRAD_ELECTIVES)
    gestion = from_semesters(GT, GT_ELECTIVES)
    tronco = from_semesters({1: GT[1], 2: GT[2]}, [])

    by_career = {}
    for campus in ("Mexicali", "Tijuana", "Ensenada"):
        by_career[f"Enseñanza de Lenguas · {campus}"] = dict(lel)
        by_career[f"Traducción · {campus}"] = dict(trad)
    for campus in ("Mexicali", "Tijuana"):
        by_career[f"Gestión Turística · {campus}"] = dict(gestion)
        by_career[f"Mercadotecnia · {campus}"] = dict(tronco)
        by_career[f"Negocios Internacionales · {campus}"] = dict(tronco)

    # Preserve titlesByCareer from the previous file when present (provenance).
    previous = {}
    path = DATA / "missing-curricula.json"
    if path.exists():
        previous = json.loads(path.read_text(encoding="utf8")).get("titlesByCareer", {})

    output = {
        "sources": [
            {
                "career": "Enseñanza de Lenguas",
                "url": "https://idiomas.mxl.uabc.mx/wp-content/uploads/2022/08/Plan-de-Estudios-Lic-en-Ensenanza-de-Lenguas.pdf",
                "plan": "2015-2 (claves from plan de estudios; semesters from Mapa-Curricular-LEL.pdf)",
            },
            {
                "career": "Enseñanza de Lenguas",
                "url": "https://idiomas.ens.uabc.mx/wp-content/uploads/2022/08/Mapa-Curricular-LEL.pdf",
                "plan": "2015-2 mapa curricular",
            },
            {
                "career": "Traducción",
                "url": "https://idiomas.ens.uabc.mx/wp-content/uploads/2023/02/Plan-de-estudios-LT-2017.pdf",
                "plan": "2017-2 (only claves registered in plan/consejo tables)",
            },
            {
                "career": "Traducción",
                "url": "https://idiomas.ens.uabc.mx/wp-content/uploads/2023/02/Mapa-curricular-LT-2017.pdf",
                "plan": "2017-2 mapa curricular",
            },
            {
                "career": "Gestión Turística · Mexicali",
                "url": "https://fca.uabc.mx/lic.gestionturistica.php",
                "plan": "2022-2 (semester lists published on FCA Mexicali program page)",
            },
            {
                "career": "Mercadotecnia · Mexicali",
                "url": "https://fca.uabc.mx/lic.mercadotecnia.php",
                "plan": "2022-2 tronco común only (semesters 1-2 DES económica-administrativa)",
            },
            {
                "career": "Negocios Internacionales · Mexicali",
                "url": "https://fca.uabc.mx/lic.negociosinternacionales.php",
                "plan": "2022-2 tronco común only (semesters 1-2)",
            },
        ],
        "byCareer": by_career,
        "titlesByCareer": previous,
    }
    path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    for key, courses in by_career.items():
        obligatory = sum(1 for item in courses.values() if not item["elective"])
        print(key, len(courses), "codes,", obligatory, "obligatory")


if __name__ == "__main__":
    build()
