# Componentes HeroUI para Ruta

Revisión del [catálogo oficial de HeroUI React v3](https://heroui.com/en/docs/react/components), consultado el 31 de octubre de 2026. `@heroui/react` ofrece los componentes desde un solo paquete; no hace falta copiar ni modificar archivos de la biblioteca.

## Integrados en el MVP

| Componente | Uso |
| --- | --- |
| `Select` y `ListBox` | Carrera y día libre obligatorio, con navegación por teclado y menú accesible. |
| `Button` | Selección de materias, paginación, generación y acciones de grupos. |
| `Card` | Panel de materias y filtros, tarjetas individuales de materias, resumen, grupos y metodología. |
| `Input` y `Label` | Búsqueda de materias y límites de horas. |
| `Switch` | Activar o desactivar el bloque libre. |
| `Tabs` | Alternativas de horario. |
| `Chip` | Contador de materias y etiqueta de vista previa. |
| `Typography` | Encabezados y mensajes con la escala de HeroUI; Geist es la fuente de la interfaz. |
| `Alert` y `Spinner` | Avisos, horario fuera de filtros y estado de cálculo. |

Los componentes se importan directamente de `@heroui/react` y usan sus estilos originales de `@heroui/styles`. Las reglas locales de CSS organizan los paneles y dibujan el calendario semanal; no alteran el código de HeroUI.

## Útiles para siguientes iteraciones

| Componentes del catálogo | Posible uso |
| --- | --- |
| `Autocomplete`, `ComboBox`, `SearchField`, `InputGroup`, `Kbd` | Buscar materias por nombre, clave o docente con sugerencias y atajos. |
| `Checkbox`, `CheckboxGroup`, `TagGroup`, `ToggleButton`, `ToggleButtonGroup`, `ButtonGroup` | Selección múltiple y preferencias de grupos. |
| `TimeField`, `NumberField`, `Slider` | Límites de tiempo y ajuste de prioridades del optimizador. |
| `Disclosure`, `DisclosureGroup`, `Accordion`, `Tooltip`, `Popover` | Detalles de materias, controles, reglas y explicación del resultado. |
| `Drawer`, `Sheet`, `Dropdown`, `Modal`, `AlertDialog`, `CloseButton` | Filtros y acciones secundarias en móvil, confirmaciones antes de eliminar un grupo. |
| `Toast`, `ProgressBar`, `ProgressCircle`, `Skeleton`, `ScrollShadow` | Confirmaciones, carga y pistas visuales de contenido desplazable. |
| `Pagination`, `Table`, `Breadcrumbs`, `Link`, `Separator`, `Surface`, `Toolbar` | Catálogo completo, navegación y pantallas administrativas. |
| `Form`, `Fieldset`, `FieldError`, `ErrorMessage`, `Description`, `TextField`, `TextArea` | Formularios más extensos y validación accesible. |
| `Meter`, `Badge`, `Avatar`, `AvatarGroup` | Comparar qué tanto cumple cada horario y, en un futuro, perfiles. |

## Sin caso de uso en este MVP

`Calendar`, `RangeCalendar`, `DateField`, `DatePicker` y `DateRangePicker` eligen fechas; no representan clases en una cuadrícula semanal. `ColorArea`, `ColorField`, `ColorPicker`, `ColorSlider`, `ColorSwatch` y `ColorSwatchPicker` son para edición de color. `InputOTP` cubre códigos de un solo uso; `RadioGroup` no aporta un caso distinto a los controles actuales. Se mantienen disponibles en el paquete, sin mostrarse en la interfaz.

La prioridad es integrar un componente cuando resuelva una interacción real, sin llenar el proyecto de pantallas de demostración.
