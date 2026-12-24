# Ranking and schedule source coverage

Checked on 24 December 2026. Run `python scripts/extract_ranking_schedules.py` to refresh the source files. The command validates each PDF's `Periodo` and records imported and rejected source counts in `web/src/data/ranking-schedule-sources.json`. Deportes Mexicali groups come from `python scripts/extract_deportes_2027_1.py`.

## 2027-1

The schedule creator uses only 2027-1 sources. This import adds 17 official PDFs and 21 program records from:

- FCQI Tijuana: ten preliminary schedules, [updated 17 December](https://fcqi.tij.uabc.mx/). Re-checked 22 December: the `Horarios-*-2027-1.pdf` files remain live with `Periodo: 2027-1`.
- FCAYS Ensenada: five schedules from its [timetable page](https://fcays.ens.uabc.mx/horarios/). Existing 2027-1 imports cover another seven programs there.
- [FPIE Mexicali](https://fpie.mxl.uabc.mx/): five programs in one PDF.
- [Odontología Mexicali](https://odontologia.mxl.uabc.mx/odo3/horarios/): one program.
- [FCH Mexicali](https://fch.mxl.uabc.mx/) now advertises reinscripciones 2027-1 on the homepage; those career PDFs were already imported.
- [Deportes Mexicali](https://deportes.mxl.uabc.mx/sistemaTutorias/oferta) publishes 19 groups for 2027-1 in its tutoring portal (Licenciatura en Actividad Física y Deportes). Imported 24 December.

The repository's earlier imports also cover Mexicali Engineering and Medicine/Nutrition, Ensenada Science and FIAD, and Tijuana FCITEC. The academic registry lists programs without a verified current timetable as unavailable in the creator.

### Missing faculties sweep (24 December 2026)

A second pass the same day still found **no new Periodo 2027-1 group PDFs**. WordPress media search, encoded FCA Mexicali download URLs, and common `Horarios-2027-1.pdf` guesses all failed. Do not import the 2026-2 / 2026-1 / 2025-2 files below into the schedule creator.

- [FCA Mexicali](https://fca.uabc.mx/horarios.php) still lists **2026-2** careers; the linked PDFs still 404 after URL-encoding spaces.
- [FCA Tijuana](https://fca.tij.uabc.mx/) publishes 2027-1 calendar dates, not group catalogs.
- [Facisalud Valle de las Palmas](https://uabcfacisalud.com/horarios/) WordPress media is still **2026-2** (Medicina, Enfermería, Psicología, Fisioterapia, Cirujano Dentista). The only 2027-1 PDF is the academic calendar.
- [Turismo Tijuana](https://ftm.tij.uabc.mx/alumnos/) media is still **2026-1** (`Horario-TC/LM/LGT/LG-2026-1.pdf`). There is no `/wp-content/uploads/2026/12/` 2027-1 drop.
- [Artes Mexicali](http://www.facultaddeartesmexicaliuabc.com/) media search for horario still returns **2025-2** visual-arts / danza / cine / animación PDFs. Search for `2027-1` has no timetable file.
- [Medicina Tijuana](https://medicina.tij.uabc.mx/) media is still **2026-2** (optativas, PP, CUES).
- [Enfermería Mexicali](https://enfermeria.mxl.uabc.mx/) posted December 2026 **JPG** “Horarios del Centro de Ciencias de la Salud” images, not parseable 2027-1 PDFs.
- [Gastronomía Ensenada](https://feg.ens.uabc.mx/) still publishes **2026-2** Enología / Gastronomía PDFs; 2027-1 files are induction and school-calendar dates.
- [FCIAS Tecate](https://sites.google.com/uabc.edu.mx/fcias/horarios) image schedules remain titled **Horarios 2025-1**.
- [Arquitectura Mexicali](http://arquitectura.mxl.uabc.mx/?page_id=545), Derecho Mexicali/Tijuana, FEYRI, Humanidades, Idiomas, Artes Ensenada/Tijuana, Odontología Tijuana, Deportes Ensenada/Tijuana, Ciencias Marinas, and San Quintín still have no reachable parseable 2027-1 group PDF.
- Ciencias Ensenada's public [horarios](https://ciencias.ens.uabc.mx/horarios/) page still surfaces 2026-2 links; the existing `documentos/horarios/2027/` PDFs remain available and already imported.

## 2025-2 and 2026-1/2

The ranking includes 3,535 unique associations between teacher and subject from 39 verified timetable PDFs in six faculty/campus pairs: Ensenada Science and FCAYS; Mexicali Engineering and FPIE; Tijuana FCQI and Contaduría y Administración. These records do not add old groups to the schedule creator. The ranking also retains its separately sourced public professor index for other faculties. Source URLs and parsed row counts are in `web/src/data/ranking-schedule-sources.json`.

This is not complete official timetable coverage for all 42 faculty/campus pairs. Some faculties do not expose their 2025/2026 schedules as accessible, parseable PDFs; for example, the 2026-2 links on [FCA Mexicali's timetable page](https://fca.uabc.mx/horarios.php) currently return 404. Do not infer that a professor was absent from a faculty because they do not appear in these imports.
