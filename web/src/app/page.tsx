"use client";

import { useMemo, useRef, useState } from "react";
import { Alert, Button, Card, Chip, Input, Label, ListBox, Select, Slider, Spinner, Switch, Tabs, Typography } from "@heroui/react";
import { Check, Plus } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  type Bundle, type Course, type Day, type Plan, type Preferences, type SolveResult,
  careers, catalogMeta, coursesForCareer, toMinutes,
} from "@/lib/scheduler";

type Stage = "career" | "setup" | "results";
type SetupStep = "courses" | "filters";
type Mode = "conservar" | "desde-cero";

const initialPreferences: Preferences = {
  start: "07:00", end: "22:00", blockedDay: "ninguno",
  freeStart: "13:00", freeEnd: "14:00", requireFreeBlock: false,
};
const days: Day[] = ["lunes", "martes", "miercoles", "jueves", "viernes"];
const dayLabels: Record<Day, string> = {
  lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves",
  viernes: "Viernes", sabado: "Sábado", domingo: "Domingo",
};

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

function formatClock(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function courseTone(key: string) {
  return [...key].reduce((value, character) => value * 31 + character.charCodeAt(0), 0) % 6;
}

const stepMotion = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 38 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -38 }),
};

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
  const sessions = plan?.bundles.flatMap((bundle) => bundle.sessions) ?? [];
  const startHour = preview || !sessions.length ? 7 : Math.min(14, Math.max(0, Math.floor(Math.min(...sessions.map((session) => toMinutes(session.inicio))) / 60) - 1));
  const endHour = preview || !sessions.length ? 22 : Math.min(24, Math.max(startHour + 10, Math.ceil(Math.max(...sessions.map((session) => toMinutes(session.fin))) / 60) + 1));
  const calendarSpan = (endHour - startHour) * 60;
  const position = (minute: number) => `${(minute - startHour * 60) / calendarSpan * 100}%`;
  const duration = (minute: number) => `${minute / calendarSpan * 100}%`;
  return (
    <div className={`calendar-frame ${preview ? "calendar-preview" : ""}`}>
      <div className="calendar-scroll" role="region" aria-label="Calendario semanal" tabIndex={0}>
        <div className="calendar-grid" style={{ minHeight: `${38 + (endHour - startHour) * 48}px` }}>
          <div className="calendar-corner"><span>HORA</span></div>
          {days.map((day) => <div className={`calendar-day-head ${relaxed && preferences?.blockedDay === day ? "day-off-violated" : ""}`} key={day}><span>{dayLabels[day].slice(0, 3).toUpperCase()}</span><strong>{dayLabels[day]}</strong></div>)}
          <div className="calendar-hours">
            {Array.from({ length: endHour - startHour }, (_, hour) =>
              <span key={hour} style={{ top: position((hour + startHour) * 60) }}>{String(hour + startHour).padStart(2, "0")}:00</span>)}
          </div>
          {days.map((day) => <div className={`calendar-day ${relaxed && preferences?.blockedDay === day ? "day-off-violated" : ""}`} key={day}>
            {Array.from({ length: endHour - startHour }, (_, hour) => <div className="hour-rule" key={hour} style={{ top: position((hour + startHour) * 60) }} />)}
            {relaxed && preferences && toMinutes(preferences.start) >= startHour * 60 && toMinutes(preferences.start) <= endHour * 60 && <div className="calendar-limit-line" style={{ top: position(toMinutes(preferences.start)) }}>{day === "lunes" && <span>Entrada {preferences.start}</span>}</div>}
            {relaxed && preferences && toMinutes(preferences.end) >= startHour * 60 && toMinutes(preferences.end) <= endHour * 60 && <div className="calendar-limit-line" style={{ top: position(toMinutes(preferences.end)) }}>{day === "lunes" && <span>Salida {preferences.end}</span>}</div>}
            {relaxed && preferences?.requireFreeBlock && toMinutes(preferences.freeEnd) > startHour * 60 && toMinutes(preferences.freeStart) < endHour * 60 && <div className="free-block-marker" style={{ top: position(Math.max(toMinutes(preferences.freeStart), startHour * 60)), height: duration(Math.min(toMinutes(preferences.freeEnd), endHour * 60) - Math.max(toMinutes(preferences.freeStart), startHour * 60)) }} title="Bloque libre solicitado" />}
            {plan?.bundles.flatMap((bundle) => bundle.sessions.filter((session) => session.dia === day).map((session, index) => {
              const outside = relaxed && preferences ? sessionOutsideMinutes(session, preferences) : 0;
              return <div className={`calendar-event ${outside ? "outside-filters" : ""}`} key={`${bundle.id}-${day}-${index}`}
                style={{ top: position(toMinutes(session.inicio)), height: duration(toMinutes(session.fin) - toMinutes(session.inicio)) }} title={`${bundle.materia} · ${session.inicio}–${session.fin} · control ${bundle.primaryControl}${outside ? ` · ${formatDuration(outside)} de clase fuera de filtros` : ""}`}>
                <strong>{bundle.materia}</strong><span>{session.inicio}–{session.fin}</span><small>{outside ? `${formatDuration(outside)} fuera de filtros` : `Control ${bundle.primaryControl}`}</small>
              </div>;
            }))}
          </div>)}
        </div>
      </div>
      {preview && <div className="calendar-empty-note">El horario aparecerá al generar.</div>}
    </div>
  );
}

export default function Home() {
  const [stage, setStage] = useState<Stage>("career");
  const [setupStep, setSetupStep] = useState<SetupStep>("courses");
  const [career, setCareer] = useState("");
  const [query, setQuery] = useState("");
  const [coursePage, setCoursePage] = useState(0);
  const [stepDirection, setStepDirection] = useState(1);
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
    setSetupStep("courses");
    setSelected([]);
    setQuery("");
    setCoursePage(0);
    setLostControls(new Set());
    setConfirmed(new Map());
    setPrevious(new Map());
    resetPlan();
  }

  function changeSetupStep(nextStep: SetupStep) {
    setNotice("");
    setStepDirection(nextStep === "filters" ? 1 : -1);
    setSetupStep(nextStep);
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

  function changeCampusHours(value: number | number[]) {
    if (!Array.isArray(value) || value.length !== 2 || value[1] - value[0] < 30) return;
    setPreferences((current) => ({ ...current, start: formatClock(value[0]), end: formatClock(value[1]) }));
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

  return <MotionConfig reducedMotion="user"><main className={`app-shell stage-${stage}`}>
    {stage === "career" && <section className="career-screen" aria-labelledby="career-title">
      <div className="career-content">
        <Typography type="h1" id="career-title">Elige tu carrera</Typography>
        <Select className="career-picker" placeholder="Selecciona una carrera" value={career || null}
          onChange={(value) => changeCareer(String(value ?? ""))}>
          <Label>Carrera</Label>
          <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
          <Select.Popover><ListBox>{careers.map((name) =>
            <ListBox.Item key={name} id={name} textValue={prettyCareer(name)}>{prettyCareer(name)}</ListBox.Item>
          )}</ListBox></Select.Popover>
        </Select>
        <Button variant="primary" className="career-next" isDisabled={!career} onPress={() => { setSetupStep("courses"); setStage("setup"); }}>Continuar <span aria-hidden="true">↗</span></Button>
      </div>
    </section>}

    {stage !== "career" && <div className="workspace-page">
      <div className="workspace-intro">
        <div><Typography type="h1">{stage === "setup" ? "Arma tu horario" : result?.relaxed ? "Horario sugerido" : "Tu horario"}</Typography></div>
        <div className="intro-career"><span>{prettyCareer(career)}</span><Button size="sm" variant="ghost" onPress={() => setStage("career")}>Cambiar</Button></div>
      </div>

      {stage === "setup" && <>
        <div className="setup-layout">
          <Card className={`course-panel ${setupStep === "filters" ? "filters-step" : ""}`} aria-labelledby="setup-panel-title">
            <AnimatePresence initial={false} mode="wait" custom={stepDirection}>
            <motion.div key={setupStep} className="step-content" custom={stepDirection} variants={stepMotion}
              initial="enter" animate="center" exit="exit"
              transition={{ duration: 0.24, ease: [0.25, 0.8, 0.25, 1] }}>
            {setupStep === "courses" ? <>
              <div className="panel-heading"><div><span className="panel-step">PASO 1 DE 2</span><Typography type="h3" id="setup-panel-title">Materias</Typography></div><Chip size="sm" variant="soft">{selected.length}/5</Chip></div>
              <Input aria-label="Buscar materia o clave" className="course-search" value={query} onChange={(event) => { setQuery(event.target.value); setCoursePage(0); }} placeholder="Buscar por nombre o clave" />
              <div className="course-list" role="list" aria-label="Materias disponibles">
                <AnimatePresence mode="popLayout">
                {filteredCourses.slice(coursePage * 5, coursePage * 5 + 5).map((course, index) => <motion.div role="listitem" key={course.clave} layout="position"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.22, delay: index * 0.035 } }}
                  exit={{ opacity: 0, x: -18, scale: 0.98, transition: { duration: 0.16 } }}>
                  <Card variant="default" className={`course-tile ${selected.includes(course.clave) ? "is-selected" : ""}`}>
                    <Button variant="ghost" className="course-choice" onPress={() => toggleCourse(course)} aria-pressed={selected.includes(course.clave)}>
                      <span className="course-card-top"><span className="course-key">CLAVE {course.clave}</span><span className="course-choice-icon" aria-hidden="true">{selected.includes(course.clave) ? <Check size={15} strokeWidth={2.6} /> : <Plus size={15} strokeWidth={2.2} />}</span></span>
                      <strong>{course.materia}</strong><small>{course.bundles.length} {course.bundles.length === 1 ? "grupo posible" : "grupos posibles"}</small>
                    </Button>
                  </Card>
                </motion.div>)}
                {!filteredCourses.length && <motion.p key="empty-search" className="list-hint" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>No encontramos materias con esa búsqueda.</motion.p>}
                </AnimatePresence>
              </div>
              <div className="course-pagination"><Button size="sm" isIconOnly variant="ghost" aria-label="Página anterior de materias" isDisabled={coursePage === 0} onPress={() => setCoursePage((current) => current - 1)}>←</Button><span>{filteredCourses.length ? `${coursePage + 1} / ${coursePageCount}` : "0 / 0"}</span><Button size="sm" isIconOnly variant="ghost" aria-label="Página siguiente de materias" isDisabled={coursePage >= coursePageCount - 1} onPress={() => setCoursePage((current) => current + 1)}>→</Button></div>
            </> : <>
              <div className="panel-heading"><div><span className="panel-step">PASO 2 DE 2</span><Typography type="h3" id="setup-panel-title">Filtros</Typography></div><Chip size="sm" variant="soft">{selected.length} {selected.length === 1 ? "materia" : "materias"}</Chip></div>
              <div className="filter-content">
                <div className="filter-section campus-hours-section">
                  <Slider className="campus-range" minValue={420} maxValue={1320} step={30}
                    value={[toMinutes(preferences.start), toMinutes(preferences.end)]} onChange={changeCampusHours}>
                    <Label>Horas en la escuela</Label>
                    <Slider.Track className="campus-range-track">
                      {({ state }) => <><Slider.Fill />{state.values.map((_, index) => <Slider.Thumb key={index} index={index} className="campus-range-thumb" />)}</>}
                    </Slider.Track>
                  </Slider>
                  <div className="range-values"><div><span>DESDE</span><strong>{preferences.start}</strong></div><div><span>HASTA</span><strong>{preferences.end}</strong></div></div>
                  <p className="filter-help">Mueve los extremos para definir cuándo puedes estar en campus.</p>
                </div>
                <div className="filter-section week-section"><span className="filter-section-title">Tu semana</span>
                  <Select className="day-picker" value={preferences.blockedDay} onChange={(value) => changePreference("blockedDay", String(value ?? "ninguno") as Day | "ninguno")}>
                    <Label>Día libre obligatorio</Label>
                    <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
                    <Select.Popover><ListBox><ListBox.Item id="ninguno" textValue="Ninguno">Ninguno</ListBox.Item>{days.map((day) => <ListBox.Item key={day} id={day} textValue={dayLabels[day]}>{dayLabels[day]}</ListBox.Item>)}</ListBox></Select.Popover>
                  </Select>
                  <div className="free-block-setting"><div><strong>Bloque libre diario</strong><span>Reserva una franja sin clases cada día.</span></div><Switch size="sm" aria-label="Bloque libre diario" isSelected={preferences.requireFreeBlock} onChange={(value) => changePreference("requireFreeBlock", value)}><Switch.Control><Switch.Thumb /></Switch.Control></Switch></div>
                  {preferences.requireFreeBlock && <div className="free-times"><div className="time-field"><Label htmlFor="free-start">Desde</Label><Input id="free-start" type="time" value={preferences.freeStart} onChange={(event) => changePreference("freeStart", event.target.value)} /></div><div className="time-field"><Label htmlFor="free-end">Hasta</Label><Input id="free-end" type="time" value={preferences.freeEnd} onChange={(event) => changePreference("freeEnd", event.target.value)} /></div></div>}
                </div>
                <div className="filter-source">Oferta histórica 2024-2. Sin cupos ni puntos de subasta.</div>
              </div>
            </>}
            {notice && <Alert status="warning" className="setup-notice"><Alert.Indicator /><Alert.Content><Alert.Description>{notice}</Alert.Description></Alert.Content></Alert>}
            <div className="panel-actions">
              {setupStep === "courses" ? <><Button variant="ghost" size="sm" onPress={() => setStage("career")}>← Carrera</Button><Button variant="primary" size="sm" isDisabled={!selected.length} onPress={() => changeSetupStep("filters")}>Siguiente →</Button></>
                : <><Button variant="ghost" size="sm" onPress={() => changeSetupStep("courses")}>← Materias</Button><Button variant="primary" size="sm" isDisabled={loading} onPress={() => generate()}>Generar →</Button></>}
            </div>
            </motion.div>
            </AnimatePresence>
          </Card>

          <section className="preview-panel" aria-labelledby="preview-title">
            <div className="calendar-panel-heading"><div className="calendar-heading-main"><Typography type="h3" id="preview-title">Semana</Typography><div className="selected-chips" aria-label="Materias elegidas"><AnimatePresence mode="popLayout">{selectedCourses.map((course) => <motion.button layout="position" key={course.clave} type="button" className="selected-chip-button" onClick={() => toggleCourse(course)} aria-label={`Quitar ${course.materia}`} initial={{ opacity: 0, scale: 0.94, y: 5 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: -5 }} transition={{ duration: 0.18 }}><Chip size="sm" variant="secondary" className={`subject-chip tone-${courseTone(course.clave)}`}>{course.materia}<span className="remove-symbol" aria-hidden="true">×</span></Chip></motion.button>)}</AnimatePresence></div></div><Chip size="sm" variant="soft">Vista previa</Chip></div>
            <Calendar preview />
          </section>
        </div>
      </>}

      {stage === "results" && <div className="results-layout">
        <section className="result-main">
          <div className="results-toolbar"><Typography type="h3">{loading ? "Buscando horario…" : result?.relaxed ? "La opción más cercana" : result?.plans.length ? `${result.plans.length} ${result.plans.length === 1 ? "alternativa" : "alternativas"}` : "Sin combinación"}</Typography><Button size="sm" variant="ghost" onPress={() => { requestId.current++; setLoading(false); setStage("setup"); }}>← Editar</Button></div>
          {loading && <Card className="loading-state" role="status"><Spinner size="lg" /><Typography type="h3">Calculando horario…</Typography></Card>}
          {!loading && notice && <Alert status="warning"><Alert.Indicator /><Alert.Content><Alert.Description>{notice}</Alert.Description></Alert.Content></Alert>}
          {!loading && result && !result.plans.length && <Card className="no-results"><Typography type="h3">Estas materias no caben juntas</Typography><Typography type="body-sm">{result.explanation}</Typography>{result.suggestions?.length ? <div className="suggestions">{result.suggestions.map((suggestion) => <Button variant="outline" key={suggestion.removeKeys.join("-")} onPress={() => applySuggestion(suggestion.removeKeys)}>Quitar {suggestion.removeNames.join(" y ")} <span>→</span></Button>)}</div> : <Button variant="outline" onPress={() => { setSetupStep("courses"); setStage("setup"); }}>Editar selección</Button>}</Card>}
          {!loading && activePlan && <>
            {result?.relaxed && activePlan.deviation && <Alert status="warning" className="relaxed-banner"><Alert.Indicator /><Alert.Content><Alert.Title>Fuera de tus filtros</Alert.Title><Alert.Description>Este horario conserva tus materias y no tiene choques.</Alert.Description><div className="deviation-list">
              {activePlan.deviation.startShiftMinutes > 0 && <span>Entrada más temprana: {formatDuration(activePlan.deviation.startShiftMinutes)} antes</span>}
              {activePlan.deviation.endShiftMinutes > 0 && <span>Salida más tardía: {formatDuration(activePlan.deviation.endShiftMinutes)} después</span>}
              {activePlan.deviation.dayOffMinutes > 0 && <span>{formatDuration(activePlan.deviation.dayOffMinutes)} de clase en tu día libre</span>}
              {activePlan.deviation.freeBlockMinutes > 0 && <span>{formatDuration(activePlan.deviation.freeBlockMinutes)} dentro del bloque libre</span>}
            </div></Alert.Content></Alert>}
            <Tabs className="plan-tabs" variant="secondary" selectedKey={String(activeIndex)} onSelectionChange={(key) => setActiveIndex(Number(key))}>
              <Tabs.ListContainer><Tabs.List aria-label="Alternativas de horario">{result?.plans.map((plan, index) => <Tabs.Tab key={plan.id} id={String(index)}>Opción {index + 1}<Tabs.Indicator /></Tabs.Tab>)}</Tabs.List></Tabs.ListContainer>
              {result?.plans.map((plan, index) => <Tabs.Panel key={plan.id} id={String(index)} className="plan-panel"><div className="result-calendar-header"><strong>Semana</strong><span className="calendar-legend">{result?.relaxed ? "Borde doble: fuera de filtros" : "Clases elegidas"}</span></div><Calendar plan={plan} preferences={preferences} relaxed={result?.relaxed} /></Tabs.Panel>)}
            </Tabs>
          </>}
          {!loading && !result && !notice && <Card className="no-results"><Typography type="h3">No se pudo cargar el horario</Typography><Button variant="outline" onPress={() => setStage("setup")}>Volver a intentar</Button></Card>}
        </section>
        <aside className="result-sidebar">
          <Card className="result-summary"><Typography type="h4">Resumen</Typography><div className="metric"><span>Materias</span><strong>{selected.length}</strong></div><div className="metric"><span>Días en campus</span><strong>{activePlan?.daysUsed ?? "—"}</strong></div><div className="metric"><span>Tiempo entre clases</span><strong>{activePlan ? formatDuration(activePlan.gapMinutes) : "—"}</strong></div><div className="metric"><span>Tiempo en campus</span><strong>{activePlan ? formatDuration(activePlan.campusMinutes) : "—"}</strong></div>{result?.relaxed && activePlan?.deviation && <div className="metric deviation-metric"><span>Clase fuera de filtros</span><strong>{formatDuration(activePlan.deviation.totalMinutes)}</strong></div>}</Card>
          {activePlan && <Card className="result-groups"><Typography type="h4">Grupos</Typography>
            <div className="mode-control"><span>Al recalcular</span><div><Button size="sm" variant={mode === "conservar" ? "secondary" : "ghost"} onPress={() => setMode("conservar")}>Conservar</Button><Button size="sm" variant={mode === "desde-cero" ? "secondary" : "ghost"} onPress={() => setMode("desde-cero")}>Desde cero</Button></div></div>
            <div className="groups-scroll">{activePlan.bundles.map((bundle) => <div className="group-card" key={bundle.id}><div className="group-card-title"><strong>{bundle.materia}</strong></div><span>Control {bundle.primaryControl} · PDF p. {bundle.sourcePages.join(", ")}</span><div className="group-actions"><Button size="sm" variant={confirmed.get(bundle.clave) === bundle.id ? "secondary" : "outline"} onPress={() => toggleConfirmed(bundle)}>{confirmed.get(bundle.clave) === bundle.id ? "✓ Confirmada" : "Confirmar"}</Button><Button size="sm" variant="outline" isDisabled={loading} onPress={() => markLost(bundle)}>Me ganaron</Button></div></div>)}</div>
          </Card>}
        </aside>
      </div>}
      <footer className="app-footer"><span>ruta. · Planea mejor tu semestre</span><span>Fuente: {catalogMeta.source}. Oferta histórica, sin cupos actuales ni inscripción.</span><a href="/metodologia">Cómo funciona ↗</a></footer>
    </div>}
  </main></MotionConfig>;
}
