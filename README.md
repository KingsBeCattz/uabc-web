# Ruta · MVP local de horarios UABC

Planificador independiente de horarios con **Next.js**, **HeroUI v3** y datos extraídos del PDF `Horarios-2024-2.pdf`. El documento contiene la cuadrícula histórica **2024-2** de la Facultad de Ingeniería Mexicali. La aplicación no se conecta a UABC, no consulta cupos actuales y no inscribe ni puja materias.

## Ejecutar

Requisitos: Node.js compatible con Next.js 16 y Python 3.10 o posterior. El optimizador usa Google OR-Tools; la extracción usa PyMuPDF.

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
cd web
npm ci
npm run dev
```

Abrir `http://localhost:3000`. Para comprobar la lógica y compilar:

```powershell
cd web
npm test
npm run build
cd ..
.venv\Scripts\python -m unittest discover -s scripts -p "test_*.py"
```

Si aparece el aviso de desarrollo «Security Insight» con Next.js 16.4.0, hay un servidor antiguo todavía abierto. Detén ese proceso, vuelve a ejecutar `npm run dev` y recarga la pestaña. El proyecto usa Next.js 16.4.3 y tiene `devIndicators: false` en `web/next.config.ts`.

Para regenerar el catálogo a partir del PDF en la raíz:

```powershell
.venv\Scripts\python scripts/extract_2024_2.py
```

**Flujo de datos:** `Horarios-2024-2.pdf` → `scripts/extract_2024_2.py` (PyMuPDF, texto y posiciones de columnas) → `web/src/data/oferta-2024-2.json` → `coursesForCareer` (combina componentes C/T/L/P) → `/api/solve` → `scripts/solve_ortools.py` (Google OR-Tools CP-SAT) → calendario. El JSON extraído ya está incluido en el repositorio; no se vuelve a leer el PDF cada vez que alguien genera un horario.

## Qué incluye el MVP

- Interfaz con progreso visible de Inicio, Materias, Filtros, Cambios y Guardar. La fase de Materias muestra la oferta de la carrera agrupada por etapa curricular, con búsqueda y filtro por semestre; Filtros y Resultados muestran el calendario. Al continuar, la selección de carrera se desvanece y el bento de Materias conserva su altura mientras se contrae para mostrar los filtros y el calendario.
- **Tronco común** y cinco carreras: Ingeniería Civil, Ingeniería en Computación, Ingeniería en Mecatrónica, Ingeniería Industrial y Bioingeniería.
- Catálogo 2024-2 extraído de 143 páginas de esas categorías dentro de un PDF de 250 páginas: **1,769 filas leídas y 1,692 componentes únicos** tras unir sesiones repetidas del mismo control.
- Selección de hasta siete materias, horas de entrada/salida, día libre obligatorio y bloque libre diario.
- Calendario de lunes a viernes con diez horas visibles a la vez y desplazamiento suave dentro del panel para consultar el resto. Dos sesiones etiquetadas como sábado en el PDF quedan fuera del catálogo utilizable para que ninguna clase desaparezca del horario mostrado.
- Optimización con Google OR-Tools CP-SAT, hasta tres alternativas completas sin choques y calendario semanal con controles de grupo.
- Al agregar una materia se abre una lista de docentes de la oferta 2024-2. Todos están permitidos inicialmente; la tachita veta sus grupos y la palomita los vuelve a permitir. El número de grupos ofertados cuenta grupos únicos, no componentes de clase. Las fotos son ejemplos de HeroUI; los correos `@uabc.edu.mx` son marcadores de posición y las estrellas no tienen calificación verificada.
- Resultados a pantalla completa con alternativas en pestañas centradas, calendario y aviso de progreso. Un panel lateral permite ajustar los filtros y recalcular sin volver a elegir materias; la selección de materias se edita por separado. La interacción para indicar que se perdió un grupo está pendiente de rediseño.
- Cada alternativa puede guardarse como CSV con materia, clave, grupo, controles, día y horas; la descarga completa el último checkpoint del progreso.
- En resultados, las líneas de entrada y salida explican los límites al pasar el cursor. Cada bloque de clase se puede abrir para editar la materia, elegir un reemplazo o quitarla; las opciones se recalculan al aplicar el cambio.
- Si las materias seleccionadas no caben juntas, identifica un conjunto de materias en conflicto y ofrece quitar la menor cantidad necesaria para obtener un horario.
- Si solo fallan los filtros de hora, día libre o bloque libre, propone en el calendario un horario con todas las materias y sin choques. Marca las clases fuera de los filtros y muestra cuánto habría que adelantar la entrada, retrasar la salida o usar el tiempo libre.

## Límites importantes

- El único archivo adjunto es de **2024-2**. Para cubrir 2024-1 hace falta otro PDF. Los datos no describen la oferta 2026 ni la disponibilidad actual.
- `CAP` es la capacidad histórica publicada; el PDF no permite saber cuántos lugares quedan. El MVP no predice la probabilidad de ganar una puja ni asigna puntos.
- El PDF lista componentes `C`, `T`, `L` y `P` sin una regla de enlace explícita. El MVP combina un control por tipo dentro del mismo grupo de página. Hay que verificar con la institución si esa asociación coincide con la inscripción real.
- El parser repara acentos comunes dañados en la capa de texto del PDF. Si aparece un nombre extraño, abrir la página citada en la interfaz y corregir la regla de extracción.
- Los planes viven solo en la sesión del navegador, aunque se pueden descargar como CSV. La API local ejecuta Python para optimizar; todavía no hay cuentas, base de datos ni despliegue.

## Documentos

- [Modelo matemático](MATEMATICAS_MVP.md): variables, restricciones, puntuación y reoptimización.
- [Etapas curriculares 2024-2](CURRICULO_2024_2.md): fuentes oficiales, cobertura y casos sin etapa confirmada.
- [Arquitectura](ARQUITECTURA.md): requisitos y evolución prevista.
- [Componentes HeroUI](COMPONENTES_HEROUI.md): inventario de componentes y uso en la interfaz.
- [Guía de diseño Unslop](.agents/skills/unslop/SKILL.md): criterio de espaciado, tamaños y revisión visual incorporado al proyecto. Creada por [Damir Sokolovsky](https://github.com/heydamir/unslop), licencia CC BY 4.0.
- [VPS](INFRAESTRUCTURA_VPS.md) y [AWS](INFRAESTRUCTURA_AWS.md): despliegues futuros y costos estimados.
