import Link from "next/link";
import { Card, Typography } from "@heroui/react";

export default function Methodology() {
  return <main className="method-page">
    <Link href="/" data-cuelume-navigate=""><Typography type="body-sm">← Volver al planificador</Typography></Link>
    <Card className="method-card">
      <Typography type="h1">Cómo funciona</Typography>
      <Typography type="body-sm">Un script Python usa PyMuPDF para extraer texto y columnas de <code>Horarios-2024-2.pdf</code>. Guarda materias, controles, sesiones y páginas en <code>oferta-2024-2.json</code>. El catálogo ya extraído se carga en la web; no se lee el PDF durante cada cálculo.</Typography>
      <Typography type="body-sm">Dentro del mismo grupo de página combinamos las sesiones C, T, L y P de cada materia; cuando hay varias opciones de un tipo, probamos cada una.</Typography>
      <Typography type="body-sm">La web envía tus preferencias a una ruta de Next.js. Esa ruta ejecuta Google OR-Tools CP-SAT en Python. El modelo elige una opción por materia, impide choques y minimiza huecos, tiempo en campus y días ocupados.</Typography>
      <Typography type="body-sm">Si no hay horario dentro de todos tus filtros, hacemos otra búsqueda que conserva todas tus materias y evita choques. Relajamos solo los filtros de horas, día libre y bloque libre. El calendario señala las clases fuera de esos límites y muestra cuánto se apartan de lo solicitado.</Typography>
      <Typography type="body-sm">Puedes editar las materias y filtros para generar de nuevo todas las alternativas.</Typography>
      <Typography type="body-sm" className="method-note">El PDF no informa cupos actuales, puntos de subasta ni reglas formales de asociación de componentes. Esta herramienta es una demostración local, no un sistema de inscripción de UABC.</Typography>
      <Typography type="body-sm">Las ecuaciones y decisiones de modelado están en <code>MATEMATICAS_MVP.md</code> en la raíz del proyecto.</Typography>
    </Card>
  </main>;
}
