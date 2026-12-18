// Calendario oficial UABC 2026–2027:
// https://www.uabc.mx/wp-content/uploads/2026/08/Calendario_de_Actividades_2026-2_2027-1.pdf
export type SchoolActivity = {
  title: string;
  dates: string;
  start: string;
  end: string;
};

export const schoolActivities: SchoolActivity[] = [
  { title: "Periodo de clases", dates: "10 ago – 28 nov", start: "2026-08-10", end: "2026-11-28" },
  { title: "Exámenes ordinarios", dates: "30 nov – 8 dic", start: "2026-11-30", end: "2026-12-08" },
  { title: "Cursos intersemestrales", dates: "7–18 dic", start: "2026-12-07", end: "2026-12-18" },
  { title: "Exámenes extraordinarios", dates: "14–17 dic", start: "2026-12-14", end: "2026-12-17" },
  { title: "Periodo vacacional", dates: "21 dic – 3 ene", start: "2026-12-21", end: "2027-01-03" },
  { title: "Cursos intersemestrales", dates: "4–15 ene", start: "2027-01-04", end: "2027-01-15" },
  { title: "Pago de reinscripción", dates: "7–21 ene", start: "2027-01-07", end: "2027-01-21" },
  { title: "Reinscripción", dates: "14–15 ene", start: "2027-01-14", end: "2027-01-15" },
  { title: "Curso de inducción", dates: "18–22 ene", start: "2027-01-18", end: "2027-01-22" },
  { title: "Periodo de clases", dates: "25 ene – 29 may", start: "2027-01-25", end: "2027-05-29" },
  { title: "Periodo vacacional", dates: "22–28 mar", start: "2027-03-22", end: "2027-03-28" },
  { title: "Exámenes ordinarios", dates: "31 may – 8 jun", start: "2027-05-31", end: "2027-06-08" },
  { title: "Cursos intersemestrales", dates: "7–30 jun", start: "2027-06-07", end: "2027-06-30" },
  { title: "Exámenes extraordinarios", dates: "14–17 jun", start: "2027-06-14", end: "2027-06-17" },
  { title: "Periodo vacacional", dates: "1–28 jul", start: "2027-07-01", end: "2027-07-28" },
  { title: "Reinscripción", dates: "29–30 jul", start: "2027-07-29", end: "2027-07-30" },
  { title: "Curso de inducción", dates: "2–6 ago", start: "2027-08-02", end: "2027-08-06" },
];

export function activitiesAround(today: string) {
  const next = schoolActivities.filter((activity) => activity.start > today)
    .sort((a, b) => a.start.localeCompare(b.start))[0] ?? null;
  const current = schoolActivities.filter((activity) => activity.start <= today && activity.end >= today)
    .sort((a, b) => b.start.localeCompare(a.start))[0] ?? null;
  const previous = schoolActivities.filter((activity) => activity.end < today)
    .sort((a, b) => b.end.localeCompare(a.end))[0] ?? null;
  return { next, current, previous };
}
