# Plan del proyecto: planificador de subasta de materias UABC

> Estado: MVP local disponible desde el 30 de octubre de 2026. Este documento describe el producto completo previsto; lo implementado y sus límites están en [README.md](README.md) y las ecuaciones en [MATEMATICAS_MVP.md](MATEMATICAS_MVP.md).

## 1. Idea y alcance

Aplicación **independiente y no oficial** para que estudiantes de UABC armen horarios posibles antes y durante la subasta de materias. El estudiante elige campus, unidad académica, carrera y periodo; consulta materias y grupos ofertados; expresa sus preferencias; y recibe varias combinaciones de horario con sus ventajas y restricciones.

Cuando pierde un grupo, pulsa **«Me ganaron esta»**. La aplicación marca ese grupo como no disponible para ese estudiante y vuelve a resolver el horario. Debe ofrecer dos formas de hacerlo:

1. **Conservar lo posible:** fijar los grupos ya confirmados o elegidos como intocables y buscar otro grupo de la misma materia, o ajustar las demás materias si hace falta.
2. **Rehacer desde cero:** recalcular todas las materias aún no confirmadas con las restricciones actuales y la nueva exclusión.

Si no existe una solución que cumpla todo, mostrar qué requisito la bloquea y proponer cambios concretos: otro grupo, otra materia opcional, ampliar una franja horaria, aceptar un hueco, o reducir créditos. Nunca prometer un cupo o una inscripción real.

## 2. Usuarios y recorridos

| Rol | Puede hacer |
| --- | --- |
| Estudiante | Elegir carrera y periodo, revisar oferta, indicar materias obligatorias/deseadas/prohibidas, configurar horarios y puntos, generar y guardar planes, marcar pérdidas y confirmaciones. |
| Administrador de datos | Importar y revisar oferta, corregir materias/grupos/horarios/cupos, publicar una versión del catálogo y registrar su procedencia. |

**Recorrido principal:** seleccionar carrera → seleccionar materias → indicar restricciones y prioridades → generar alternativas → comparar horarios → guardar plan → marcar «Me ganaron esta» → reoptimizar.

## 3. Requisitos funcionales

### Catálogo

- Filtrar por campus, unidad académica, carrera, plan de estudios, periodo y etapa/semestre cuando corresponda.
- Mostrar materia, clave, créditos, carácter obligatorio u optativo, grupo, docente **si el dato está disponible**, modalidad, lugar, horarios por día, cupo publicado y fecha de actualización.
- Modelar una materia con varios grupos, y un grupo con varias sesiones semanales; incluir clases que cruzan mediodía, laboratorios y sesiones de distinta duración.
- Importar CSV/XLSX por un administrador, validar filas, mostrar errores antes de publicar y conservar la versión anterior. Una integración con fuentes oficiales queda condicionada a acceso y autorización de uso.
- Distinguir **cupo publicado**, **cupo observado** y **disponibilidad confirmada por el usuario**. Un dato desactualizado no debe presentarse como cupo en tiempo real.

### Preferencias del estudiante

- Definir rango permitido de entrada y salida por día, días libres deseados, bloques libres obligatorios u opcionales, máximo de horas dentro del campus y máximo de huecos.
- Elegir materias obligatorias, deseadas y excluidas; fijar mínimo/máximo de materias o créditos y prioridades entre opciones.
- Indicar grupos, docentes o franjas favoritas cuando existan datos; bloquear manualmente grupos imposibles.
- Registrar un presupuesto de puntos y, si la subasta lo permite, una asignación propuesta de puntos por materia/grupo. Las reglas reales de puja, desempate, límites y efectos de perder una materia se deben confirmar antes de implementar esta parte como simulador.

### Generación y recuperación

- Generar varias alternativas **distintas** sin choques de horario, respetando requisitos obligatorios y prerrequisitos conocidos.
- Ordenar alternativas por una puntuación explicable: materias prioritarias, créditos, menor tiempo muerto, horario compacto, días libres y preferencias personales. Mostrar por qué ganó cada alternativa.
- Separar **restricciones duras** (sin cruces, materias excluidas, bloque libre obligatorio, grupos ya confirmados) de **preferencias blandas** (salir temprano, menos huecos, docente favorito).
- Al pulsar «Me ganaron esta», excluir el **grupo perdido** del cálculo. Preguntar mediante la interfaz si se perdió únicamente ese grupo o toda la materia; conservar una bitácora reversible de cambios.
- Buscar primero otro grupo de la misma materia. Si no cabe, recombinar grupos o materias no confirmados. La modalidad «desde cero» permite reemplazos más amplios. Jamás mover un grupo confirmado sin consentimiento explícito.
- Si no hay solución, explicar las restricciones incompatibles y sugerir la relajación mínima. No inventar una alternativa cuando el catálogo no la ofrece.
- Permitir comparar, guardar, duplicar y exportar horarios (imagen/PDF o calendario) una vez que exista un plan estable.

### Administración y confianza

- Registro de origen, fecha, periodo y versión de cada importación; vista previa y revisión antes de publicar.
- Validación de horarios duplicados, claves desconocidas, créditos inválidos, grupos sin sesiones y diferencias entre versiones.
- Aviso visible de que el producto es una herramienta de planificación independiente y que la inscripción y los cupos se verifican en el sistema oficial de UABC.

## 4. Modelo del optimizador

Una variable binaria `x[grupo]` indica si el grupo entra al horario. Para cada materia, seleccionar a lo sumo un grupo; para una materia obligatoria solicitada, exactamente uno si es factible. Dos grupos con sesiones que se traslapan no pueden seleccionarse juntos. También se aplican límites de créditos, franjas permitidas, bloques libres, exclusiones y grupos confirmados.

El objetivo pondera preferencias, pero **nunca compensa una violación de una restricción dura**. Para entregar varias soluciones, se busca una solución, se excluye esa combinación exacta y se vuelve a resolver hasta reunir alternativas útiles o alcanzar un límite de tiempo. Una comparación de diversidad evita mostrar cinco horarios casi iguales.

La pérdida de un grupo crea un evento `grupo_perdido` y añade una exclusión al problema. El modo «conservar» fija los grupos confirmados y penaliza cambios frente al plan anterior; el modo «desde cero» quita esa penalización para los grupos no confirmados. Una materia solo se excluye completa cuando el estudiante lo indica. Los puntos y el riesgo de quedarse fuera deben tratarse como **estimaciones o escenarios**, no como predicción garantizada; requieren reglas de subasta y datos históricos verificables.

**Motor propuesto:** [Google OR-Tools CP-SAT](https://developers.google.com/optimization/cp/) en Python. Permite expresar restricciones de selección y horario y optimizar preferencias. Para un prototipo pequeño se puede empezar con una implementación simple y comparar resultados contra CP-SAT antes de añadir complejidad.

## 5. Arquitectura propuesta

```text
Navegador
   │
   ▼
Next.js (React + TypeScript)
   ├── Interfaz: catálogo, preferencias y calendario
   └── Servidor: rutas API, validación y lógica de planes
          ├── PostgreSQL: catálogo versionado, preferencias, planes y eventos
          └── Worker Python + OR-Tools: generación y reoptimización
```

**Decisión:** usar [Next.js](https://nextjs.org/docs) para el frontend y las rutas API del MVP. La mención anterior de NestJS provenía de un error de nombre; no forma parte del stack inicial. Si el backend crece y conviene separarlo, se evaluará entonces un servicio independiente.

### Estructura prevista del repositorio

```text
uabc-app/
├── apps/
│   └── web/                 # Next.js: pantallas, rutas API y lógica de aplicación
├── services/
│   └── optimizer/           # Python, OR-Tools, contratos y pruebas del solver
├── packages/
│   ├── contracts/           # Esquemas y tipos compartidos de la API
│   └── ui/                  # Componentes visuales reutilizables, si hacen falta
├── infra/                   # Docker Compose local/VPS e infraestructura AWS opcional
├── docs/                    # Reglas confirmadas, decisiones y especificaciones
├── .github/workflows/       # CI: calidad, pruebas y despliegue controlado
└── ARQUITECTURA.md
```

**Módulos de dominio previstos dentro de Next.js:** `catalog`, `imports`, `preferences`, `plans`, `optimization`, `users` y `admin`. La lógica de negocio vivirá en módulos del servidor y las rutas API solo validarán y coordinarán solicitudes.

**Entidades iniciales:** `Campus`, `UnidadAcademica`, `Carrera`, `PlanEstudios`, `Periodo`, `Materia`, `OfertaMateria`, `Grupo`, `Sesion`, `Importacion`, `Usuario`, `Preferencias`, `PlanHorario`, `SeleccionPlan` y `EventoPlan`. Materias y grupos deben referirse a una versión concreta del catálogo para que un horario guardado siga siendo interpretable después de otra importación.

**API inicial sugerida:** `GET /catalogo`, `POST /planes/generar`, `GET /planes/:id`, `POST /planes/:id/grupos/:grupoId/perdido`, `POST /planes/:id/reoptimizar` y endpoints administrativos de importación. Los contratos se definen en OpenAPI y se validan en servidor.

## 6. Tecnologías y razón de uso

| Área | Elección propuesta | Razón / momento |
| --- | --- | --- |
| Frontend | Next.js, React, TypeScript, HeroUI v3, Tailwind CSS v4 | Componentes accesibles, formularios y calendario interactivo; empezar en MVP. |
| API y lógica de servidor | Next.js Route Handlers, TypeScript, validación de esquemas y OpenAPI si hay consumidores externos | Una sola aplicación para el MVP; mantener la lógica separada de las rutas. |
| Datos | PostgreSQL + migraciones + ORM a elegir (Prisma o Drizzle) | Relaciones de catálogo, versiones y planes; empezar en MVP. |
| Optimización | Python + Google OR-Tools CP-SAT | Restricciones, alternativas y replanificación; empezar con casos reales pequeños. |
| Pruebas | Vitest/Jest según proyecto, Pytest, Playwright | Validar reglas del solver, API y recorrido principal. |
| Desarrollo | Git, GitHub Actions, Docker Compose | Reproducibilidad y CI desde el inicio. |
| Primer despliegue | VPS, Docker Compose, Caddy, Redis | Ejecutar Next.js, PostgreSQL y worker con una cola y HTTPS en una máquina. |
| Infraestructura AWS opcional | Amplify, API Gateway, Lambda, SQS, RDS, S3 y CloudWatch | Evaluar servicios administrados y mayor disponibilidad según carga y presupuesto. |

El plan oficial de **Ingeniería de Datos e Inteligencia Artificial** de UABC incluye Bases de Datos, Cómputo Paralelo y Distribuido, Cómputo en la Nube, Inteligencia Artificial y MLOps; este proyecto permite practicar esas áreas con un caso concreto. **Confirmar que «IDIA» se refiere a esa carrera y a qué campus/plan se quiere apuntar primero.** [Fuente UABC](https://cgfp.uabc.mx/licenciatura-en-ingenieria-de-datos-e-inteligencia-artificial/).

Para el **primer piloto público**, la opción recomendada es [VPS + Docker Compose](INFRAESTRUCTURA_VPS.md). Para la **versión final con disponibilidad durante los picos de subasta**, la candidata es una arquitectura con web/API redundantes, worker separado y base de datos administrada con alta disponibilidad; [AWS](INFRAESTRUCTURA_AWS.md) es una forma de construirla. Una sola VPS no da esa disponibilidad y Kubernetes en una sola VPS tampoco. La plataforma final se decide con métricas y presupuesto. [Límites oficiales de AWS Lambda](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html).

## 7. Seguridad, privacidad y calidad de datos

- Guardar el mínimo de datos personales. Para el primer prototipo, permitir uso sin cuenta y persistir planes localmente o con un identificador anónimo; añadir cuentas si compartir/sincronizar lo exige.
- Si se habilitan cuentas, controlar acceso a planes por usuario, cifrar el transporte, proteger secretos y registrar acciones administrativas.
- No solicitar credenciales de UABC ni automatizar pujas o inscripciones sin una integración autorizada.
- Validar y sanitizar importaciones; limitar tamaño y frecuencia de solicitudes de optimización.
- Mostrar fecha y procedencia del catálogo y permitir correcciones auditables.

## 8. Fases de trabajo

1. **Validar dominio y datos.** Confirmar carrera/campus inicial, formato de oferta, reglas de subasta y si se pueden reutilizar datos oficiales. Preparar un catálogo de muestra con varios grupos y sesiones.
2. **MVP local.** Catálogo importado por CSV, filtros, preferencias de horario/materias, solver con varias alternativas, vista calendario y botón «Me ganaron esta» con ambos modos de reoptimización.
3. **Confiabilidad.** Persistencia de planes, versiones de catálogo, explicaciones de inviabilidad, pruebas con casos reales y revisión administrativa de importaciones.
4. **Subasta y puntos.** Añadir escenarios de presupuesto/riesgo únicamente después de confirmar reglas y datos; distinguir simulación de predicción.
5. **Despliegue y crecimiento.** Publicar en VPS con Docker Compose, CI/CD, copias y observabilidad; evaluar AWS o separar servicios con métricas de tiempo, disponibilidad y costo.

## 9. Criterios de aceptación del MVP

- Un estudiante puede escoger carrera/periodo, materias y límites horarios con un catálogo de ejemplo.
- Cada horario ofrecido evita cruces, respeta restricciones obligatorias y muestra por qué fue recomendado.
- Al perder un grupo, el siguiente cálculo lo excluye; primero intenta otro grupo de la materia y puede recombinar las demás.
- Los grupos confirmados permanecen fijos en modo «conservar»; «desde cero» solo cambia grupos no confirmados.
- Ante un problema sin solución, la interfaz explica la causa y ofrece al menos una relajación viable cuando exista.
- Toda oferta visible indica su fecha y origen; se advierte que no garantiza cupo.

## 10. Decisiones pendientes

- ¿«IDIA» significa Ingeniería de Datos e Inteligencia Artificial? ¿Qué campus, unidad académica y plan de estudios serán el piloto?
- ¿De dónde llegará la oferta por periodo: exportación CSV, carga manual o fuente oficial con permiso?
- ¿Cómo funcionan exactamente los puntos de la subasta, y qué datos históricos pueden usarse legítimamente?
- ¿Qué datos deben persistir entre dispositivos y, por tanto, requieren cuentas?
