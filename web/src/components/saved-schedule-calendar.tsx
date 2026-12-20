"use client";

import { Typography } from "@heroui/react";
import type { Bundle, Day } from "@/lib/scheduler";

const weekdays: { key: Day; label: string }[] = [
  { key: "lunes", label: "Lunes" }, { key: "martes", label: "Martes" },
  { key: "miercoles", label: "Miércoles" }, { key: "jueves", label: "Jueves" },
  { key: "viernes", label: "Viernes" }, { key: "sabado", label: "Sábado" },
];

function minutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function clock(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

export function SavedScheduleCalendar({ bundles }: { bundles: Bundle[] }) {
  const sessions = bundles.flatMap((bundle, tone) => bundle.sessions
    .filter((session) => weekdays.some((day) => day.key === session.dia))
    .map((session) => ({ bundle, session, tone })));
  const earliest = Math.min(8 * 60, ...sessions.map(({ session }) => minutes(session.inicio)));
  const latest = Math.max(earliest + 10 * 60, ...sessions.map(({ session }) => minutes(session.fin)));
  const start = Math.floor(earliest / 60) * 60;
  const hours = Math.ceil((latest - start) / 60);
  const height = hours * 46;
  return <div className="saved-calendar" aria-label="Calendario semanal del horario">
    <div className="saved-calendar-header"><span>Hora</span>{weekdays.map((day) => <span key={day.key}>{day.label}</span>)}</div>
    <div className="saved-calendar-scroll"><div className="saved-calendar-body" style={{ height }}>
      <div className="saved-calendar-hours">{Array.from({ length: hours }, (_, index) => <span key={index} style={{ top: index * 46 }}>{clock(`${String(start / 60 + index).padStart(2, "0")}:00`)}</span>)}</div>
      {weekdays.map((day) => <div className="saved-calendar-day" key={day.key}>
        {sessions.filter(({ session }) => session.dia === day.key).map(({ bundle, session, tone }, index) => <div key={`${bundle.id}-${day.key}-${index}`} className={`saved-calendar-event tone-${tone % 6}`} style={{ top: (minutes(session.inicio) - start) / 60 * 46 + 2, height: Math.max(28, (minutes(session.fin) - minutes(session.inicio)) / 60 * 46 - 4) }}>
          <Typography type="body-xs" weight="semibold">{bundle.materia}</Typography>
          <Typography type="body-xs">{clock(session.inicio)}–{clock(session.fin)}</Typography>
          <Typography type="body-xs">Grupo {bundle.grupoPagina}</Typography>
        </div>)}
      </div>)}
    </div></div>
  </div>;
}
