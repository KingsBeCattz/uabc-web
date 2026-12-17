"""Import engineering timetables from FIAD and FCITEC, semester 2027-1.

Run from the repo root with pymupdf installed. Each grid has its own column
layout. Only publish groups whose sessions match the official weekly hours.
"""
import json
import re
import subprocess
import unicodedata
from collections import defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import quote

import pymupdf

OUTPUT = Path(__file__).resolve().parents[1] / "web/src/data/engineering-2027-1.json"
DAYS = ("lunes", "martes", "miercoles", "jueves", "viernes", "sabado")
# File, degree, center of subject key column, title bounds and weekly hour
# columns, expressed as percentages of the page width.
SOURCES = {
    23: ('https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/Horarios-IMEC-2027-1.pdf',
         'Ingeniería Mecánica', 13, 15, 35, [92]),
    1: ('https://fiad.ens.uabc.mx/perch/resources/horarios-civil-2027-1.pdf',
        'Ingeniería Civil', 3, 6, 26, [31, 34, 37]),
    2: ('https://fiad.ens.uabc.mx/perch/resources/horarios-2027-1-electronica.pdf',
        'Ingeniería en Electrónica', 14, 17, 38, [40, 49, 58]),
    3: ('https://fiad.ens.uabc.mx/perch/resources/horarioscomputacion2027-1.pdf',
        'Ingeniería en Computación', 5, 8, 40, [75, 79, 83]),
    4: ('https://fiad.ens.uabc.mx/perch/resources/horario-por-grupoindustrial2027-1.pdf',
        'Ingeniería Industrial', 12, 13, 21, [25, 29, 33]),
    5: ('https://fiad.ens.uabc.mx/perch/resources/horarios-bio-27-1.pdf',
        'Bioingeniería', 11, 25, 46, [14, 17, 20]),
    7: ('https://fiad.ens.uabc.mx/perch/resources/horarios-nano-27-1.pdf',
        'Ingeniería en Nanotecnología', 47, 30, 45, []),
    9: ('https://fiad.ens.uabc.mx/perch/resources/horarios-2027-1-tci.pdf',
        'Tronco común de Ingeniería', 9, 11, 26, [31, 35, 39]),
    11: ('https://fiad.ens.uabc.mx/perch/resources/horariope-isyte2027-1.pdf',
        'Ingeniería en Software y Tecnologías Emergentes', 4, 6, 31, [36, 39, 42]),
    13: ('https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/HORARIOS-2027-1-TCI_Completo_V1.pdf',
        'Tronco común de Ingeniería', 15, 17, 38, [91]),
    16: ('https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/FORMATO-OFICIAL-HORARIOS-DE-GRUPOS-2027-1.pdf',
        'Ingeniería Aeroespacial', 9, 11, 34, [86]),
    17: ('https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/Horarios-tutorías-2027-1.pdf',
        'Ingeniería Civil', 21, 23, 42, [78]),
    18: ('https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/Horarios_2027-1b.pdf',
        'Ingeniería Eléctrica', 7, 9, 38, [90]),
    19: ('https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/HORARIOS-INGENIERIA-EN-ENERGIAS-RENOVABLES-2027-1.pdf',
        'Ingeniería en Energías Renovables', 14, 16, 34, [82]),
    20: ('https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/TUTORÍAS-HORARIOS-ING.-INDUSTRIAL-2027-1.pdf',
        'Ingeniería Industrial', 11, 12, 33, [87]),
    21: ('https://citecuvp.tij.uabc.mx/wp-content/uploads/2026/12/Mecatrónica-FORMATO-OFICIAL-HORARIOS-2027-1.pdf',
        'Ingeniería en Mecatrónica', 14, 16, 36, [87]),
    22: ('https://citecuvp.tij.uabc.mx/is/wp-content/uploads/2026/12/Horarios-2027-1.pdf',
        'Ingeniería en Software y Tecnologías Emergentes', 10, 11, 33, [91]),
}
TIME = re.compile(r"(?<!\d)(\d{1,2}):00")


def norm(text):
    value = unicodedata.normalize("NFD", text.lower())
    return re.sub("[^a-z0-9]", "", value)


def words(page):
    return [((x + right) * 50 / page.rect.width, (y + bottom) / 2, clean)
            for x, y, right, bottom, token, *_ in page.get_text("words", sort=True)
            if (clean := token.replace("\u200b", "").strip())]


def subjects(ws, layout):
    key_x, left, right, cols = layout
    header = next((y for x, y, t in ws if abs(x-key_x) < 11 and norm(t) == "clave"), 0)
    if header:
        heading = {norm(t):x for x,y,t in ws if abs(y-header)<7}
        if "horas" in heading:
            cols = [heading["horas"]]
            key_x = heading["clave"]
            offset = key_x - layout[0]
            left += offset
            right += offset
        elif all(k in heading for k in ("hc","hl","ht")):
            cols = [heading[k] for k in ("hc","ht","hl")]
    keys = [(y, t) for x, y, t in ws if abs(x-key_x) < 2.1 and y > header and re.fullmatch(r"\d{5}", t)]
    for n, (y, key) in enumerate(keys):
        delta = min([abs(y-v) for v,k in keys if abs(v-y)>2]+[30]) / 2
        row = [(x,t) for x,v,t in ws if abs(v-y) < delta]
        title = " ".join(t for x,t in row if left <= x < right and t != key)
        title = re.split(r"\s+\d{4,5}\b|\s+\([Ss]e [Cc]arga|\s+\([Cc]on ", title)[0].strip()
        hours = sum(int(t) for x,t in row if t.isdigit() and len(t)==1 and any(abs(x-c)<1.35 for c in cols))
        # The nano grid lists credits only. For shared courses use the
        # weekly hours published for the same codes in other FIAD grids.
        if not cols:
            hours = {"33537":5, "33538":5, "33541":3, "34948":5}.get(key, 0)
        if len(norm(title)) >= 4 and 0 < hours <= 12:
            yield key, (title, hours)


def grid(ws, source, page):
    bounds = [r for item in page.get_drawings() if (r:=item['rect']).height>6 and r.width>18]
    width = page.rect.width
    labels = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado"]
    if source == 7:
        labels = ["lu","ma","mi","ju","vi","sa"]
    first = next(((x,y) for x,y,t in ws if norm(t) == labels[0]), None)
    if not first:
        return
    days = sorted((x, labels.index(norm(t))) for x,y,t in ws
                  if abs(y-first[1]) < 6 and norm(t) in labels)
    if len(days) < 5:
        return
    step = (days[-1][0]-days[0][0])/(len(days)-1)
    edge = days[0][0] - step/2
    # Keep left-to-right ordering when two times share one label.
    marks = [(y,int(m[1])) for x,y,t in ws if x < edge and y > first[1] for m in TIME.finditer(t)]
    slots = []
    for (y,a),(v,b) in zip(marks[::2], marks[1::2]):
        if 0 <= a < b <= 24:
            slots.append(((y+v)/2, a, b))
    if len(slots)<2:
        return
    for n,(cy,a,b) in enumerate(slots):
        top = (slots[n-1][0]+cy)/2 if n else (cy+first[1])/2
        bottom = (slots[n+1][0]+cy)/2 if n+1<len(slots) else cy+(cy-slots[n-1][0])/2
        for j,(cx,d) in enumerate(days):
            lo = (days[j-1][0]+cx)/2 if j else edge
            hi = (days[j+1][0]+cx)/2 if j+1<len(days) else cx+step/2
            rects = [r for r in bounds if r.x0 < cx*width/100 < r.x1 and r.y0<cy<r.y1 and r.height<110 and r.width<step*width/65]
            if rects:
                rect=min(rects, key=lambda r:r.height)
                top_y, bottom_y = rect.y0, rect.y1
            else:
                top_y, bottom_y = top,bottom
            cell = " ".join(t for x,y,t in ws if lo<=x<hi and top_y<=y<bottom_y)
            if cell:
                yield cell, (d,a,b)


def read_document(source, pdf):
    url, name, *layout = SOURCES[source]
    for n,page in enumerate(pdf):
        ws = words(page)
        text = " ".join(t for _,_,t in ws)
        group = re.search(r"grupo\s*:?\s*(\d{1,4})\b", text[:450], re.I)
        if source == 7:
            group = re.search(r"\b(7\d\d)\s+SEMESTRE", text, re.I)
        if not group:
            continue
        courses = dict(subjects(words(pdf[n+1]) if source==5 else ws, layout))
        sessions = defaultdict(set)
        cells = dict((slot, cell) for cell,slot in grid(ws,source,page))
        for slot,cell in cells.items():
            cell = cell.replace("MAGENTISMO", "MAGNETISMO")
            ids = set(re.findall(r"\b\d{5}\b",cell)) & courses.keys()
            if not ids:
                ids = {k for k,(title,_) in courses.items() if len(norm(title))>=7 and norm(title) in norm(cell)}
            # A merged title can occupy two successive hour rows.
            if not ids and source in (2,4,5,9,22):
                day,a,b = slot
                for other in [(day,a-1,a),(day,b,b+1)]:
                    adjacent = cells.get(other, "")
                    if not adjacent:
                        continue
                    combined = adjacent+" "+cell if other[1]<a else cell+" "+adjacent
                    for k,(title,_) in courses.items():
                        label = norm(title)
                        if (len(label)>=8 and label not in norm(adjacent) and label in norm(combined)):
                            ids.add(k)
                        if source == 22 and other[1]<a and k in adjacent and re.match(r"^[A-Z0-9]",cell) and not re.search(r"\[.\]",cell):
                            ids.add(k)
            if len(ids)==1:
                sessions[ids.pop()].add(slot)
        for key, slots in sessions.items():
            title,hours = courses[key]
            if sum(b-a for _,a,b in slots)!=hours or any(d>=5 for d,_,_ in slots):
                continue
            merged = []
            for d,a,b in sorted(slots):
                if merged and merged[-1][0]==d and merged[-1][2]==a:
                    merged[-1][2]=b
                else:
                    merged.append([d,a,b])
            yield {"paginaPdf":n+1, "grupoPagina":group[1], "clave":key, "materia":title,
                   "sesiones":[{"dia":DAYS[d],"inicio":f"{a:02}:00","fin":f"{b:02}:00"} for d,a,b in merged]}


def build(cache):
    programs=[]
    for source,(url,name,*_) in SOURCES.items():
        path=cache/f"{source}.pdf"
        if not path.exists():
            subprocess.run(["curl","-fLsS","--retry","2",quote(url, safe=":/%"),"-o",str(path)], check=True)
        with pymupdf.open(path) as pdf:
            rows=list(read_document(source,pdf))
        # Conflicting revisions for the same group must not be combined.
        by_group = defaultdict(list)
        for row in rows:
            by_group[row["grupoPagina"], row["clave"]].append(row)
        rows = [items[0] for items in by_group.values()
                if all(item["sesiones"] == items[0]["sesiones"] for item in items)]
        print(source,name,len(rows),len(set(r['clave'] for r in rows)))
        programs.append(dict(campus="Ensenada" if source<12 else "Tijuana",name=name,url=url,rows=rows))
    OUTPUT.write_text(json.dumps(programs,ensure_ascii=False,separators=(",",":")),encoding="utf-8")


if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        build(Path(directory))

