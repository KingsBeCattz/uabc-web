import type { Bundle, Day } from "@/lib/scheduler";

const days: { key: Day; label: string }[] = [
  { key: "lunes", label: "Lunes" },
  { key: "martes", label: "Martes" },
  { key: "miercoles", label: "Miércoles" },
  { key: "jueves", label: "Jueves" },
  { key: "viernes", label: "Viernes" },
];

const tones = [
  { fill: "#e9f5ef", border: "#b5dfc8", ink: "#205e3e" },
  { fill: "#eaf4f4", border: "#b6dede", ink: "#216263" },
  { fill: "#f7eef4", border: "#e5c5d5", ink: "#81445f" },
  { fill: "#f1effa", border: "#d6cdee", ink: "#655188" },
  { fill: "#fff3e9", border: "#f0d1b5", ink: "#885123" },
  { fill: "#edf2fa", border: "#c8d7ef", ink: "#31577e" },
];

function minutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function clock(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

function fitText(context: CanvasRenderingContext2D, value: string, maxWidth: number) {
  if (context.measureText(value).width <= maxWidth) return value;
  let result = value;
  while (result.length > 1 && context.measureText(`${result}…`).width > maxWidth) result = result.slice(0, -1);
  return `${result.trimEnd()}…`;
}

function titleLines(context: CanvasRenderingContext2D, value: string, maxWidth: number, maxLines: number) {
  if (maxLines === 1 || context.measureText(value).width <= maxWidth) return [fitText(context, value, maxWidth)];
  const words = value.split(" ");
  let first = "";
  while (words.length && context.measureText(first ? `${first} ${words[0]}` : words[0]).width <= maxWidth) {
    const word = words.shift()!;
    first = first ? `${first} ${word}` : word;
  }
  return first ? [first, fitText(context, words.join(" "), maxWidth)] : [fitText(context, value, maxWidth)];
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function exportScheduleImage(bundles: Bundle[], number: number) {
  const sessions = bundles.flatMap((bundle, tone) => bundle.sessions
    .filter((session) => days.some((day) => day.key === session.dia)
      && Number.isFinite(minutes(session.inicio)) && Number.isFinite(minutes(session.fin))
      && minutes(session.inicio) >= 0 && minutes(session.fin) <= 24 * 60
      && minutes(session.fin) > minutes(session.inicio))
    .map((session) => ({ bundle, session, tone })));
  if (!sessions.length) throw new Error("Este calendario no tiene clases para exportar.");

  const first = Math.min(8 * 60, ...sessions.map(({ session }) => minutes(session.inicio)));
  const start = Math.floor(first / 60) * 60;
  const last = Math.max(first + 10 * 60, ...sessions.map(({ session }) => minutes(session.fin)));
  const hours = Math.ceil((last - start) / 60);
  const width = 1200;
  const padding = 40;
  const hourColumn = 80;
  const gridWidth = width - padding * 2;
  const dayWidth = (gridWidth - hourColumn) / days.length;
  const headerTop = 112;
  const headerHeight = 48;
  const hourHeight = 60;
  const bodyTop = headerTop + headerHeight;
  const height = bodyTop + hours * hourHeight + padding;
  const scale = 2;

  const logo = new Image();
  logo.src = "/uabc-app-logo-white.png";
  await logo.decode();
  await document.fonts.ready;

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No pudimos crear la imagen del horario.");
  context.scale(scale, scale);
  const font = getComputedStyle(document.body).fontFamily || "Arial, sans-serif";

  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#202420";
  context.font = `600 30px ${font}`;
  context.fillText(`Calendario ${number}`, padding, 67);
  context.fillStyle = "#68746a";
  context.font = `14px ${font}`;
  context.fillText("Hecho en", 918, 60);
  context.save();
  context.filter = "brightness(0)";
  context.drawImage(logo, 1000, 24, 160, 62);
  context.restore();

  context.fillStyle = "#f8f9fa";
  context.fillRect(padding, headerTop, gridWidth, headerHeight);
  context.strokeStyle = "#e3e8e4";
  context.lineWidth = 1;
  context.strokeRect(padding + 0.5, headerTop + 0.5, gridWidth - 1, headerHeight + hours * hourHeight - 1);

  context.fillStyle = "#45536a";
  context.font = `600 13px ${font}`;
  context.textAlign = "center";
  context.fillText("Hora", padding + hourColumn / 2, headerTop + 30);
  days.forEach((day, index) => context.fillText(day.label, padding + hourColumn + dayWidth * (index + 0.5), headerTop + 30));
  context.textAlign = "left";

  context.beginPath();
  context.moveTo(padding, bodyTop + 0.5);
  context.lineTo(padding + gridWidth, bodyTop + 0.5);
  for (let index = 0; index < hours; index++) {
    const y = bodyTop + index * hourHeight + 0.5;
    context.moveTo(padding, y);
    context.lineTo(padding + gridWidth, y);
  }
  for (let index = 0; index < days.length; index++) {
    const x = padding + hourColumn + index * dayWidth + 0.5;
    context.moveTo(x, headerTop);
    context.lineTo(x, bodyTop + hours * hourHeight);
  }
  context.stroke();

  context.fillStyle = "#8a98ac";
  context.font = `12px ${font}`;
  for (let index = 0; index < hours; index++) {
    const hour = (start / 60 + index) % 24;
    context.fillText(clock(`${String(hour).padStart(2, "0")}:00`), padding + 10, bodyTop + index * hourHeight + 22);
  }

  for (const { bundle, session, tone } of sessions) {
    const dayIndex = days.findIndex((day) => day.key === session.dia);
    const color = tones[tone % tones.length];
    const x = padding + hourColumn + dayIndex * dayWidth + 5;
    const y = bodyTop + (minutes(session.inicio) - start) / 60 * hourHeight + 3;
    const eventWidth = dayWidth - 10;
    const eventHeight = Math.max(32, (minutes(session.fin) - minutes(session.inicio)) / 60 * hourHeight - 6);
    context.fillStyle = color.fill;
    context.strokeStyle = color.border;
    context.beginPath();
    context.roundRect(x, y, eventWidth, eventHeight, 8);
    context.fill();
    context.stroke();
    context.fillStyle = color.ink;
    context.fillRect(x + 1, y + 7, 3, Math.max(0, eventHeight - 14));
    context.font = `600 13px ${font}`;
    const lines = titleLines(context, bundle.materia, eventWidth - 22, eventHeight >= 86 ? 2 : 1);
    lines.forEach((line, index) => context.fillText(line, x + 12, y + 19 + index * 16));
    const timeTop = y + 35 + (lines.length - 1) * 16;
    if (eventHeight >= 46) {
      context.font = `11px ${font}`;
      context.fillText(fitText(context, `${clock(session.inicio)}–${clock(session.fin)}`, eventWidth - 22), x + 12, timeTop);
    }
    if (eventHeight >= 52) context.fillText(`Grupo ${bundle.grupoPagina}`, x + 12, timeTop + 13);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error("No pudimos crear la imagen del horario.")), "image/png");
  });
  downloadBlob(blob, `calendario-${number}-uabc-app.png`);
}
