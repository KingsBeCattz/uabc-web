"""Import Facultad de Deportes Mexicali's published 2027-1 groups.

The faculty publishes each group as an HTML week grid at
https://deportes.mxl.uabc.mx/sistemaTutorias/oferta/{grupo}.
"""

import json
import re
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "web/src/data"
BASE = "https://deportes.mxl.uabc.mx/sistemaTutorias"
PERIOD = "2027-1"
DAYS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado"]
KINDS = {
    "clase": "C",
    "taller": "T",
    "practica": "P",
    "práctica": "P",
    "laboratorio": "L",
    "virtual": "C",
}


def fetch(path):
    request = urllib.request.Request(
        BASE + path, headers={"User-Agent": "UABC-app-schedule-index/1.0"}
    )
    with urllib.request.urlopen(request, timeout=45) as response:
        return response.read().decode("utf-8", "replace")


class GroupPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.period = False
        self.group = ""
        self.plan = ""
        self.stack = []
        self.cell_day = None
        self.occupancy = [0] * 6
        self.column = 0
        self.in_time = False
        self.in_block = False
        self.block_kind = ""
        self.block_title = ""
        self.block_code = ""
        self.block_teacher = ""
        self.collect = None
        self.buffer = []
        self.blocks = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get("class", "")
        self.stack.append((tag, classes))
        if tag == "span" and "badge-soft" in classes:
            self.collect = "badge"
            self.buffer = []
        if tag == "h2" and "offer-detail" in " ".join(c for _, c in self.stack):
            self.collect = "group"
            self.buffer = []
        if tag == "tbody":
            self.occupancy = [0] * 6
        if tag == "tr" and any(t == "tbody" for t, _ in self.stack):
            self.occupancy = [max(0, n - 1) for n in self.occupancy]
            self.column = 0
        if tag == "td" and "offer-cell" in classes:
            while self.column < 6 and self.occupancy[self.column]:
                self.column += 1
            rowspan = int(attrs.get("rowspan") or 1)
            if 0 <= self.column < 6:
                self.occupancy[self.column] = rowspan
                self.cell_day = DAYS[self.column] if "offer-cell-filled" in classes else None
                self.column += 1
            else:
                self.cell_day = None
        if tag == "div" and "offer-block" in classes:
            self.in_block = True
            self.block_kind = self.block_title = self.block_code = self.block_teacher = ""
        if self.in_block and tag == "span" and "offer-block-type" in classes:
            self.collect = "kind"
            self.buffer = []
        if self.in_block and tag == "strong":
            self.collect = "title"
            self.buffer = []
        if self.in_block and tag == "small" and "offer-block-code" in classes:
            self.collect = "code"
            self.buffer = []
        if self.in_block and tag == "small" and self.collect is None:
            self.collect = "meta"
            self.buffer = []

    def handle_endtag(self, tag):
        closing = {"badge": "span", "group": "h2", "kind": "span", "title": "strong", "code": "small", "meta": "small"}
        if self.collect and closing.get(self.collect) == tag:
            text = re.sub(r"\s+", " ", "".join(self.buffer)).strip()
            if self.collect == "badge":
                if PERIOD in text:
                    self.period = True
                if text.startswith("Plan "):
                    self.plan = text[5:]
            if self.collect == "group" and text.startswith("Grupo "):
                self.group = text.split(" ", 1)[1].strip()
            if self.collect == "kind":
                self.block_kind = re.sub(r"^[^A-Za-zÁÉÍÓÚÑáéíóúñ]+", "", text).strip()
            if self.collect == "title":
                self.block_title = text
            if self.collect == "code":
                self.block_code = text
            if self.collect == "meta":
                cleaned = re.sub(r"^(salón|salon)\s+", "", text, flags=re.I)
                if cleaned and cleaned != text:
                    pass
                elif text:
                    self.block_teacher = text
            self.collect = None
            self.buffer = []
        if tag == "div" and self.in_block and self.stack and "offer-block" in self.stack[-1][1]:
            self.flush_block()
            self.in_block = False
        if self.stack and self.stack[-1][0] == tag:
            self.stack.pop()

    def handle_data(self, data):
        if self.collect:
            self.buffer.append(data)

    def flush_block(self):
        if not self.cell_day or not self.block_title or not self.block_code:
            return
        match = re.match(r"(\d{4,6})\s*·\s*(\d\d:\d\d)[–-](\d\d:\d\d)", self.block_code)
        kind = self.block_kind.casefold()
        if not match or kind not in KINDS:
            return
        self.blocks.append(
            dict(
                grupoPagina=self.group,
                clave=match[1],
                tipo=KINDS[kind],
                control=f"dep-{self.group}-{match[1]}-{kind}",
                materia=self.block_title,
                docente="" if re.fullmatch(r"vacante", self.block_teacher.strip(), re.I) else re.sub(r"\s+", " ", self.block_teacher).strip(),
                paginaPdf=1,
                plan=self.plan,
                sesiones=[dict(dia=self.cell_day, inicio=match[2], fin=match[3])],
            )
        )


def merge(rows):
    merged = {}
    for row in rows:
        key = (row["grupoPagina"], row["clave"], row["control"], row["tipo"], row["docente"])
        entry = merged.setdefault(key, {**row, "sesiones": []})
        for session in row["sesiones"]:
            if session not in entry["sesiones"]:
                entry["sesiones"].append(session)
    return [row for row in merged.values() if row["sesiones"]]


def build():
    listing = fetch("/oferta")
    groups = sorted(set(re.findall(r'href="/sistemaTutorias/oferta/([^"]+)"', listing)))
    rows = []
    urls = []
    for group in groups:
        page = GroupPage()
        html = fetch(f"/oferta/{group}")
        page.feed(html)
        if not page.period:
            print("skip", group, "not", PERIOD)
            continue
        if not page.blocks:
            raise ValueError(f"No sessions parsed: {group}")
        rows.extend(page.blocks)
        urls.append(f"{BASE}/oferta/{group}")
        print(group, len(page.blocks), "blocks")
    program = dict(
        campus="Mexicali",
        faculty="Facultad de Deportes",
        name="Licenciatura en Actividad Física y Deportes",
        urls=urls,
        rows=merge(rows),
    )
    (DATA / "sports-2027-1.json").write_text(
        json.dumps([program], ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print("imported", len(program["rows"]), "rows from", len(urls), "groups")


if __name__ == "__main__":
    build()
