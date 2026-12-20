"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, AlertDialog, Avatar, Button, ButtonGroup, Card, Chip, Description, Drawer, Dropdown, Input, Label, ListBox, Modal, ScrollShadow, Select, Slider, Switch, Tag, TagGroup, Tabs, Toast, toast, Toolbar, Tooltip, Typography, useOverlayState } from "@heroui/react";
import { campuses, faculties } from "@/lib/faculty-catalog";
import { careerName } from "@/lib/career-names";
import { JourneyProgress } from "@/components/journey-progress";
import { ArrowLeft, ArrowRight, CalendarCheck2, Check, GraduationCap, GripVertical, Info, Lightbulb, NotebookPen, Plus, Star, X } from "lucide-react";
import { AnimatePresence, motion, MotionConfig, Reorder, useDragControls } from "motion/react";
import { play } from "cuelume";
import {
  type Bundle, type Course, type Day, type Plan, type Preferences, type SolveResult,
  bundleTeacherNames, catalogMeta, coursesForCareer, maxSelectedCourses, offeredGroupCount, teachersForCourse, toMinutes,
} from "@/lib/scheduler";
import { courseElectiveForCareer, coursePeriodUnitForCareer, courseSemesterForCareer, curriculumSourceForCareer } from "@/lib/curriculum";
import { teacherIdentity } from "@/lib/teacher-names";
import publicProfessorIndex from "@/data/misprofesores-uabc-index.json";

type Stage = "career" | "setup" | "results";
type SetupStep = "courses" | "filters";
type SetupTransition = "idle" | "exit" | "resize" | "enter";
type TeacherChoice = "allow" | "veto";
type TeacherChoices = Record<string, Record<string, TeacherChoice>>;
const journeySteps = ["Inicio", "Materias", "Filtros", "Cambios", "Guardar"] as const;
const announcementDurationMs = 10_000;
const minimumLoadingMs = 8_000;
const loadingTips = [
  "Si te ganan un grupo, puedes cambiar de grupo y recalcular.",
  "Puedes ajustar tus filtros y buscar otra combinación.",
];

const initialPreferences: Preferences = {
  start: "08:00", end: "15:00", blockedDay: "ninguno",
  freeStart: "13:00", freeEnd: "14:00", requireFreeBlock: false,
};
const days: Day[] = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const easeOut = [0.22, 1, 0.36, 1] as const;
const dayLabels: Record<Day, string> = {
  lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves",
  viernes: "Viernes", sabado: "Sábado", domingo: "Domingo",
};

function formatDuration(value: number) {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${hours} h${minutes ? ` ${minutes} min` : ""}`;
}

function formatClock(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function formatClock12(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return `${String(hour % 12 || 12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

function RollingClock({ value }: { value: string }) {
  const display = formatClock12(value);
  const [clock, meridiem] = display.split(" ");
  return <span className="rolling-clock" role="text" aria-label={display}>{Array.from(clock).map((character, index) =>
    character === ":"
      ? <span className="clock-separator" aria-hidden="true" key={index}>{character}</span>
      : <span className="clock-glyph" aria-hidden="true" key={index}><AnimatePresence initial={false}><motion.span key={character} initial={{ y: "-100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "100%", opacity: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>{character}</motion.span></AnimatePresence></span>,
  )}<span className="clock-meridiem" aria-hidden="true">{meridiem}</span></span>;
}

function AnimatedCampusDuration({ minutes }: { minutes: number }) {
  const duration = formatDuration(minutes);
  return <Typography type="body-xs" color="muted" className="campus-duration">
    <motion.span layout className="campus-duration-readout" role="text" aria-label={`${duration} en la escuela`} transition={{ layout: { duration: 0.32, ease: easeOut } }}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={duration} className="campus-duration-amount" aria-hidden="true" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.24, ease: easeOut }}>{duration}</motion.span>
      </AnimatePresence>
      <span aria-hidden="true">&nbsp;en la escuela</span>
    </motion.span>
  </Typography>;
}

function courseTone(key: string) {
  return [...key].reduce((value, character) => value * 31 + character.charCodeAt(0), 0) % 6;
}

function normalizedTeacherName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}
const publicTeacherByName = new Map(publicProfessorIndex.map((entry) => [normalizedTeacherName(entry.catalog_key), entry]));

function displayTeacherName(name: string): string {
  return name.toLocaleLowerCase("es").replace(/(^|\s)\S/g, (match) => match.toLocaleUpperCase("es"));
}

const teacherPhotos = [
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/blue.jpg",
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/green.jpg",
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/purple.jpg",
];

function teacherPreferencesForSelection(selected: string[], choices: TeacherChoices, order: Record<string, string[]>, courses: Course[]) {
  return Object.fromEntries(selected.map((key) => {
    const entries = Object.entries(choices[key] ?? {});
    const course = courses.find((item) => item.clave === key);
    return [key, {
      preferred: (order[key] ?? (course ? teachersForCourse(course).map((teacher) => teacher.name) : [])).filter((name) => choices[key]?.[name] !== "veto"),
      vetoed: entries.filter(([, choice]) => choice === "veto").map(([name]) => name),
    }];
  }));
}

function TeacherSortableRow({ teacher, index, choices, onChoice, onMove, onInfo }: {
  teacher: { name: string; groupCount: number };
  index: number;
  choices: Record<string, TeacherChoice>;
  onChoice: (name: string, choice: TeacherChoice) => void;
  onMove: (name: string, direction: -1 | 1) => void;
  onInfo: (name: string) => void;
}) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const publicProfile = publicTeacherByName.get(normalizedTeacherName(teacher.name));
  return <Reorder.Item value={teacher.name} dragListener={false} dragControls={controls} onDragStart={() => setDragging(true)} onDragEnd={() => setDragging(false)}
    className={`teacher-list-item${choices[teacher.name] === "veto" ? " is-vetoed" : ""}${dragging ? " is-dragging" : ""}`}
    style={{ zIndex: dragging ? 2 : 0 }} whileDrag={{ scale: 1.015, boxShadow: "0 12px 28px rgba(22, 61, 40, 0.14)" }}>
    <button type="button" className="teacher-drag-handle" onPointerDown={(event) => controls.start(event)} onKeyDown={(event) => { if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); onMove(teacher.name, event.key === "ArrowUp" ? -1 : 1); } }} aria-label={`Ordenar a ${displayTeacherName(teacher.name)}. Usa las flechas arriba y abajo`} title="Arrastra para cambiar prioridad"><GripVertical size={17} aria-hidden="true" /></button>
    <Avatar size="sm"><Avatar.Image src={teacherPhotos[index % teacherPhotos.length]} alt="" /><Avatar.Fallback /></Avatar>
    <div className="teacher-identity"><Label>{displayTeacherName(teacher.name)}</Label><Description>{publicProfile?.rating_count ? `${publicProfile.rating_count} valoraciones` : `${teacher.groupCount} ${teacher.groupCount === 1 ? "grupo ofertado" : "grupos ofertados"}`}</Description></div>
    <span className="teacher-stars" aria-label={publicProfile?.rating_count ? `${(publicProfile.rating_10 / 2).toFixed(1)} de 5 estrellas` : "Sin calificación"}>{Array.from({ length: 5 }, (_, star) => <Star key={star} size={14} strokeWidth={1.6} fill={publicProfile && star < Math.round(publicProfile.rating_10 / 2) ? "currentColor" : "none"} aria-hidden="true" />)}</span>
    <div className="teacher-control-row">
      <Tooltip delay={200}><Tooltip.Trigger render={(props) => <Button {...(props as React.ComponentPropsWithRef<typeof Button>)} size="sm" variant="ghost" isIconOnly className="teacher-info-button" data-cuelume-open="" aria-label={`Ver información de ${displayTeacherName(teacher.name)}`} onPress={() => onInfo(teacher.name)}><Info size={16} /></Button>} /><Tooltip.Content>Ver información</Tooltip.Content></Tooltip>
      <Toolbar aria-label={`Permitir o vetar a ${displayTeacherName(teacher.name)}`} className="teacher-toolbar"><ButtonGroup size="sm" variant="ghost">
        <Tooltip delay={200}><Tooltip.Trigger render={(props) => <Button {...(props as React.ComponentPropsWithRef<typeof Button>)} size="sm" variant="ghost" data-cuelume-toggle="" className={choices[teacher.name] !== "veto" ? "teacher-allowed" : ""} aria-label={`Permitir a ${displayTeacherName(teacher.name)}`} aria-pressed={choices[teacher.name] !== "veto"} onPress={() => onChoice(teacher.name, "allow")}><Check size={16} /></Button>} /><Tooltip.Content>Permitir profesor</Tooltip.Content></Tooltip>
        <Tooltip delay={200}><Tooltip.Trigger render={(props) => <Button {...(props as React.ComponentPropsWithRef<typeof Button>)} size="sm" variant="ghost" data-cuelume-toggle="" className={choices[teacher.name] === "veto" ? "teacher-vetoed" : ""} aria-label={`Vetar a ${displayTeacherName(teacher.name)}`} aria-pressed={choices[teacher.name] === "veto"} onPress={() => onChoice(teacher.name, "veto")}><X size={16} /></Button>} /><Tooltip.Content>Vetar profesor</Tooltip.Content></Tooltip>
      </ButtonGroup></Toolbar>
    </div>
  </Reorder.Item>;
}

function TeacherPickerModal({ course, choices, order, onChoice, onReorder, state }: {
  course: Course | null;
  choices: Record<string, TeacherChoice>;
  order: string[];
  onChoice: (name: string, choice: TeacherChoice) => void;
  onReorder: (names: string[]) => void;
  state: ReturnType<typeof useOverlayState>;
}) {
  const availableTeachers = course ? teachersForCourse(course) : [];
  const teachers = [...availableTeachers].sort((a, b) => {
    const left = order.indexOf(a.name), right = order.indexOf(b.name);
    return (left < 0 ? availableTeachers.length : left) - (right < 0 ? availableTeachers.length : right);
  });
  const [activeTeacherName, setActiveTeacherName] = useState<string | null>(null);
  function moveTeacher(from: string, direction: -1 | 1) {
    const names = teachers.map((teacher) => teacher.name);
    const source = names.indexOf(from), target = source + direction;
    if (source < 0 || target < 0 || target >= names.length) return;
    [names[source], names[target]] = [names[target], names[source]];
    onReorder(names);
  }
  useEffect(() => setActiveTeacherName(null), [course?.clave]);
  const activeTeacher = teachers.find((teacher) => teacher.name === activeTeacherName);
  const teacherGroups = activeTeacher && course ? [...new Map(course.bundles
    .filter((bundle) => bundleTeacherNames(bundle).some((name) => teacherIdentity(name) === teacherIdentity(activeTeacher.name)))
    .map((bundle) => [`${bundle.carrera}:${bundle.plan}:${bundle.grupoPagina}`, bundle.grupoPagina])).entries()] : [];
  return <Modal state={state}>
    <Modal.Backdrop><Modal.Container size="lg" scroll="inside"><Modal.Dialog className="teacher-modal-dialog">
      <Modal.CloseTrigger data-cuelume-close="" />
      <Modal.Header><Modal.Heading>Profesores de {course?.materia ?? "la materia"}</Modal.Heading><Typography type="body-xs" color="muted">Arrastra para ordenar. El primero tiene mayor prioridad al generar el horario.</Typography></Modal.Header>
      <Modal.Body className="teacher-modal-body">
        {teachers.length ? <ScrollShadow className="teacher-scroll" size={24}><div className="teacher-list-layout"><Reorder.Group axis="y" values={teachers.map((teacher) => teacher.name)} onReorder={onReorder} className="teacher-list" aria-label={`Profesores de ${course?.materia}`}>
          {teachers.map((teacher, index) => <TeacherSortableRow key={teacher.name} teacher={teacher} index={index} choices={choices} onChoice={onChoice} onMove={moveTeacher} onInfo={setActiveTeacherName} />)}
        </Reorder.Group></div></ScrollShadow> : <Typography type="body-sm" color="muted">La oferta no publica docentes para esta materia.</Typography>}
        <AnimatePresence initial={false} mode="wait">{activeTeacher && <motion.div key={activeTeacher.name} className="teacher-profile-details" aria-live="polite" initial={{ height: 0, opacity: 0, y: 8 }} animate={{ height: "auto", opacity: 1, y: 0 }} exit={{ height: 0, opacity: 0, y: -4 }} transition={{ duration: 0.3, ease: easeOut }}><div className="teacher-profile-header"><div><Typography type="body-sm" weight="semibold">{displayTeacherName(activeTeacher.name)}</Typography><Typography type="body-xs" color="muted"><GraduationCap size={14} aria-hidden="true" />{activeTeacher.groupCount} {activeTeacher.groupCount === 1 ? "Grupo ofertado" : "Grupos ofertados"}</Typography></div><Button size="sm" variant="ghost" isIconOnly data-cuelume-close="" aria-label="Cerrar información" onPress={() => setActiveTeacherName(null)}><X size={16} /></Button></div><div className="teacher-profile-chips">{teacherGroups.map(([groupKey, group]) => <Chip key={groupKey} size="sm" variant="soft">Grupo {group}</Chip>)}</div></motion.div>}</AnimatePresence>
      </Modal.Body>
      <Modal.Footer className={`teacher-modal-footer${activeTeacher ? " has-profile" : ""}`}>
        <AnimatePresence initial={false} mode="popLayout">{activeTeacher && <motion.div key="teacher-tags" className="teacher-profile-chips teacher-footer-chips" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.3, ease: easeOut }}>{(publicTeacherByName.get(normalizedTeacherName(activeTeacher.name))?.tags ?? []).slice(0, 4).map((tag) => <Chip key={tag.name} size="sm" variant="soft">{tag.name}</Chip>)}</motion.div>}</AnimatePresence>
        <motion.div layout="position" transition={{ duration: 0.35, ease: easeOut }}><Button variant="primary" data-cuelume-close="" onPress={() => state.close()}>Listo</Button></motion.div>
      </Modal.Footer>
    </Modal.Dialog></Modal.Container></Modal.Backdrop>
  </Modal>;
}

function FilterFields({ preferences, onChange, onCampusHours, idPrefix }: {
  preferences: Preferences;
  onChange: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  onCampusHours: (value: number | number[]) => void;
  idPrefix: string;
}) {
  return <div className="filter-content">
    <div className="filter-section campus-hours-section">
      <Slider className="campus-range" minValue={420} maxValue={1320} step={30}
        value={[toMinutes(preferences.start), toMinutes(preferences.end)]} onChange={onCampusHours} onChangeEnd={() => play("select", { theme: "bubble", emphasis: "subtle" })}>
        <Label>Horas en la escuela</Label>
        <Slider.Track className="campus-range-track">
          {({ state }) => <>
            <span className="campus-range-visual" aria-hidden="true" style={{ left: `${state.getThumbPercent(0) * 100}%`, width: `${(state.getThumbPercent(1) - state.getThumbPercent(0)) * 100}%` }}>
              <span className="campus-range-dot campus-range-dot-start" />
              <span className="campus-range-dot campus-range-dot-end" />
            </span>
            {state.values.map((_, index) => <Slider.Thumb key={index} index={index} className="campus-range-thumb" />)}
          </>}
        </Slider.Track>
      </Slider>
      <AnimatedCampusDuration minutes={toMinutes(preferences.end) - toMinutes(preferences.start)} />
      <div className="range-values"><div><Typography type="body-xs">DESDE</Typography><Typography type="body-sm" weight="semibold"><RollingClock value={preferences.start} /></Typography></div><div><Typography type="body-xs">HASTA</Typography><Typography type="body-sm" weight="semibold"><RollingClock value={preferences.end} /></Typography></div></div>
    </div>
    <div className="filter-section week-section"><Typography type="body-sm" weight="semibold" className="filter-section-title">Tu semana</Typography>
      <Select className="day-picker" data-cuelume-skip="" value={preferences.blockedDay} onOpenChange={(isOpen) => { if (isOpen) play("open", { theme: "bubble", emphasis: "subtle" }); }} onChange={(value) => { play("select", { theme: "bubble", emphasis: "subtle" }); onChange("blockedDay", String(value ?? "ninguno") as Day | "ninguno"); }}>
        <Label>Día libre obligatorio</Label>
        <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
        <Select.Popover data-cuelume-skip=""><ListBox><ListBox.Item id="ninguno" textValue="Ninguno">Ninguno</ListBox.Item>{days.map((day) => <ListBox.Item key={day} id={day} textValue={dayLabels[day]}>{dayLabels[day]}</ListBox.Item>)}</ListBox></Select.Popover>
      </Select>
      <div className="free-block-setting"><div><Typography type="body-sm" weight="semibold">Bloque libre diario</Typography><Typography type="body-xs" color="muted">Reserva una franja sin clases cada día.</Typography></div><Switch size="sm" data-cuelume-skip="" aria-label="Bloque libre diario" isSelected={preferences.requireFreeBlock} onChange={(value) => { play("toggle", { theme: "bubble", emphasis: "subtle" }); onChange("requireFreeBlock", value); }}><Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control></Switch.Content></Switch></div>
      {preferences.requireFreeBlock && <div className="free-times"><div className="time-field"><Label htmlFor={`${idPrefix}-free-start`}>Desde</Label><Input id={`${idPrefix}-free-start`} type="time" value={preferences.freeStart} onChange={(event) => { play("select", { theme: "bubble", emphasis: "subtle" }); onChange("freeStart", event.target.value); }} /></div><div className="time-field"><Label htmlFor={`${idPrefix}-free-end`}>Hasta</Label><Input id={`${idPrefix}-free-end`} type="time" value={preferences.freeEnd} onChange={(event) => { play("select", { theme: "bubble", emphasis: "subtle" }); onChange("freeEnd", event.target.value); }} /></div></div>}
    </div>
  </div>;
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

function Calendar({ plan, preview = false, preferences, relaxed = false, onGroupAction }: { plan?: Plan | null; preview?: boolean; preferences?: Preferences; relaxed?: boolean; onGroupAction?: (bundle: Bundle, action: "change" | "remove") => void }) {
  const [hoveredGroup, setHoveredGroup] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ key: string; offset: number; crossOffset: number } | null>(null);
  const sessions = plan?.bundles.flatMap((bundle) => bundle.sessions) ?? [];
  const startHour = preview || !sessions.length ? 7 : Math.min(14, Math.max(0, Math.floor(Math.min(...sessions.map((session) => toMinutes(session.inicio))) / 60) - 1));
  const endHour = preview || !sessions.length ? 22 : Math.min(24, Math.max(startHour + 10, Math.ceil(Math.max(...sessions.map((session) => toMinutes(session.fin))) / 60) + 1));
  const calendarSpan = (endHour - startHour) * 60;
  const position = (minute: number) => `${(minute - startHour * 60) / calendarSpan * 100}%`;
  const duration = (minute: number) => `${minute / calendarSpan * 100}%`;
  return (
    <div className={`calendar-frame ${preview ? "calendar-preview" : ""}`}>
      <div className="calendar-scroll" role="region" aria-label="Calendario semanal" tabIndex={0}>
        <div className="calendar-grid" style={{ minHeight: `${44 + (endHour - startHour) * (preview ? 48 : 64)}px` }}>
          <div className="calendar-corner"><Typography type="body-xs">HORA</Typography></div>
          {days.map((day) => <div className={`calendar-day-head ${relaxed && preferences?.blockedDay === day ? "day-off-violated" : ""}`} key={day}><Typography type="body-xs" className="calendar-day-short">{dayLabels[day].slice(0, 3).toUpperCase()}</Typography><Typography type="body-xs" weight="semibold">{dayLabels[day]}</Typography></div>)}
          <div className="calendar-hours">
            {Array.from({ length: endHour - startHour }, (_, hour) =>
              <Typography type="body-xs" key={hour} style={{ top: position((hour + startHour) * 60) }}>{formatClock12(formatClock((hour + startHour) * 60))}</Typography>)}
          </div>
          {days.map((day) => <div className={`calendar-day ${relaxed && preferences?.blockedDay === day ? "day-off-violated" : ""}`} key={day}>
            {Array.from({ length: endHour - startHour }, (_, hour) => <div className="hour-rule" key={hour} style={{ top: position((hour + startHour) * 60) }} />)}
            {(preview || relaxed) && preferences && toMinutes(preferences.start) >= startHour * 60 && toMinutes(preferences.start) <= endHour * 60 && <Tooltip delay={200}><Tooltip.Trigger className="calendar-limit-trigger" style={{ top: position(toMinutes(preferences.start)) }} aria-label={`Límite de entrada: ${formatClock12(preferences.start)}`}><span className="calendar-limit-line">{day === "lunes" && <Typography type="body-xs">Entrada {formatClock12(preferences.start)}</Typography>}</span></Tooltip.Trigger><Tooltip.Content>Hora de entrada que elegiste: {formatClock12(preferences.start)}</Tooltip.Content></Tooltip>}
            {(preview || relaxed) && preferences && toMinutes(preferences.end) >= startHour * 60 && toMinutes(preferences.end) <= endHour * 60 && <Tooltip delay={200}><Tooltip.Trigger className="calendar-limit-trigger" style={{ top: position(toMinutes(preferences.end)) }} aria-label={`Límite de salida: ${formatClock12(preferences.end)}`}><span className="calendar-limit-line">{day === "lunes" && <Typography type="body-xs">Salida {formatClock12(preferences.end)}</Typography>}</span></Tooltip.Trigger><Tooltip.Content>Hora de salida que elegiste: {formatClock12(preferences.end)}</Tooltip.Content></Tooltip>}
            {relaxed && preferences?.requireFreeBlock && toMinutes(preferences.freeEnd) > startHour * 60 && toMinutes(preferences.freeStart) < endHour * 60 && <div className="free-block-marker" style={{ top: position(Math.max(toMinutes(preferences.freeStart), startHour * 60)), height: duration(Math.min(toMinutes(preferences.freeEnd), endHour * 60) - Math.max(toMinutes(preferences.freeStart), startHour * 60)) }} title="Bloque libre solicitado" />}
            {plan?.bundles.flatMap((bundle) => bundle.sessions.filter((session) => session.dia === day).map((session, index) => {
              const outside = relaxed && preferences ? sessionOutsideMinutes(session, preferences) : 0;
              const sessionMinutes = toMinutes(session.fin) - toMinutes(session.inicio);
              const teachers = bundleTeacherNames(bundle);
              const eventKey = `${bundle.id}-${day}-${index}`;
              return <Dropdown key={eventKey}>
                <Dropdown.Trigger data-cuelume-open="" className={`calendar-event tone-${courseTone(bundle.clave)} ${sessionMinutes <= 60 ? "compact-event" : ""} ${outside ? "outside-filters" : ""} ${hoveredGroup === bundle.id ? "group-highlighted" : ""}`}
                  style={{ top: position(toMinutes(session.inicio)), height: duration(sessionMinutes) }} onHoverStart={() => setHoveredGroup(bundle.id)} onHoverEnd={() => setHoveredGroup(null)} onFocus={() => setHoveredGroup(bundle.id)} onBlur={() => setHoveredGroup(null)} onPointerDown={(event) => { const rect = event.currentTarget.getBoundingClientRect(); setMenuPosition({ key: eventKey, offset: event.clientY - rect.bottom + 8, crossOffset: event.clientX - rect.left }); }} onKeyDown={() => setMenuPosition(null)} aria-label={`${bundle.materia}, grupo ${bundle.grupoPagina}, ${teachers.join(" y ") || "profesor por confirmar"}, ${dayLabels[day]} de ${formatClock12(session.inicio)} a ${formatClock12(session.fin)}. Abrir opciones`}>
                {outside > 0 && <svg className="outside-border" aria-hidden="true"><rect className="outside-border-shield" x="2" y="2" /><rect className="outside-border-base" x="2" y="2" /><rect className="outside-border-dashes" x="2" y="2" /></svg>}
                <Typography type="body-sm" weight="semibold" className="event-name">{bundle.materia}</Typography><Typography type="body-xs" className="event-time">{formatClock12(session.inicio)}–{formatClock12(session.fin)}</Typography><Typography type="body-xs" color="muted" className="event-group">Grupo {bundle.grupoPagina} · {teachers.join(", ") || "Profesor por confirmar"}</Typography>{outside > 0 && <Typography type="body-xs" className="event-control">{formatDuration(outside)} fuera de filtros</Typography>}
                </Dropdown.Trigger>
                <Dropdown.Popover placement="bottom start" offset={menuPosition?.key === eventKey ? menuPosition.offset : 8} crossOffset={menuPosition?.key === eventKey ? menuPosition.crossOffset : 0}><Dropdown.Menu aria-label={`Opciones de ${bundle.materia}`}>
                  <Dropdown.Item id="change" data-cuelume-select="" onAction={() => onGroupAction?.(bundle, "change")}>Cambiar grupo</Dropdown.Item>
                  <Dropdown.Item id="remove" data-cuelume-close="" className="remove-course-item" onAction={() => onGroupAction?.(bundle, "remove")}>Eliminar materia</Dropdown.Item>
                </Dropdown.Menu></Dropdown.Popover>
              </Dropdown>;
            }))}
          </div>)}
        </div>
      </div>
    </div>
  );
}

export function Planner({ initialCareer = "" }: { initialCareer?: string }) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>(initialCareer ? "setup" : "career");
  const [setupStep, setSetupStep] = useState<SetupStep>("courses");
  const [setupTransition, setSetupTransition] = useState<SetupTransition>("idle");
  const nextSetupStep = useRef<SetupStep>("courses");
  const [career, setCareer] = useState(initialCareer);
  const [campus, setCampus] = useState("");
  const [faculty, setFaculty] = useState("");
  const selectedSchool = faculties.find(f => f.items.some(item => item.key && item.key === career));
  const currentCampus = selectedSchool?.campus ?? campus;
  const currentFaculty = selectedSchool?.faculty ?? faculty;
  const degrees = faculties.find(f => f.campus === currentCampus && f.faculty === currentFaculty)?.items ?? [];
  const [query, setQuery] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [courseMenuPosition, setCourseMenuPosition] = useState<{ key: string; offset: number; crossOffset: number } | null>(null);
  const [teacherChoices, setTeacherChoices] = useState<TeacherChoices>({});
  const [teacherOrder, setTeacherOrder] = useState<Record<string, string[]>>({});
  const [teacherCourseKey, setTeacherCourseKey] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<Preferences>(initialPreferences);
  const [draftPreferences, setDraftPreferences] = useState<Preferences>(initialPreferences);
  const [drawerError, setDrawerError] = useState("");
  const filterDrawer = useOverlayState();
  const backAlertDialog = useOverlayState();
  const groupAlertDialog = useOverlayState();
  const [pendingBackStep, setPendingBackStep] = useState<0 | 1 | 2 | null>(null);
  const courseModal = useOverlayState();
  const teacherModal = useOverlayState();
  const [editingBundle, setEditingBundle] = useState<Bundle | null>(null);
  const [lostControls, setLostControls] = useState<string[]>([]);
  const [result, setResult] = useState<SolveResult | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [savedPlanId, setSavedPlanId] = useState<string | null>(null);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingComplete, setLoadingComplete] = useState(false);
  const [loadingTipIndex, setLoadingTipIndex] = useState(0);
  const [headerActionsExiting, setHeaderActionsExiting] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [relaxedNoticeVisible, setRelaxedNoticeVisible] = useState(false);
  const [downloadNoticeId, setDownloadNoticeId] = useState<number | null>(null);
  const requestId = useRef(0);
  const downloadNoticeSequence = useRef(0);
  const loadingToast = useRef<string | null>(null);
  const headerActionTimer = useRef<number | null>(null);

  const courses = useMemo(() => career ? coursesForCareer(career) : [], [career]);
  const selectedCourses = useMemo(() => selected.map((key) => courses.find((course) => course.clave === key)).filter((course): course is Course => Boolean(course)), [selected, courses]);
  const teacherCourse = courses.find((course) => course.clave === teacherCourseKey) ?? null;
  const filteredCourses = useMemo(() => courses.filter((course) => {
    const semester = courseSemesterForCareer(career, course);
    const elective = courseElectiveForCareer(career, course);
    const matchesSemester = semesterFilter === "all" || (semesterFilter === "elective" ? elective : semesterFilter === "unknown" ? semester === null && !elective : semester === Number(semesterFilter) && !elective);
    return matchesSemester && `${course.materia} ${course.clave}`.toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es"));
  }), [career, courses, query, semesterFilter]);
  const semesters = useMemo(() => [...new Set(courses.filter(course => !courseElectiveForCareer(career, course)).map(course => courseSemesterForCareer(career, course))
    .filter((semester): semester is number => semester !== null))].sort((a, b) => a - b), [career, courses]);
  const hasElectives = courses.some((course) => courseElectiveForCareer(career, course));
  const hasUnconfirmedSemester = courses.some((course) => !courseElectiveForCareer(career, course) && courseSemesterForCareer(career, course) === null);
  const periodUnit = coursePeriodUnitForCareer(career);
  const groupedCourses = useMemo(() => [...semesters.map((semester) => ({ id: String(semester), title: `${semester}.º ${periodUnit}`, courses: filteredCourses.filter((course) => !courseElectiveForCareer(career, course) && courseSemesterForCareer(career, course) === semester) })),
    { id: "elective", title: "Optativas", courses: filteredCourses.filter((course) => courseElectiveForCareer(career, course)) },
    { id: "unknown", title: `${periodUnit === "cuatrimestre" ? "Cuatrimestre" : "Semestre"} por confirmar`, courses: filteredCourses.filter((course) => !courseElectiveForCareer(career, course) && courseSemesterForCareer(career, course) === null) }], [career, filteredCourses, semesters, periodUnit]);
  const courseEntranceOrder = useMemo(() => new Map(groupedCourses.flatMap((group) => group.courses).map((course, index) => [course.clave, index])), [groupedCourses]);
  const campusCoverage = useMemo(() => campuses.map((name) => {
    const units = faculties.filter((unit) => unit.campus === name);
    return { name, available: units.filter((unit) => unit.items.some((item) => item.key && coursesForCareer(item.key).length)).length, total: units.length };
  }), []);
  const facultyCoverage = useMemo(() => faculties.filter((unit) => unit.campus === currentCampus).map((unit) => ({
    name: unit.faculty,
    available: unit.items.filter((item) => item.key && coursesForCareer(item.key).length).length,
    total: unit.items.length,
  })), [currentCampus]);
  const curriculumSource = curriculumSourceForCareer(career);
  const activePlan = result?.plans[activeIndex] ?? null;
  const journeyStep = stage === "career" ? 0 : stage === "setup" ? (setupStep === "courses" ? 1 : 2) : activePlan?.id === savedPlanId ? 4 : 3;

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) return;
    const controller = new AbortController();
    fetch(`/api/plans/${encodeURIComponent(id)}?format=json`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!data?.plan) return;
        const bundles = JSON.parse(data.plan.data) as Bundle[];
        setCareer(data.plan.career);
        setSelected([...new Set(bundles.map((bundle) => bundle.clave))]);
        setEditingPlanId(id);
        setEditingPlanShared(Boolean(data.plan.shared));
        const days = new Set(bundles.flatMap((bundle) => bundle.sessions.map((session) => session.dia)));
        const restoredPlan: Plan = {
          id: `saved-${id}`,
          bundles,
          score: 0,
          gapMinutes: 0,
          campusMinutes: 0,
          daysUsed: days.size,
        };
        setResult({ plans: [restoredPlan], explored: 0, capped: false, engine: "Google OR-Tools CP-SAT" });
        setActiveIndex(0);
        setSavedPlanId(null);
        setStage("results");
      }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (setupTransition !== "resize" && setupTransition !== "enter") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeout = window.setTimeout(
      () => setSetupTransition(setupTransition === "resize" ? "enter" : "idle"),
      reducedMotion ? 0 : setupTransition === "resize" ? 550 : 460,
    );
    return () => window.clearTimeout(timeout);
  }, [setupTransition]);

  useEffect(() => {
    if (stage !== "results" || loading || !notice) return;
    setNoticeVisible(true);
    const timeout = window.setTimeout(() => setNoticeVisible(false), announcementDurationMs);
    return () => window.clearTimeout(timeout);
  }, [stage, loading, notice, result]);

  useEffect(() => {
    if (stage !== "results" || loading || !result?.relaxed || !activePlan?.deviation) return;
    setRelaxedNoticeVisible(true);
    const timeout = window.setTimeout(() => setRelaxedNoticeVisible(false), announcementDurationMs);
    return () => window.clearTimeout(timeout);
  }, [stage, loading, result?.relaxed, activePlan?.id, activePlan?.deviation]);

  useEffect(() => {
    if (stage !== "results" || loading || downloadNoticeId === null) return;
    const timeout = window.setTimeout(() => setDownloadNoticeId(null), announcementDurationMs);
    return () => window.clearTimeout(timeout);
  }, [stage, loading, downloadNoticeId]);

  useEffect(() => {
    if (!loading) return;
    const timeout = window.setTimeout(() => setLoadingTipIndex(1), minimumLoadingMs / 2);
    return () => window.clearTimeout(timeout);
  }, [loading]);

  useEffect(() => () => {
    if (headerActionTimer.current !== null) window.clearTimeout(headerActionTimer.current);
  }, []);

  function resetPlan() {
    requestId.current++;
    if (loadingToast.current) toast.close(loadingToast.current);
    loadingToast.current = null;
    setResult(null);
    setSavedPlanId(null);
    setDownloadNoticeId(null);
    setNotice("");
    setLoading(false);
  }

  function changeCareer(value: string) {
    setCareer(value);
    setSetupStep("courses");
    setSetupTransition("idle");
    setSelected([]);
    setTeacherChoices({});
    setTeacherOrder({});
    setTeacherCourseKey(null);
    setQuery("");
    setSemesterFilter("all");
    setLostControls([]);
    resetPlan();
  }

  function changeSetupStep(nextStep: SetupStep) {
    if (setupTransition !== "idle" || nextStep === setupStep) return;
    setNotice("");
    nextSetupStep.current = nextStep;
    setSetupTransition("exit");
  }

  function chooseCourse(course: Course) {
    if (selected.includes(course.clave)) {
      editCourse(course);
      return;
    }
    if (selected.length >= maxSelectedCourses) {
      setNotice(`Puedes elegir hasta ${maxSelectedCourses} materias.`);
      return;
    }
    setSelected((current) => current.includes(course.clave) ? current : [...current, course.clave]);
    setTeacherCourseKey(course.clave);
    teacherModal.open();
    resetPlan();
  }

  function editCourse(course: Course) {
    setTeacherCourseKey(course.clave);
    teacherModal.open();
  }

  function removeCourse(key: string) {
    setSelected((current) => current.filter((selectedKey) => selectedKey !== key));
    setTeacherChoices((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setTeacherOrder((current) => { const next = { ...current }; delete next[key]; return next; });
    resetPlan();
  }

  function setTeacherChoice(name: string, choice: TeacherChoice) {
    if (!teacherCourseKey) return;
    setTeacherChoices((current) => {
      const nextForCourse = { ...current[teacherCourseKey] };
      if (choice === "allow") delete nextForCourse[name];
      else nextForCourse[name] = "veto";
      return { ...current, [teacherCourseKey]: nextForCourse };
    });
    resetPlan();
  }

  function reorderTeachers(names: string[]) {
    if (!teacherCourseKey) return;
    setTeacherOrder((current) => ({ ...current, [teacherCourseKey]: names }));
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

  function changeDraftPreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setDraftPreferences((current) => ({ ...current, [key]: value }));
    setDrawerError("");
  }

  function changeDraftCampusHours(value: number | number[]) {
    if (!Array.isArray(value) || value.length !== 2 || value[1] - value[0] < 30) return;
    setDraftPreferences((current) => ({ ...current, start: formatClock(value[0]), end: formatClock(value[1]) }));
    setDrawerError("");
  }

  function recalculateFromDrawer() {
    if (draftPreferences.requireFreeBlock && toMinutes(draftPreferences.freeStart) >= toMinutes(draftPreferences.freeEnd)) {
      setDrawerError("La hora inicial del bloque libre debe ser anterior a la final.");
      return;
    }
    setPreferences(draftPreferences);
    filterDrawer.close();
    generate({ preferences: draftPreferences });
  }

  async function generate(options?: { selected?: string[]; preferences?: Preferences; lostControls?: string[] }) {
    const nextSelected = options?.selected ?? selected;
    const nextPreferences = options?.preferences ?? preferences;
    if (!nextSelected.length) { setNotice("Selecciona al menos una materia."); return; }
    if (toMinutes(nextPreferences.start) >= toMinutes(nextPreferences.end)) { setNotice("La hora de entrada debe ser anterior a la salida."); return; }
    if (nextPreferences.requireFreeBlock && toMinutes(nextPreferences.freeStart) >= toMinutes(nextPreferences.freeEnd)) { setNotice("La hora inicial del bloque libre debe ser anterior a la final."); return; }
    const id = ++requestId.current;
    setLoadingComplete(false);
    setLoadingTipIndex(0);
    setLoading(true);
    setDownloadNoticeId(null);
    setNotice("");
    setStage("results");
    if (loadingToast.current) toast.close(loadingToast.current);
    const toastId = toast("Creando tu horario", { description: "Buscando grupos compatibles para tus materias.", isLoading: true, timeout: 0 });
    loadingToast.current = toastId;
    try {
      const responsePromise = fetch("/api/solve", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ career, selected: nextSelected, preferences: nextPreferences,
          lostControls: options?.lostControls ?? lostControls, confirmed: {}, previous: {}, mode: "desde-cero",
          teacherPreferences: teacherPreferencesForSelection(nextSelected, teacherChoices, teacherOrder, courses) }),
      });
      const [response] = await Promise.all([responsePromise, new Promise<void>((resolve) => setTimeout(resolve, minimumLoadingMs))]);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "No se pudo calcular el horario.");
      if (id !== requestId.current) return;
      setResult(data as SolveResult);
      setSavedPlanId(null);
      setActiveIndex(0);
      setLoadingComplete(true);
      play(data.plans?.length ? "success" : "warning", { theme: "bubble" });
      toast.update(toastId, data.plans?.length ? "Horario calculado" : "No encontramos una combinación", { variant: data.plans?.length ? "success" : "warning", isLoading: false, timeout: 0 });
      if (data.capped) setNotice("La búsqueda llegó a su límite de tiempo. Algunas opciones podrían mejorar al intentar de nuevo.");
      await new Promise<void>((resolve) => setTimeout(resolve, 1_200));
      if (id !== requestId.current) return;
      toast.close(toastId);
      await new Promise<void>((resolve) => setTimeout(resolve, 250));
    } catch (error) {
      if (id === requestId.current) {
        setNotice(error instanceof Error ? error.message : "No se pudo calcular el horario.");
        play("error", { theme: "bubble" });
        toast.update(toastId, "No pudimos crear el horario", { variant: "danger", isLoading: false, timeout: 5000 });
      }
    } finally {
      if (id !== requestId.current) toast.close(toastId);
      if (loadingToast.current === toastId) loadingToast.current = null;
      if (id === requestId.current) setLoading(false);
    }
  }

  function applySuggestion(removeKeys: string[]) {
    const nextSelected = selected.filter((key) => !removeKeys.includes(key));
    setSelected(nextSelected);
    setTeacherChoices((current) => Object.fromEntries(Object.entries(current).filter(([key]) => nextSelected.includes(key))));
    generate({ selected: nextSelected });
  }

  function openGroupAction(bundle: Bundle, action: "change" | "remove") {
    setEditingBundle(bundle);
    if (action === "change") groupAlertDialog.open();
    else courseModal.open();
  }

  function confirmGroupChange() {
    if (!editingBundle) return;
    const nextLostControls = [...new Set([...lostControls, ...editingBundle.controls])];
    groupAlertDialog.close();
    setEditingBundle(null);
    setLostControls(nextLostControls);
    generate({ lostControls: nextLostControls });
  }

  function removeSelectedCourse(recalculate: boolean) {
    if (!editingBundle || !selected.includes(editingBundle.clave)) return;
    const key = editingBundle.clave;
    const nextSelected = selected.filter((selectedKey) => selectedKey !== key);
    courseModal.close();
    setEditingBundle(null);
    setSelected(nextSelected);
    setTeacherChoices((current) => Object.fromEntries(Object.entries(current).filter(([courseKey]) => courseKey !== key)));
    setSavedPlanId(null);
    if (!nextSelected.length) {
      resetPlan();
      setSetupStep("courses");
      setStage("setup");
      return;
    }
    if (recalculate) generate({ selected: nextSelected });
    else {
      setActiveIndex(0);
      setResult((current) => {
        if (!current) return null;
        const unique = new Set<string>();
        const plans = current.plans.flatMap((plan) => {
          const bundles = plan.bundles.filter((bundle) => bundle.clave !== key);
          const signature = bundles.map((bundle) => bundle.id).sort().join("|");
          if (unique.has(signature)) return [];
          unique.add(signature);
          const stillOutside = bundles.some((bundle) => bundle.sessions.some((session) => sessionOutsideMinutes(session, preferences) > 0));
          return [{ ...plan, bundles, deviation: stillOutside ? plan.deviation : undefined }];
        });
        return { ...current, plans, relaxed: plans.some((plan) => Boolean(plan.deviation)) };
      });
    }
  }

  const [saveChoices, setSaveChoices] = useState<number[] | null>(null);
  const [shareToFeed, setShareToFeed] = useState(false);
  const [editingPlanShared, setEditingPlanShared] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingLock = useRef(false);
  function openSaveDialog(index: number) {
    setShareToFeed(editingPlanShared);
    setSaveChoices([index]);
  }
  async function saveChoicesToAccount() {
    if (!result || !saveChoices?.length || savingLock.current) return;
    savingLock.current = true;
    setSaving(true);
    for (const index of saveChoices) {
      if (!await savePlan(result.plans[index], index + 1, shareToFeed)) {
        savingLock.current = false;
        setSaving(false);
        return;
      }
      setSaveChoices(previous => previous?.filter(value => value !== index) ?? []);
    }
    router.push("/dashboard?section=horarios");
  }

  async function savePlan(plan: Plan, option: number, share: boolean) {
    try {
      const response = await fetch(editingPlanId ? `/api/plans/${encodeURIComponent(editingPlanId)}` : "/api/plans", { method: editingPlanId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ career, bundleIds: plan.bundles.map((bundle) => bundle.id), option, shareToFeed: share }) });
      if (!response.ok) {
        if (response.status === 401) { window.location.assign("/login?next=/dashboard/horarios"); return; }
        throw new Error("No se pudo guardar el horario.");
      }
    } catch {
      toast("No se pudo guardar el horario", { variant: "danger", timeout: 5000 });
      play("error", { theme: "bubble" });
      return;
    }
    setSavedPlanId(plan.id);
    setDownloadNoticeId(++downloadNoticeSequence.current);
    return true;
  }

  function openFilterDrawer() {
    setDraftPreferences({ ...preferences });
    setDrawerError("");
    filterDrawer.open();
  }

  function requestBackNavigation(step: 0 | 1 | 2) {
    setPendingBackStep(step);
    backAlertDialog.open();
  }

  function confirmBackNavigation() {
    if (pendingBackStep === null) return;
    const step = pendingBackStep;
    backAlertDialog.close();
    setPendingBackStep(null);
    resetPlan();
    setSetupTransition("idle");
    setPreferences(initialPreferences);
    setDraftPreferences(initialPreferences);
    setLostControls([]);
    if (step < 2) {
      setSelected([]);
      setTeacherChoices({});
      setTeacherCourseKey(null);
      setQuery("");
      setSemesterFilter("all");
    }
    if (step === 0) setCareer("");
    else setSetupStep(step === 1 ? "courses" : "filters");
    setStage(step === 0 ? "career" : "setup");
  }

  function runHeaderAction(action: () => void) {
    if (headerActionTimer.current !== null) return;
    setHeaderActionsExiting(true);
    headerActionTimer.current = window.setTimeout(() => {
      headerActionTimer.current = null;
      action();
      setHeaderActionsExiting(false);
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180);
  }

  function navigateJourney(index: number) {
    if (stage === "results" && index < 3) {
      requestBackNavigation(index as 0 | 1 | 2);
      return;
    }
    if (index === 0) {
      setSetupTransition("idle");
      setStage("career");
    } else if (index === 1) {
      if (stage === "career") {
        setSetupStep("courses");
        setStage("setup");
      } else changeSetupStep("courses");
    } else if (index === 2) {
      changeSetupStep("filters");
    } else if (index === 3 && stage === "results") {
      setSavedPlanId(null);
    } else if (index === 4 && stage === "results" && activePlan) {
      openSaveDialog(activeIndex);
    }
  }

  const availableJourneySteps = [
    stage !== "career",
    Boolean(career) && (stage !== "setup" || setupTransition === "idle"),
    stage !== "career" && selected.length > 0 && setupTransition === "idle" && !loading,
    stage === "results" && Boolean(result) && !loading,
    stage === "results" && Boolean(activePlan) && !loading,
  ];

  return <MotionConfig reducedMotion="user"><main className={`app-shell stage-${stage} ${stage === "setup" && setupStep === "courses" ? "catalog-stage-active" : ""}`}>
    <Modal isOpen={saveChoices !== null} onOpenChange={open => { if (!open && !saving) setSaveChoices(null); }}>
      <Modal.Backdrop><Modal.Container><Modal.Dialog className="save-schedule-dialog">
        <Modal.Header><div className="save-schedule-heading">
          <span className="save-schedule-icon"><CalendarCheck2 size={22} aria-hidden="true" /></span>
          <div><Modal.Heading>Guarda tus horarios</Modal.Heading>
            <p>Elige las opciones que quieres conservar en tu cuenta.</p></div>
        </div></Modal.Header>
        <Modal.Body><div className="save-schedule-options">{result?.plans.map((plan,index) => (!editingPlanId || index === activeIndex) && <label key={plan.id} className="save-schedule-option">
          <input type="checkbox" disabled={saving} checked={saveChoices?.includes(index) ?? false}
            onChange={event => { const checked = event.currentTarget.checked; setSaveChoices(current => checked ? [...(current ?? []), index] : (current ?? []).filter(x => x !== index)); }} />
          <span className="save-schedule-option-content">
            <strong>Opción {index + 1}</strong>
            <span>{plan.bundles.length} {plan.bundles.length === 1 ? "materia" : "materias"} · {plan.daysUsed} {plan.daysUsed === 1 ? "día" : "días"} de clases</span>
            <span className="save-schedule-subjects">{plan.bundles.slice(0, 3).map(bundle => bundle.materia).join(" · ")}{plan.bundles.length > 3 ? ` · +${plan.bundles.length - 3}` : ""}</span>
          </span>
          <span className="save-schedule-check"><Check size={15} aria-hidden="true" /></span>
        </label>)}</div>
          <div className="save-schedule-sharing"><div><strong>Compartir en el feed</strong><span>Otros estudiantes podrán ver los horarios que guardes.</span></div>
            <Switch size="sm" aria-label="Compartir en el feed" isSelected={shareToFeed} isDisabled={saving} onChange={setShareToFeed}><Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control></Switch.Content></Switch>
          </div>
        </Modal.Body>
        <Modal.Footer className="save-schedule-footer"><span>{saveChoices?.length ?? 0} {(saveChoices?.length ?? 0) === 1 ? "opción seleccionada" : "opciones seleccionadas"}</span>
          <div><Button variant="outline" isDisabled={saving} onPress={() => setSaveChoices(null)}>Cancelar</Button>
          <Button variant="primary" isDisabled={saving || !saveChoices?.length} onPress={() => void saveChoicesToAccount()}>{saving ? "Guardando…" : "Guardar en mi cuenta"} <ArrowRight size={16} aria-hidden="true" /></Button></div></Modal.Footer>
      </Modal.Dialog></Modal.Container></Modal.Backdrop>
    </Modal>
    <Link href="/dashboard" className="planner-dashboard-link" data-cuelume-navigate=""><ArrowLeft size={15} aria-hidden="true" /> Mi espacio</Link>
    <Toast.Provider className="app-toast-region" />
    <JourneyProgress steps={journeySteps} step={journeyStep} available={availableJourneySteps} onNavigate={navigateJourney} />
    <AlertDialog isOpen={backAlertDialog.isOpen} onOpenChange={backAlertDialog.setOpen}>
      <AlertDialog.Backdrop><AlertDialog.Container size="sm"><AlertDialog.Dialog>
        <AlertDialog.Header><AlertDialog.Icon status="warning" /><AlertDialog.Heading>{pendingBackStep === 1 ? "¿Volver a elegir materias?" : "¿Volver al formulario?"}</AlertDialog.Heading></AlertDialog.Header>
        <AlertDialog.Body><Typography type="body-sm" color="muted">{pendingBackStep === 1 ? "Se borrarán las materias elegidas, los filtros y las opciones calculadas. Empezarás de nuevo desde la elección de materias." : "Se perderán las opciones calculadas y tendrás que volver a rellenar el formulario."}</Typography></AlertDialog.Body>
        <AlertDialog.Footer><Button variant="outline" data-cuelume-close="" onPress={() => { backAlertDialog.close(); setPendingBackStep(null); }}>Cancelar</Button><Button variant="primary" data-cuelume-close="" onPress={confirmBackNavigation}>Sí, volver</Button></AlertDialog.Footer>
      </AlertDialog.Dialog></AlertDialog.Container></AlertDialog.Backdrop>
    </AlertDialog>
    <AlertDialog isOpen={groupAlertDialog.isOpen} onOpenChange={groupAlertDialog.setOpen}>
      <AlertDialog.Backdrop><AlertDialog.Container size="sm"><AlertDialog.Dialog>
        <AlertDialog.Header><AlertDialog.Icon status="warning" /><AlertDialog.Heading>¿Cambiar de grupo?</AlertDialog.Heading></AlertDialog.Header>
        <AlertDialog.Body><Typography type="body-sm" color="muted">El grupo {editingBundle?.grupoPagina} de {editingBundle?.materia} quedará descartado y recalcularemos tus horarios. No podrás deshacer este cambio en esta búsqueda.</Typography></AlertDialog.Body>
        <AlertDialog.Footer><Button variant="outline" data-cuelume-close="" onPress={() => groupAlertDialog.close()}>Cancelar</Button><Button variant="primary" data-cuelume-tap="" onPress={confirmGroupChange}>Cambiar grupo y recalcular</Button></AlertDialog.Footer>
      </AlertDialog.Dialog></AlertDialog.Container></AlertDialog.Backdrop>
    </AlertDialog>
    <AnimatePresence mode="wait">
    {stage === "career" && <motion.section key="career" className="career-screen" aria-labelledby="career-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: easeOut }}>
      <div className="career-content">
        <Typography type="h1" id="career-title">Elige tu carrera</Typography>
        <div className="grid gap-4">
          <Select className="career-picker" placeholder="Selecciona tu campus" value={currentCampus || null}
            onChange={value => { setCampus(String(value ?? "")); setFaculty(""); changeCareer(""); }}>
            <Label>Campus</Label>
            <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
            <Select.Popover><ListBox>
              {campusCoverage.map(({ name, available, total }) => <ListBox.Item key={name} id={name} textValue={name} className="career-coverage-option"><span>{name}</span><span className={`career-coverage-count coverage-${available === 0 ? "none" : available === total ? "all" : "partial"}`}>{available}/{total}</span></ListBox.Item>)}
            </ListBox></Select.Popover>
          </Select>
          <Select className="career-picker" placeholder="Selecciona tu unidad académica" value={currentFaculty || null}
            isDisabled={!currentCampus} onChange={value => { setCampus(currentCampus); setFaculty(String(value ?? "")); changeCareer(""); }}>
            <Label>Unidad académica</Label>
            <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
            <Select.Popover><ListBox>
              {facultyCoverage.map(({ name, available, total }) => <ListBox.Item key={name} id={name} textValue={name} className="career-coverage-option"><span>{name}</span><span className={`career-coverage-count coverage-${available === 0 ? "none" : available === total ? "all" : "partial"}`}>{available}/{total}</span></ListBox.Item>)}
            </ListBox></Select.Popover>
          </Select>
          <Select className="career-picker" placeholder="Selecciona una carrera" value={career || null}
            isDisabled={!currentFaculty}
            onOpenChange={isOpen => { if (isOpen) play("open", { theme: "bubble" }); }}
            onChange={value => { play("select", { theme: "bubble", emphasis: "subtle" }); changeCareer(String(value ?? "")); }}>
            <Label>Carrera · {catalogMeta.period}</Label>
            <Select.Trigger data-cuelume-skip=""><Select.Value /><Select.Indicator /></Select.Trigger>
            <Select.Popover data-cuelume-skip=""><ListBox>
              {degrees.map(({ key, name }) => (
                <ListBox.Item key={key || name} id={key || name} textValue={name} isDisabled={!key}>
                  <span className="flex-1">{name}</span>
                  {!key && <span className="text-xs shrink-0">No disponible</span>}
                </ListBox.Item>
              ))}
            </ListBox></Select.Popover>
          </Select>
        </div>
        <Button variant="primary" className="career-next" data-cuelume-tap="" isDisabled={!career} onPress={() => { setSetupStep("courses"); setStage("setup"); }}>Continuar <span aria-hidden="true">↗</span></Button>
      </div>
    </motion.section>}

    {stage !== "career" && loading && <motion.section key="loading" className="schedule-loading" aria-busy="true" aria-label="Creando horario" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: easeOut }}>
      <AnimatePresence initial={false} mode="wait">{!loadingComplete && <motion.div key={loadingTipIndex} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.24, ease: easeOut }}><Typography type="body-sm" color="muted">{loadingTips[loadingTipIndex]}</Typography></motion.div>}</AnimatePresence>
    </motion.section>}

    {stage !== "career" && !loading && <motion.div key="workspace" className="workspace-stage" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: easeOut }}><div className="workspace-page">
      <div className="workspace-intro">
        <div><Typography type="h1">{stage === "setup" ? "Arma tu horario" : result?.relaxed ? "Horario sugerido" : "Tu horario"}</Typography></div>
        <div className="journey-progress-slot" aria-hidden="true" />
        {stage === "setup" && setupStep === "courses" && setupTransition === "idle" && <div className={`workspace-actions${headerActionsExiting ? " is-exiting" : ""}`}>
          <Button variant="outline" size="sm" className="workspace-back-button" data-cuelume-close="" onPress={() => navigateJourney(0)}><ArrowLeft size={16} aria-hidden="true" /> Volver</Button>
          <Button variant="primary" size="sm" data-cuelume-tap="" isDisabled={!selected.length} onPress={() => runHeaderAction(() => changeSetupStep("filters"))}>Continuar a filtros <ArrowRight size={16} aria-hidden="true" /></Button>
        </div>}
        {stage === "results" && activePlan && <div className={`workspace-actions${headerActionsExiting ? " is-exiting" : ""}`}>
          <Button variant="outline" size="sm" className="workspace-back-button" data-cuelume-close="" onPress={() => requestBackNavigation(1)}><ArrowLeft size={16} aria-hidden="true" /> Volver</Button>
          <Button variant="primary" size="sm" data-cuelume-tap="" onPress={() => runHeaderAction(() => openSaveDialog(activeIndex))}>Guardar horario <ArrowRight size={16} aria-hidden="true" /></Button>
        </div>}
      </div>

      <Drawer state={filterDrawer}>
        <Drawer.Backdrop>
          <Drawer.Content placement="right">
            <Drawer.Dialog className="filter-drawer-dialog">
              <Drawer.CloseTrigger data-cuelume-close="" />
              <Drawer.Header><Drawer.Heading>Filtros del horario</Drawer.Heading><Typography type="body-sm" color="muted">Ajusta tus preferencias y vuelve a generar.</Typography></Drawer.Header>
              <Drawer.Body className="filter-drawer-body">
                <FilterFields preferences={draftPreferences} onChange={changeDraftPreference} onCampusHours={changeDraftCampusHours} idPrefix="drawer" />
                {drawerError && <Alert status="warning"><Alert.Indicator /><Alert.Content><Alert.Description>{drawerError}</Alert.Description></Alert.Content></Alert>}
              </Drawer.Body>
              <Drawer.Footer><Button variant="outline" data-cuelume-close="" onPress={() => filterDrawer.close()}>Cancelar</Button><Button variant="primary" data-cuelume-tap="" isDisabled={loading} onPress={recalculateFromDrawer}>Recalcular horario</Button></Drawer.Footer>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>

      {stage === "setup" && <div className={`setup-morph-layout ${setupStep === "filters" ? "is-filters" : ""}`}>
        <motion.div layout className="setup-bento-motion" style={{ borderRadius: 18 }} transition={{ layout: { duration: 0.52, ease: easeOut } }}>
          <Card className={`setup-bento ${setupStep === "filters" ? "filters-step" : ""}`}>
            <AnimatePresence initial={false} mode="wait" onExitComplete={() => {
              if (setupTransition !== "exit") return;
              setSetupStep(nextSetupStep.current);
              setSetupTransition("resize");
            }}>
      {(setupTransition === "idle" || setupTransition === "enter") && (setupStep === "courses" ? <motion.div key="courses" className="catalog-view" aria-labelledby="catalog-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: setupTransition === "enter" ? 0.44 : 0.32, ease: easeOut }}>
        <div className="catalog-top">
          <Typography type="h3" id="catalog-title">Materias de {careerName(career)}</Typography>
          <Chip size="sm" variant="soft">{selected.length}/{maxSelectedCourses} elegidas</Chip>
        </div>
        <div className="catalog-toolbar">
          <Input aria-label="Buscar materia o clave" className="catalog-search" data-cuelume-type="" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre o clave" />
          {semesters.length > 0 && <TagGroup aria-label={`Filtrar materias por ${periodUnit}`} className="catalog-semester-filter" data-cuelume-skip="" selectionMode="single" selectedKeys={new Set([semesterFilter])} onSelectionChange={(keys) => { play("select", { theme: "bubble", emphasis: "subtle" }); setSemesterFilter(keys === "all" ? "all" : String([...keys][0] ?? "all")); }}>
            <TagGroup.List>
              <Tag id="all">Todos</Tag>
              {semesters.map(semester => <Tag id={String(semester)} key={semester}>{semester}.º</Tag>)}
              {hasElectives && <Tag id="elective">Optativas</Tag>}
              {hasUnconfirmedSemester && <Tag id="unknown">Sin semestre</Tag>}
            </TagGroup.List>
          </TagGroup>}
          {curriculumSource && <a href={curriculumSource.url} target="_blank" rel="noreferrer" data-cuelume-navigate=""><Typography type="body-xs" color="muted">Ver plan oficial ↗</Typography></a>}
        </div>
        <AnimatePresence initial={false}>
          {selectedCourses.length > 0 && <motion.div key="catalog-selection" className="catalog-selection-shell" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: easeOut }}><div className="catalog-selection" aria-label="Materias elegidas"><Typography type="body-xs" color="muted" className="catalog-selection-label">Elegidas</Typography><AnimatePresence initial={false} mode="popLayout">{selectedCourses.map((course) => <motion.button layout="position" key={course.clave} type="button" className="selected-chip-button" data-cuelume-close="" onClick={() => removeCourse(course.clave)} aria-label={`Quitar ${course.materia}`} initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.96 }} transition={{ duration: 0.26, ease: easeOut }}><Chip size="sm" variant="secondary" className={`subject-chip tone-${courseTone(course.clave)}`}>{course.materia}<span className="remove-symbol" aria-hidden="true">×</span></Chip></motion.button>)}</AnimatePresence></div></motion.div>}
        </AnimatePresence>
        <ScrollShadow className="catalog-scroll" size={24} role="region" aria-label={`Materias agrupadas por ${periodUnit}`} tabIndex={0}>
          {groupedCourses.filter((group) => group.courses.length).map((group) => <section className="catalog-stage" key={group.id} aria-label={group.title}>
            <div className="catalog-stage-heading"><Typography type="h4">{group.title}</Typography><Typography type="body-xs" color="muted">{group.courses.length} {group.courses.length === 1 ? "materia" : "materias"}</Typography></div>
            <div className="catalog-grid"><AnimatePresence mode="popLayout">{group.courses.map((course) => {
              const isSelected = selected.includes(course.clave);
              const content = <>
                <span className="course-card-top"><Typography type="body-xs" color="muted" weight="semibold" className="course-key">CLAVE {course.clave}</Typography><span className="course-choice-icon" aria-hidden="true">{isSelected ? <Check size={15} strokeWidth={2.6} /> : <Plus size={15} strokeWidth={2.2} />}</span></span>
                <Typography type="body-sm" weight="semibold" className="course-name">{course.materia}</Typography><span className="course-card-meta"><Typography type="body-xs" color="muted" className="course-groups">{offeredGroupCount(course)} {offeredGroupCount(course) === 1 ? "Grupo ofertado" : "Grupos ofertados"}</Typography>{courseElectiveForCareer(career, course) && <span className="course-elective-label">Optativa</span>}</span>
              </>;
              return <motion.div key={course.clave} className="course-tile-entry" layout="position" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.18, delay: 0 } }} transition={{ duration: 0.3, delay: (courseEntranceOrder.get(course.clave) ?? 0) * 0.03, ease: easeOut }}><Card variant="default" className={`course-tile ${isSelected ? "is-selected" : ""}`}>
                {isSelected ? <Dropdown>
                  <Dropdown.Trigger className="course-choice" data-cuelume-open="" aria-label={`Opciones de ${course.materia}`} aria-pressed onPointerDown={(event) => { const rect = event.currentTarget.getBoundingClientRect(); setCourseMenuPosition({ key: course.clave, offset: event.clientY - rect.bottom + 8, crossOffset: event.clientX - rect.left }); }} onKeyDown={() => setCourseMenuPosition(null)}>{content}</Dropdown.Trigger>
                  <Dropdown.Popover placement="bottom start" offset={courseMenuPosition?.key === course.clave ? courseMenuPosition.offset : 8} crossOffset={courseMenuPosition?.key === course.clave ? courseMenuPosition.crossOffset : 0}><Dropdown.Menu aria-label={`Opciones de ${course.materia}`}>
                    <Dropdown.Item id="edit" data-cuelume-open="" onAction={() => editCourse(course)}>Editar</Dropdown.Item>
                    <Dropdown.Item id="remove" data-cuelume-close="" className="remove-course-item" onAction={() => removeCourse(course.clave)}>Eliminar</Dropdown.Item>
                  </Dropdown.Menu></Dropdown.Popover>
                </Dropdown> : <Button variant="ghost" className="course-choice" data-cuelume-open="" onPress={() => chooseCourse(course)} aria-label={`Agregar ${course.materia}`}>{content}</Button>}
              </Card></motion.div>;
            })}</AnimatePresence></div>
          </section>)}
          {!filteredCourses.length && <Typography type="body-sm" color="muted" className="catalog-empty">{query ? "No hay materias que coincidan con esta búsqueda." : `No hay materias registradas para este ${periodUnit}.`}</Typography>}
        </ScrollShadow>
        {notice && <Alert status="warning" className="catalog-notice"><Alert.Indicator /><Alert.Content><Alert.Description>{notice}</Alert.Description></Alert.Content></Alert>}
      </motion.div> : <motion.div key="filters" className="step-content" aria-labelledby="setup-panel-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: setupTransition === "enter" ? 0.44 : 0.32, ease: easeOut }}>
            <div className="panel-heading"><div><Typography type="body-xs" className="panel-step">PASO 2 DE 2</Typography><Typography type="h3" id="setup-panel-title">Filtros</Typography></div><Chip size="sm" variant="soft">{selected.length} {selected.length === 1 ? "materia" : "materias"}</Chip></div>
            <FilterFields preferences={preferences} onChange={changePreference} onCampusHours={changeCampusHours} idPrefix="setup" />
            {notice && <Alert status="warning" className="setup-notice"><Alert.Indicator /><Alert.Content><Alert.Description>{notice}</Alert.Description></Alert.Content></Alert>}
            <div className="panel-actions"><Button variant="ghost" size="sm" data-cuelume-close="" onPress={() => changeSetupStep("courses")}>← Materias</Button><Button variant="primary" size="sm" data-cuelume-tap="" isDisabled={loading || !selected.length} onPress={() => generate()}>Generar →</Button></div>
      </motion.div>)}
            </AnimatePresence>
          </Card>
        </motion.div>
        <AnimatePresence initial={false}>
        {setupStep === "filters" && (setupTransition === "idle" || setupTransition === "enter") && <motion.section key="preview" className="preview-panel" aria-labelledby="preview-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, delay: setupTransition === "enter" ? 0.08 : 0, ease: easeOut }}>
          <div className="calendar-panel-heading"><div className="calendar-heading-main"><Typography type="h3" id="preview-title">Semana</Typography><div className="selected-chips" aria-label="Materias elegidas"><AnimatePresence initial={false} mode="popLayout">{selectedCourses.map((course) => <motion.button layout="position" key={course.clave} type="button" className="selected-chip-button" data-cuelume-close="" onClick={() => removeCourse(course.clave)} aria-label={`Quitar ${course.materia}`} initial={{ opacity: 0, scale: 0.94, y: 5 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: -5 }} transition={{ duration: 0.18 }}><Chip size="sm" variant="secondary" className={`subject-chip tone-${courseTone(course.clave)}`}><Typography type="body-xs" weight="semibold" className="subject-chip-text">{course.materia}</Typography><span className="remove-symbol" aria-hidden="true">×</span></Chip></motion.button>)}</AnimatePresence></div></div></div>
          <Calendar preview preferences={preferences} />
        </motion.section>}
        </AnimatePresence>
      </div>}

      <TeacherPickerModal course={teacherCourse} choices={teacherCourseKey ? teacherChoices[teacherCourseKey] ?? {} : {}} order={teacherCourseKey ? teacherOrder[teacherCourseKey] ?? [] : []} onChoice={setTeacherChoice} onReorder={reorderTeachers} state={teacherModal} />

      {stage === "results" && <section className="results-layout" aria-label="Resultados del horario">
        {!loading && ((notice && noticeVisible) || (result?.relaxed && activePlan?.deviation && relaxedNoticeVisible) || downloadNoticeId !== null) && <div className="results-notices" style={{ "--announcement-duration": `${announcementDurationMs}ms` } as React.CSSProperties}>
          {notice && noticeVisible && <Alert key={notice} status="warning" className="result-announcement"><Alert.Indicator /><Alert.Content><Alert.Description>{notice}</Alert.Description></Alert.Content></Alert>}
          {result?.relaxed && activePlan?.deviation && relaxedNoticeVisible && <Alert key={activePlan.id} status="warning" className="result-announcement relaxed-banner"><Alert.Indicator /><Alert.Content><div className="relaxed-banner-body"><Alert.Title>Fuera de tus filtros</Alert.Title><Button size="sm" variant="outline" className="filter-change-button relaxed-banner-action" data-cuelume-open="" onPress={openFilterDrawer}>Cambiar filtros</Button></div></Alert.Content></Alert>}
          {downloadNoticeId !== null && <Alert key={downloadNoticeId} status="success" className="result-announcement download-banner"><Alert.Indicator /><Alert.Content><Alert.Title>Horario guardado</Alert.Title></Alert.Content></Alert>}
        </div>}
        {!loading && result && !result.plans.length && <Card className="no-results"><Typography type="h3">Estas materias no caben juntas</Typography><Typography type="body-sm" color="muted">{result.explanation}</Typography>{result.suggestions?.length ? <div className="suggestions">{result.suggestions.map((suggestion) => <Button variant="outline" key={suggestion.removeKeys.join("-")} onPress={() => applySuggestion(suggestion.removeKeys)}>Quitar {suggestion.removeNames.join(" y ")} <span aria-hidden="true">→</span></Button>)}</div> : <Button variant="outline" onPress={() => { setSetupStep("courses"); setStage("setup"); }}>Editar selección</Button>}</Card>}
        {!loading && activePlan && <>
          <Tabs className="plan-tabs" data-cuelume-skip="" selectedKey={String(activeIndex)} onSelectionChange={(key) => { play("select", { theme: "bubble", emphasis: "subtle" }); setActiveIndex(Number(key)); }}>
            <Tabs.ListContainer><Tabs.List aria-label="Alternativas de horario">{result?.plans.map((plan, index) => <Tabs.Tab key={plan.id} id={String(index)}>Opción {index + 1}<Tabs.Indicator /></Tabs.Tab>)}</Tabs.List></Tabs.ListContainer>
            {result?.plans.map((plan, index) => <Tabs.Panel key={plan.id} id={String(index)} className="plan-panel"><div className="result-calendar-header"><Typography type="h4">Horario semanal</Typography><div className="result-calendar-actions"><Button size="sm" variant="outline" className="filter-change-button" data-cuelume-open="" onPress={openFilterDrawer}>Cambiar filtros</Button></div></div><Calendar plan={plan} preferences={preferences} relaxed={result?.relaxed} onGroupAction={openGroupAction} /></Tabs.Panel>)}
          </Tabs>
        </>}
        <Modal state={courseModal}>
          <Modal.Backdrop><Modal.Container size="sm"><Modal.Dialog>
            <Modal.CloseTrigger data-cuelume-close="" />
            <Modal.Header><Modal.Heading>Eliminar {editingBundle?.materia ?? "materia"}</Modal.Heading></Modal.Header>
            <Modal.Body><Typography type="body-sm" color="muted">Puedes recalcular todas las opciones sin esta materia o solo quitarla de las opciones actuales.</Typography></Modal.Body>
            <Modal.Footer className="remove-course-actions"><Button variant="primary" data-cuelume-close="" onPress={() => removeSelectedCourse(true)}>Eliminar y recalcular</Button><Button variant="ghost" data-cuelume-close="" onPress={() => removeSelectedCourse(false)}>Solo eliminar</Button></Modal.Footer>
          </Modal.Dialog></Modal.Container></Modal.Backdrop>
        </Modal>
        {!loading && !result && (!notice || !noticeVisible) && <Card className="no-results"><Typography type="h3">No se pudo cargar el horario</Typography><Button variant="outline" onPress={() => setStage("setup")}>Volver a intentar</Button></Card>}
      </section>}
      <footer className="app-footer"><Typography type="body-xs" color="muted">ruta. · Planea mejor tu semestre</Typography><a href="/metodologia" data-cuelume-navigate=""><Typography type="body-xs">Cómo funciona ↗</Typography></a></footer>
    </div></motion.div>}
    </AnimatePresence>
  </main></MotionConfig>;
}

export default function Home() {
  return <Planner />;
}
