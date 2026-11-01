# Etapas de las materias ofertadas en 2024-2

La pantalla de Materias agrupa la oferta histórica de la Facultad de Ingeniería Mexicali por **etapa básica, disciplinaria o terminal**. La fuente de cada etapa es la sección 5.4, «Características de las unidades de aprendizaje por etapas de formación», del plan oficial que corresponde a la carrera y versión de plan indicada en `Horarios-2024-2.pdf`.

| Carrera | Plan | Documento oficial | Materias con etapa identificada | Por confirmar |
| --- | --- | --- | ---: | ---: |
| Ingeniería Civil | 2020-1 | [Plan de estudios](https://ingenieria.mxl.uabc.mx/pe_ici/wp-content/uploads/2024/02/planestudios20201.pdf) | 62 de 66 | 4 |
| Ingeniería en Computación | 2020-1 | [Plan de estudios](https://ingenieria.mxl.uabc.mx/pe_ico/wp-content/uploads/2023/10/plan_estudios_computacion_2020-1.pdf) | 53 de 59 | 6 |
| Bioingeniería | 2020-1 | [Plan de estudios](https://ingenieria.mxl.uabc.mx/pe_ibi/wp-content/uploads/2024/02/plan_estudios_bioingenieria_2020-1.pdf) | 54 de 61 | 7 |
| Ingeniería en Mecatrónica | 2019-2 | [Plan de estudios](https://ingenieria.mxl.uabc.mx/pe_ima/wp-content/uploads/2024/02/plan_estudios_mecatronica_2019-2.pdf) | 52 de 57 | 5 |
| Ingeniería Industrial | 2019-2 | [Plan de estudios](https://ingenieria.mxl.uabc.mx/pe_iin/wp-content/uploads/2024/03/plan_estudios_industrial_2019-2.pdf) | 62 de 72 | 10 |

Estos conteos incluyen las materias de tronco común que aparecen en la oferta de cada carrera. El catálogo visual puede contener menos materias cuando una oferta no produce un grupo utilizable por sus sesiones.

## Cómo se asigna la etapa

`scripts/build_curriculum_stages.py` descarga los cinco planes a la carpeta temporal del sistema, lee sus tablas de etapa y cruza primero los títulos exactos de las filas, luego los nombres largos repartidos en varias líneas, con la oferta 2024-2. El resultado versionado está en `web/src/data/etapas-2024-2.json`. Se revisaron tres excepciones: el error «Contreto» de la oferta civil corresponde a «Tecnología del Concreto» disciplinaria; «Administración» es disciplinaria en Mecatrónica e Industrial, aunque la palabra también aparece en nombres de otras materias.

Cuando el nombre no coincide de forma inequívoca, la aplicación muestra **Etapa por confirmar**. Esto ocurre, por ejemplo, con talleres artísticos de tronco común y algunas optativas o materias especiales que no aparecen en la tabla del plan. No se asigna una etapa a partir de la clave, el horario o una suposición por el título.

La etapa indica la ubicación curricular, no garantiza que un alumno pueda inscribirse: el MVP no valida seriación, créditos aprobados ni cupos. Tampoco asigna un semestre fijo a las optativas, porque los planes permiten cursarlas en distintos periodos.

Para reconstruir el archivo de etapas desde los documentos oficiales:

```powershell
.venv\Scripts\python scripts/build_curriculum_stages.py
```

## Filtro por semestre

El filtro usa los mapas curriculares de la sección 5.6 de esos mismos planes. Las páginas del mapa y las claves clasificadas están en `web/src/data/semestres-2024-2.json`. Cada semestre indica dónde aparece la materia en el mapa de su carrera; no comprueba seriación ni obliga al alumno a cursarla en ese periodo.

| Carrera | Con semestre identificado | Sin semestre confirmado |
| --- | ---: | ---: |
| Ingeniería Civil | 52 de 66 | 14 |
| Ingeniería en Computación | 46 de 59 | 13 |
| Bioingeniería | 46 de 61 | 15 |
| Ingeniería en Mecatrónica | 41 de 57 | 16 |
| Ingeniería Industrial | 48 de 72 | 24 |

Los mapas del PDF son imágenes. `scripts/build_curriculum_semesters.py` les aplica OCR, compara los nombres con la oferta y guarda solo coincidencias claras; algunas lecturas de la imagen se corrigieron manualmente contra el mapa. Las optativas y materias que no se pueden ubicar con seguridad aparecen en **Sin semestre**, para que sigan disponibles en la búsqueda.

Para reconstruir el archivo de semestres:

```powershell
.venv\Scripts\python -m pip install -r scripts/requirements-curriculum.txt
.venv\Scripts\python scripts/build_curriculum_semesters.py
```
