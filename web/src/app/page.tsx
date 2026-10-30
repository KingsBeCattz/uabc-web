"use client";

import { useMemo, useRef, useState } from "react";
import {
  type Bundle, type Course, type Day, type Plan, type Preferences, type SolveResult,
  careers, catalogMeta, coursesForCareer, toMinutes,
} from "@/lib/scheduler";

type Stage = "career" | "setup" | "results";
type Mode = "conservar" | "desde-cero";

const initialPreferences: Preferences = {
  start: "07:00", end: "22:00", blockedDay: "ninguno",
  freeStart: "13:00", freeEnd: "14:00", requireFreeBlock: false,
};
const days: Day[] = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const dayLabels: Record<Day, string> = {
  lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves",
  viernes: "Viernes", sabado: "Sábado", domingo: "Domingo",
};
const colors = ["jade", "coral", "violet", "sky", "amber"];

function prettyCareer(name: string) {
  const labels: Record<string, string> = {
    BIOINGENIERO: "Bioingeniería",
    "INGENIERO CIVIL": "Ingeniería Civil",
    "INGENIERO EN COMPUTACION": "Ingeniería en Computación",
    "INGENIERO EN MECATRONICA": "Ingeniería en Mecatrónica",
    "INGENIERO INDUSTRIAL": "Ingeniería Industrial",
  };
  return labels[name] ?? name;
}

function formatDuration(value: number) {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${hours} h${minutes ? ` ${minutes} min` : ""}`;
}

function sessionOutsideMinutes(session: { dia: Day; inicio: string; fin: string }, preferences: Preferences) {
  const start = toMinutes(session.inicio);
  const end = toMinutes(session.fin);
  const early = Math.max(0, Math.min(end, toMinutes(preferences.start)) - start);
  const late = Math.max(0, end - Math.max(start, toMinutes(preferences.end)));
  const dayOff = session.dia === preferences.blockedDay ? end - start : 0;
  const freeBlock = preferences.requireFreeBlock
    ? Math.max(0, Math.min(end, toMinutes(preferences.freeEnd)) - Math.max(start, toMinutes(preferences.freeStart))) : 0;
  return early + late + dayOff + freeBlock;
}

function Calendar({ plan, preview = false, preferences, relaxed = false }: { plan?: Plan | null; preview?: boolean; preferences?: Preferences; relaxed?: boolean }) {
  const colorByBundle = new Map(plan?.bundles.map((bundle, index) => [bundle.id, colors[index % colors.length]]) ?? []);
  const sessions = plan?.bundles.flatMap((bundle) => bundle.sessions) ?? [];
  const startHour = preview || !sessions.length ? 7 : Math.max(0, Math.floor(Math.min(...sessions.map((session) => toMinutes(session.inicio))) / 60) - 1);
  const endHour = preview || !sessions.length ? 22 : Math.min(24, Math.max(startHour + 6, Math.ceil(Math.max(...sessions.map((session) => toMinutes(session.fin))) / 60) + 1));
  const calendarSpan = (endHour - startHour) * 60;
  const position = (minute: number) => `${(minute - startHour * 60) / calendarSpan * 100}%`;
  const duration = (minute: number) => `${minute / calendarSpan * 100}%`;
  return (
    <div className={`calendar-frame ${preview ? "calendar-preview" : ""}`}>
      <div className="calendar-scroll" role="region" aria-label="Calendario semanal" tabIndex={0}>
        <div className="calendar-grid">
          <div className="calendar-corner"><span>HORA</span></div>
          {days.map((day) => <div className={`calendar-day-head ${relaxed && preferences?.blockedDay === day ? "day-off-violated" : ""}`} key={day}><span>{dayLabels[day].slice(0, 3).toUpperCase()}</span><strong>{dayLabels[day]}</strong></div>)}
          <div className="calendar-hours">
            {Array.from({ length: endHour - startHour }, (_, hour) =>
              <span key={hour} style={{ top: position((hour + startHour) * 60) }}>{String(hour + startHour).padStart(2, "0")}:00</span>)}
          </div>
          {days.map((day) => <div className={`calendar-day ${day === "sabado" || day === "domingo" ? "weekend" : ""} ${relaxed && preferences?.blockedDay === day ? "day-off-violated" : ""}`} key={day}>
            {Array.from({ length: endHour - startHour }, (_, hour) => <div className="hour-rule" key={hour} style={{ top: position((hour + startHour) * 60) }} />)}
            {relaxed && preferences && toMinutes(preferences.start) >= startHour * 60 && toMinutes(preferences.start) <= endHour * 60 && <div className="calendar-limit-line" style={{ top: position(toMinutes(preferences.start)) }}>{day === "lunes" && <span>Entrada {preferences.start}</span>}</div>}
            {relaxed && preferences && toMinutes(preferences.end) >= startHour * 60 && toMinutes(preferences.end) <= endHour * 60 && <div className="calendar-limit-line" style={{ top: position(toMinutes(preferences.end)) }}>{day === "lunes" && <span>Salida {preferences.end}</span>}</div>}
            {relaxed && preferences?.requireFreeBlock && toMinutes(preferences.freeEnd) > startHour * 60 && toMinutes(preferences.freeStart) < endHour * 60 && <div className="free-block-marker" style={{ top: position(Math.max(toMinutes(preferences.freeStart), startHour * 60)), height: duration(Math.min(toMinutes(preferences.freeEnd), endHour * 60) - Math.max(toMinutes(preferences.freeStart), startHour * 60)) }} title="Bloque libre solicitado" />}
            {plan?.bundles.flatMap((bundle) => bundle.sessions.filter((session) => session.dia === day).map((session, index) => {
              const outside = relaxed && preferences ? sessionOutsideMinutes(session, preferences) : 0;
              return <div className={`calendar-event ${colorByBundle.get(bundle.id)} ${outside ? "outside-filters" : ""}`} key={`${bundle.id}-${day}-${index}`}
                style={{ top: position(toMinutes(session.inicio)), height: duration(toMinutes(session.fin) - toMinutes(session.inicio)) }} title={`${bundle.materia} · ${session.inicio}–${session.fin} · control ${bundle.primaryControl}${outside ? ` · ${formatDuration(outside)} de clase fuera de filtros` : ""}`}>
                <strong>{bundle.materia}</strong><span>{session.inicio}–{session.fin}</span><small>{outside ? `${formatDuration(outside)} fuera de filtros` : `Control ${bundle.primaryControl}`}</small>
              </div>;
            }))}
          </div>)}
        </div>
      </div>
      {preview && <div className="calendar-empty-note"><span className="empty-note-icon">✦</span><strong>Tu semana empieza aquí</strong><p>Elige materias y ajusta tus filtros. OR-Tools colocará los grupos cuando generes el horario.</p></div>}
    </div>
  );
}

export default function Home() {
  const [stage, setStage] = useState<Stage>("career");
  const [career, setCareer] = useState("");
  const [query, setQuery] = useState("");
  const [coursePage, setCoursePage] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<Preferences>(initialPreferences);
  const [result, setResult] = useState<SolveResult | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lostControls, setLostControls] = useState<Set<string>>(new Set());
  const [confirmed, setConfirmed] = useState<Map<string, string>>(new Map());
  const [previous, setPrevious] = useState<Map<string, string>>(new Map());
  const [mode, setMode] = useState<Mode>("conservar");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const requestId = useRef(0);

  const courses = useMemo(() => career ? coursesForCareer(career) : [], [career]);
  const selectedCourses = useMemo(() => selected.map((key) => courses.find((course) => course.clave === key)).filter((course): course is Course => Boolean(course)), [selected, courses]);
  const filteredCourses = useMemo(() => courses.filter((course) => `${course.materia} ${course.clave}`.toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es"))), [courses, query]);
  const coursePageCount = Math.max(1, Math.ceil(filteredCourses.length / 5));
  const activePlan = result?.plans[activeIndex] ?? null;

  function resetPlan() {
    requestId.current++;
    setResult(null);
    setNotice("");
    setLoading(false);
  }

  function changeCareer(value: string) {
    setCareer(value);
    setSelected([]);
    setQuery("");
    setCoursePage(0);
    setLostControls(new Set());
    setConfirmed(new Map());
    setPrevious(new Map());
    resetPlan();
  }

  function toggleCourse(course: Course) {
    if (selected.includes(course.clave)) {
      setSelected((current) => current.filter((key) => key !== course.clave));
      setConfirmed((current) => { const next = new Map(current); next.delete(course.clave); return next; });
    } else if (selected.length < 5) {
      setSelected((current) => [...current, course.clave]);
    } else {
      setNotice("Este MVP permite elegir hasta cinco materias.");
      return;
    }
    resetPlan();
  }

  function changePreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setPreferences((current) => ({ ...current, [key]: value }));
    resetPlan();
  }

  async function generate(options?: { selected?: string[]; lost?: Set<string>; previous?: Map<string, string>; confirmed?: Map<string, string>; mode?: Mode }) {
    const nextSelected = options?.selected ?? selected;
    if (!nextSelected.length) { setNotice("Selecciona al menos una materia."); return; }
    if (toMinutes(preferences.start) >= toMinutes(preferences.end)) { setNotice("La hora de entrada debe ser anterior a la salida."); return; }
    if (preferences.requireFreeBlock && toMinutes(preferences.freeStart) >= toMinutes(preferences.freeEnd)) { setNotice("La hora inicial del bloque libre debe ser anterior a la final."); return; }
    const id = ++requestId.current;
    setLoading(true);
    setNotice("");
    setStage("results");
    try {
      const response = await fetch("/api/solve", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ career, selected: nextSelected, preferences,
          lostControls: [...(options?.lost ?? lostControls)],
          confirmed: Object.fromEntries(options?.confirmed ?? confirmed),
          previous: Object.fromEntries(options?.previous ?? previous), mode: options?.mode ?? mode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "No se pudo calcular el horario.");
      if (id !== requestId.current) return;
      setResult(data as SolveResult);
      setActiveIndex(0);
      if (data.capped) setNotice("La búsqueda llegó a su límite de tiempo. Algunas opciones podrían mejorar al intentar de nuevo.");
    } catch (error) {
      if (id === requestId.current) setNotice(error instanceof Error ? error.message : "No se pudo calcular el horario.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  function markLost(bundle: Bundle) {
    if (!activePlan || loading) return;
    const nextLost = new Set(lostControls).add(bundle.primaryControl);
    const nextPrevious = new Map(activePlan.bundles.map((item) => [item.clave, item.id]));
    const nextConfirmed = new Map(confirmed);
    nextConfirmed.delete(bundle.clave);
    setLostControls(nextLost);
    setPrevious(nextPrevious);
    setConfirmed(nextConfirmed);
    generate({ lost: nextLost, previous: nextPrevious, confirmed: nextConfirmed });
  }

  function toggleConfirmed(bundle: Bundle) {
    setConfirmed((current) => {
      const next = new Map(current);
      if (next.get(bundle.clave) === bundle.id) next.delete(bundle.clave);
      else next.set(bundle.clave, bundle.id);
      return next;
    });
  }

  function applySuggestion(removeKeys: string[]) {
    const nextSelected = selected.filter((key) => !removeKeys.includes(key));
    const nextConfirmed = new Map([...confirmed].filter(([key]) => nextSelected.includes(key)));
    setSelected(nextSelected);
    setConfirmed(nextConfirmed);
    generate({ selected: nextSelected, confirmed: nextConfirmed });
  }

  return <main className={`app-shell stage-${stage}`}>
    <header className="topbar">
      <button className="brand" onClick={() => setStage("career")} aria-label="Ruta, volver al inicio"><span className="brand-mark">r</span><span>ruta<span className="brand-dot">.</span></span></button>
      <div className="topbar-right"><span className="topbar-tag">PLANIFICADOR DE HORARIOS</span><span className="topbar-period">OFERTA 2024–2</span></div>
    </header>

    {stage === "career" && <section className="career-screen" aria-labelledby="career-title">
      <div className="career-orbit orbit-one" aria-hidden="true" /><div className="career-orbit orbit-two" aria-hidden="true" />
      <div className="career-content">
        <div className="career-kicker"><span>01 / 03</span><span>EMPIEZA TU PLAN</span></div>
        <div className="career-icon" aria-hidden="true">✦</div>
        <h1 id="career-title">Tu horario, <em>a tu manera.</em></h1>
        <p>Primero dinos qué estudias. Después eliges las materias y nosotros encontramos las combinaciones que sí caben en tu semana.</p>
        <label className="career-label" htmlFor="career-select">ELIGE TU CARRERA</label>
        <select id="career-select" className="career-select" value={career} onChange={(event) => changeCareer(event.target.value)}>
          <option value="">Selecciona una carrera</option>
          {careers.map((name) => <option key={name} value={name}>{prettyCareer(name)}</option>)}
        </select>
        <button className="primary-button career-next" disabled={!career} onClick={() => setStage("setup")}>Continuar <span aria-hidden="true">↗</span></button>
        <div className="career-footnote"><span className="footnote-dot" /> Datos históricos de Ingeniería UABC Mexicali · 2024-2</div>
      </div>
    </section>}

    {stage !== "career" && <div className="workspace-page">
      <div className="workspace-intro">
        <div><div className="breadcrumb"><button onClick={() => setStage("career")}>Carrera</button><span>/</span><span>{stage === "setup" ? "Armar horario" : "Tu horario"}</span></div>
          <h1>{stage === "setup" ? <>Diseña tu <em>semana ideal.</em></> : result?.relaxed ? <>Una semana <em>posible.</em></> : <>Tu semana, <em>resuelta.</em></>}</h1>
          <p>{stage === "setup" ? "Elige hasta cinco materias, define tus límites y deja que el optimizador encuentre los grupos." : "Explora alternativas, confirma grupos y recalcula si alguien se te adelantó."}</p>
        </div>
        <div className="intro-career"><span>CARRERA</span><strong>{prettyCareer(career)}</strong><button onClick={() => setStage("career")}>Cambiar</button></div>
      </div>

      {stage === "setup" && <>
        <div className="setup-layout">
          <aside className="panel course-panel" aria-labelledby="courses-title">
            <div className="panel-heading"><div><span className="eyebrow">PASO 02 · OFERTA ACADÉMICA</span><h2 id="courses-title">Materias disponibles</h2></div><span className="counter">{selected.length}/5</span></div>
            <label className="search-wrap"><span className="sr-only">Buscar materia o clave</span><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setCoursePage(0); }} placeholder="Buscar por nombre o clave" /></label>
            <div className="course-list" role="list" aria-label="Materias disponibles">
              {filteredCourses.slice(coursePage * 5, coursePage * 5 + 5).map((course) => <button role="listitem" className={`course-card ${selected.includes(course.clave) ? "is-selected" : ""}`} key={course.clave} onClick={() => toggleCourse(course)} aria-pressed={selected.includes(course.clave)}>
                <span className="course-card-top"><span className="course-key">CLAVE {course.clave}</span><span className="course-check" aria-hidden="true">{selected.includes(course.clave) ? "✓" : "+"}</span></span>
                <strong>{course.materia}</strong><small>{course.bundles.length} {course.bundles.length === 1 ? "grupo posible" : "grupos posibles"}</small>
              </button>)}
              {!filteredCourses.length && <p className="list-hint">No encontramos materias con esa búsqueda.</p>}
            </div>
            <div className="course-pagination"><button aria-label="Página anterior de materias" disabled={coursePage === 0} onClick={() => setCoursePage((current) => current - 1)}>←</button><span>{filteredCourses.length ? `${coursePage + 1} / ${coursePageCount}` : "0 / 0"}</span><button aria-label="Página siguiente de materias" disabled={coursePage >= coursePageCount - 1} onClick={() => setCoursePage((current) => current + 1)}>→</button></div>
          </aside>

          <section className="preview-panel" aria-labelledby="preview-title">
            <div className="calendar-panel-heading"><div><span className="eyebrow">VISTA DE TU SEMANA</span><h2 id="preview-title">Lienzo de horario</h2></div><span className="preview-badge"><span /> Esperando materias</span></div>
            <Calendar preview />
            <div className="selected-strip"><div><strong>Materias elegidas</strong><span>{selected.length ? "Los horarios reales aparecen al generar." : "Selecciona materias para comenzar."}</span></div><div className="selected-chips">{selectedCourses.map((course, index) => <button key={course.clave} className={`selected-chip ${colors[index % colors.length]}`} onClick={() => toggleCourse(course)} title={`Quitar ${course.materia}`}>{course.materia}<span>×</span></button>)}</div></div>
          </section>

          <aside className="panel filters-panel" aria-labelledby="filters-title">
            <div className="panel-heading"><div><span className="eyebrow">HAZLO TUYO</span><h2 id="filters-title">Filtros</h2></div><span className="filter-icon" aria-hidden="true">☷</span></div>
            <p className="filter-intro">Dinos cuándo puedes estar en la escuela. Estas condiciones se respetan en cada alternativa.</p>
            <div className="filter-section"><span className="filter-section-title">HORARIO EN CAMPUS</span>
              <label className="field"><span>Entrar después de</span><input type="time" value={preferences.start} onChange={(event) => changePreference("start", event.target.value)} /></label>
              <label className="field"><span>Salir antes de</span><input type="time" value={preferences.end} onChange={(event) => changePreference("end", event.target.value)} /></label>
            </div>
            <div className="filter-section"><span className="filter-section-title">TU SEMANA</span>
              <label className="field"><span>Día libre obligatorio</span><select value={preferences.blockedDay} onChange={(event) => changePreference("blockedDay", event.target.value as Day | "ninguno")}><option value="ninguno">Ninguno</option>{days.map((day) => <option key={day} value={day}>{dayLabels[day]}</option>)}</select></label>
              <label className="switch-label"><input type="checkbox" checked={preferences.requireFreeBlock} onChange={(event) => changePreference("requireFreeBlock", event.target.checked)} /><span className="switch-track" /><span><strong>Quiero un bloque libre</strong><small>Sin clases en esta franja, todos los días</small></span></label>
              {preferences.requireFreeBlock && <div className="free-times"><label className="field"><span>Desde</span><input type="time" value={preferences.freeStart} onChange={(event) => changePreference("freeStart", event.target.value)} /></label><label className="field"><span>Hasta</span><input type="time" value={preferences.freeEnd} onChange={(event) => changePreference("freeEnd", event.target.value)} /></label></div>}
            </div>
            <div className="filter-source"><span aria-hidden="true">ⓘ</span><p>Usamos la oferta histórica 2024-2. Los cupos y puntos de subasta no están disponibles.</p></div>
          </aside>
        </div>
        {notice && <div className="notice" role="status">{notice}</div>}
        <div className="setup-actions"><button className="text-button" onClick={() => setStage("career")}><span>←</span> Volver</button><div><span className="engine-note">✦ Motor Google OR-Tools CP-SAT</span><button className="primary-button" disabled={!selected.length || loading} onClick={() => generate()}>{loading ? "Calculando…" : "Generar horario"}<span aria-hidden="true">↗</span></button></div></div>
      </>}

      {stage === "results" && <div className="results-layout">
        <section className="result-main">
          <div className="results-toolbar"><div><span className="eyebrow">PASO 03 · RESULTADOS</span><h2>{loading ? "Buscando tus mejores combinaciones…" : result?.relaxed ? "El horario más cercano a tus filtros" : result?.plans.length ? `${result.plans.length} alternativas para ti` : "Revisemos tu selección"}</h2></div><button className="text-button" onClick={() => { requestId.current++; setLoading(false); setStage("setup"); }}>← Editar materias y filtros</button></div>
          {loading && <div className="loading-state" role="status"><div className="loading-symbol">✦</div><h3>Armando tu semana</h3><p>OR-Tools está revisando grupos, cruces y tus preferencias.</p></div>}
          {!loading && notice && <div className="notice" role="status">{notice}</div>}
          {!loading && result && !result.plans.length && <div className="no-results"><div className="no-results-icon">↗</div><h3>Todavía no caben juntas</h3><p>{result.explanation}</p>{result.suggestions?.length ? <div className="suggestions"><span>Opciones que sí generan un horario:</span>{result.suggestions.map((suggestion) => <button key={suggestion.removeKeys.join("-")} onClick={() => applySuggestion(suggestion.removeKeys)}>Quitar {suggestion.removeNames.join(" y ")} <span>→</span></button>)}</div> : <button className="secondary-button" onClick={() => setStage("setup")}>Ajustar materias o filtros</button>}</div>}
          {!loading && activePlan && <>
            {result?.relaxed && activePlan.deviation && <div className="relaxed-banner" role="status"><div className="relaxed-banner-title"><span aria-hidden="true">↗</span><div><strong>Te proponemos este horario con todas tus materias</strong><p>No hay uno que cumpla todos tus filtros. Este no tiene choques y se aparta lo mínimo encontrado; los bloques marcados en el calendario muestran dónde.</p></div></div><div className="deviation-list">
              {activePlan.deviation.startShiftMinutes > 0 && <span>Entrada más temprana: {formatDuration(activePlan.deviation.startShiftMinutes)} antes</span>}
              {activePlan.deviation.endShiftMinutes > 0 && <span>Salida más tardía: {formatDuration(activePlan.deviation.endShiftMinutes)} después</span>}
              {activePlan.deviation.dayOffMinutes > 0 && <span>{formatDuration(activePlan.deviation.dayOffMinutes)} de clase en tu día libre</span>}
              {activePlan.deviation.freeBlockMinutes > 0 && <span>{formatDuration(activePlan.deviation.freeBlockMinutes)} dentro del bloque libre</span>}
            </div></div>}
            <div className="result-tabs">{result?.plans.map((plan, index) => <button className={index === activeIndex ? "active" : ""} key={plan.id} onClick={() => setActiveIndex(index)}>Opción {index + 1}<span>{plan.daysUsed} días · {formatDuration(plan.gapMinutes)} libres</span></button>)}</div>
            <div className="result-calendar-header"><div><strong>Semana de clases</strong><span>Horario semanal · oferta 2024-2</span></div><span className="calendar-legend"><i /> {result?.relaxed ? "Borde rojo: fuera de filtros" : "Clases elegidas"}</span></div>
            <Calendar plan={activePlan} preferences={preferences} relaxed={result?.relaxed} />
          </>}
          {!loading && !result && !notice && <div className="no-results"><h3>No se pudo cargar el horario</h3><button className="secondary-button" onClick={() => setStage("setup")}>Volver a intentar</button></div>}
        </section>
        <aside className="result-sidebar">
          <div className="panel result-summary"><span className="eyebrow">TU PLAN EN NÚMEROS</span><h2>Un vistazo rápido</h2><div className="metric"><span>Materias</span><strong>{selected.length}</strong></div><div className="metric"><span>Días en campus</span><strong>{activePlan?.daysUsed ?? "—"}</strong></div><div className="metric"><span>Tiempo entre clases</span><strong>{activePlan ? formatDuration(activePlan.gapMinutes) : "—"}</strong></div><div className="metric"><span>Tiempo en campus</span><strong>{activePlan ? formatDuration(activePlan.campusMinutes) : "—"}</strong></div>{result?.relaxed && activePlan?.deviation && <div className="metric deviation-metric"><span>Minutos de clase fuera de filtros</span><strong>{formatDuration(activePlan.deviation.totalMinutes)}</strong></div>}</div>
          {activePlan && <div className="panel result-groups"><span className="eyebrow">GRUPOS DEL HORARIO</span><h2>Tu selección</h2><p>Si pierdes un grupo, lo quitamos y calculamos otra opción.</p>
            <div className="mode-control"><span>Al recalcular</span><div><button className={mode === "conservar" ? "active" : ""} onClick={() => setMode("conservar")}>Conservar</button><button className={mode === "desde-cero" ? "active" : ""} onClick={() => setMode("desde-cero")}>Desde cero</button></div></div>
            {activePlan.bundles.map((bundle, index) => <div className="group-card" key={bundle.id}><div className="group-card-title"><i className={colors[index % colors.length]} /><strong>{bundle.materia}</strong></div><span>Control {bundle.primaryControl} · PDF p. {bundle.sourcePages.join(", ")}</span><div className="group-actions"><button className={confirmed.get(bundle.clave) === bundle.id ? "confirmed" : ""} onClick={() => toggleConfirmed(bundle)}>{confirmed.get(bundle.clave) === bundle.id ? "✓ Confirmada" : "Confirmar"}</button><button disabled={loading} onClick={() => markLost(bundle)}>Me ganaron</button></div></div>)}
          </div>}
        </aside>
      </div>}
      <footer className="app-footer"><span>ruta. · Planea mejor tu semestre</span><span>Fuente: {catalogMeta.source}. Oferta histórica, sin cupos actuales ni inscripción.</span><a href="/metodologia">Cómo funciona ↗</a></footer>
    </div>}
  </main>;
}
