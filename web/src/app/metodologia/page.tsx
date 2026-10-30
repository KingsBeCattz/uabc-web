import Link from "next/link";

export default function Methodology() {
  return <main className="method-page">
    <Link href="/">← Volver al planificador</Link>
    <div className="method-card">
      <span className="mini-label">METODOLOGÍA DEL MVP</span>
      <h1>Cómo construimos<br /><em>tu horario.</em></h1>
      <p>Un script Python usa PyMuPDF para extraer texto y columnas de <code>Horarios-2024-2.pdf</code>. Guarda materias, controles, sesiones y páginas en <code>oferta-2024-2.json</code>. El catálogo ya extraído se carga en la web; no se lee el PDF durante cada cálculo.</p>
      <p>Dentro del mismo grupo de página combinamos las sesiones C, T, L y P de cada materia; cuando hay varias opciones de un tipo, probamos cada una.</p>
      <p>La web envía tus preferencias a una ruta de Next.js. Esa ruta ejecuta Google OR-Tools CP-SAT en Python. El modelo elige una opción por materia, impide choques y minimiza huecos, tiempo en campus y días ocupados.</p>
      <p>Si no hay horario dentro de todos tus filtros, hacemos otra búsqueda que conserva todas tus materias y evita choques. Relajamos solo los filtros de horas, día libre y bloque libre. El calendario señala las clases fuera de esos límites y muestra cuánto se apartan de lo solicitado.</p>
      <p>Al pulsar «Me ganaron», excluimos el número de control principal de ese grupo y repetimos la optimización. Los grupos confirmados permanecen fijos. El modo «Conservar» prefiere cambiar menos materias; «Desde cero» permite recombinar las no confirmadas.</p>
      <div className="method-note">El PDF no informa cupos actuales, puntos de subasta ni reglas formales de asociación de componentes. Esta herramienta es una demostración local, no un sistema de inscripción de UABC.</div>
      <p>Las ecuaciones y decisiones de modelado están en <code>MATEMATICAS_MVP.md</code> en la raíz del proyecto.</p>
    </div>
  </main>;
}
