import { academicOptions } from "./academic-offer";

export function rankingIdentity(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

export function pdfCourseName(value: string) {
  return value.trim().replace(/\s+/g, " ").replace(/\s+0\s+VACANTE$/i, "");
}

export function pdfCourseKey(value: string) {
  return rankingIdentity(pdfCourseName(value));
}

function wordDistanceAtMostOne(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let left = 0;
  let right = 0;
  let differences = 0;
  while (left < a.length && right < b.length) {
    if (a[left] === b[right]) { left++; right++; continue; }
    if (++differences > 1) return false;
    if (a.length > b.length) left++;
    else if (b.length > a.length) right++;
    else { left++; right++; }
  }
  return true;
}

export function matchesPdfCourse(sourceName: string, pdfName: string) {
  const source = sourceName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const pdf = pdfName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
  if (!source.length || source.length !== pdf.length) return false;
  let corrected = false;
  for (let index = 0; index < source.length; index++) {
    if (source[index] === pdf[index]) continue;
    if (corrected || source[index].length < 8 || pdf[index].length < 8 || !wordDistanceAtMostOne(source[index], pdf[index])) return false;
    corrected = true;
  }
  return true;
}

export function rankingSubjectLabels(
  current: { key: string; name: string }[],
  historical: string[],
  official: { key: string; name: string }[] = current,
) {
  const labels = new Map(current.map((subject) => [subject.key, subject.name]));
  const officialNames = new Map(official.map((subject) => [subject.key, subject.name]));
  const bucketKey = (value: string) => {
    const words = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
    return `${words[0]?.slice(0, 4) ?? ""}:${words.length}`;
  };
  const buckets = new Map<string, string[]>();
  for (const name of labels.values()) buckets.set(bucketKey(name), [...(buckets.get(bucketKey(name)) ?? []), name]);
  for (const course of historical) {
    if (course.length < 6 || /[�]/.test(course)) continue;
    const key = pdfCourseKey(course);
    const bucket = bucketKey(course);
    if (!key || labels.has(key) || buckets.get(bucket)?.some((name) => matchesPdfCourse(course, name))) continue;
    const name = officialNames.get(key) ?? course;
    labels.set(key, name);
    buckets.set(bucket, [...(buckets.get(bucket) ?? []), name]);
  }
  return [...labels].map(([key, name]) => ({ key, name }));
}

const aliases: Record<string, Record<string, string | string[]>> = {
  Tijuana: {
    fcqi: "Facultad de Ciencias Químicas e Ingeniería",
    fcqitijuana: "Facultad de Ciencias Químicas e Ingeniería",
    fcitec: "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas",
    fca: "Facultad de Contaduría y Administración",
    ingenieria: "Facultad de Ciencias Químicas e Ingeniería",
    medicina: "Facultad de Medicina y Psicología",
    derecho: "Facultad de Derecho",
    humanidades: "Facultad de Humanidades y Ciencias Sociales",
    faccienciasquimicaseing: "Facultad de Ciencias Químicas e Ingeniería",
    facultadcienciasquimicaseingenieria: "Facultad de Ciencias Químicas e Ingeniería",
    facutaddehumanidesycienciassociales: "Facultad de Humanidades y Ciencias Sociales",
    cisalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    facisalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    fasisalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    facultadcienciasdelasalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    cienciasdelasalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    psicologiavalle: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    psicologiavalledelaspalmas: "Facultad de Ciencias de la Salud, Valle de las Palmas",
  },
  Mexicali: {
    fca: "Facultad de Ciencias Administrativas",
    fad: "Facultad de Arquitectura y Diseño",
    fch: "Facultad de Ciencias Humanas",
    ingenieria: "Facultad de Ingeniería",
    medicina: "Facultad de Medicina y Nutrición",
    arquitectura: "Facultad de Arquitectura y Diseño",
    derecho: "Facultad de Derecho",
    fim: "Facultad de Ingeniería",
    uabcingenieria: "Facultad de Ingeniería",
    ingenieriamexicali: "Facultad de Ingeniería",
    facingenieria: "Facultad de Ingeniería",
    ing: "Facultad de Ingeniería",
    ingeniera: "Facultad de Ingeniería",
    uabcfca: "Facultad de Ciencias Administrativas",
    fcauabc: "Facultad de Ciencias Administrativas",
    csadministrativas: "Facultad de Ciencias Administrativas",
    contaduria: "Facultad de Ciencias Administrativas",
    facultadcienciassocialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    facultaddeciencassocialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    cienciassocialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    cienciaspoliticas: "Facultad de Ciencias Sociales y Políticas",
    cspoliticas: "Facultad de Ciencias Sociales y Políticas",
    humanas: "Facultad de Ciencias Humanas",
    uabccienciashumanas: "Facultad de Ciencias Humanas",
    psicologia: "Facultad de Ciencias Humanas",
    fchpsicologia: "Facultad de Ciencias Humanas",
    odontologiamexicali: "Facultad de Odontología",
    odontologiaortodoncia: "Facultad de Odontología",
    facenfermeria: "Facultad de Enfermería",
    escueladedeportes: "Facultad de Deportes",
  },
  Ensenada: {
    fcays: "Facultad de Ciencias Administrativas y Sociales",
    fiad: "Facultad de Ingeniería, Arquitectura y Diseño",
    ingenieria: "Facultad de Ingeniería, Arquitectura y Diseño",
    medicina: "Escuela de Ciencias de la Salud",
    derecho: "Facultad de Ciencias Administrativas y Sociales",
    escueladeartes: "Facultad de Artes",
    fcaysyfiad: ["Facultad de Ciencias Administrativas y Sociales", "Facultad de Ingeniería, Arquitectura y Diseño"],
  },
};

export function facultyNamesForProfile(departments: string[], campus: string) {
  const options = academicOptions.filter((option) => option.campus === campus);
  const faculties = [...new Set(options.map((option) => option.faculty))];
  const found = new Set<string>();
  for (const department of departments) {
    const key = rankingIdentity(department);
    if (!key) continue;
    const alias = aliases[campus]?.[key];
    if (alias) { for (const faculty of Array.isArray(alias) ? alias : [alias]) found.add(faculty); continue; }
    const exactFaculty = faculties.find((faculty) => rankingIdentity(faculty) === key || rankingIdentity(faculty.replace(/^(Facultad|Escuela) de /, "")) === key);
    if (exactFaculty) { found.add(exactFaculty); continue; }
    const career = options.find((option) => rankingIdentity(option.career) === key);
    if (career) { found.add(career.faculty); continue; }
    const partial = faculties.filter((faculty) => key.length >= 10 && (rankingIdentity(faculty).includes(key) || key.includes(rankingIdentity(faculty))));
    if (partial.length === 1) found.add(partial[0]);
  }
  return [...found];
}

export function facultyNamesWithSchedule(departments: string[], campus: string, locations: { campus: string; faculty: string }[] = []) {
  return [...new Set([
    ...facultyNamesForProfile(departments, campus),
    ...locations.filter((location) => location.campus === campus).map((location) => location.faculty),
  ])];
}

export function ratingScore(entries: { rating: number; count: number }[], priorVotes = 5) {
  const votes = entries.reduce((sum, entry) => sum + entry.count, 0);
  const sum = entries.reduce((total, entry) => total + entry.rating * entry.count, 0);
  return (sum + 3.5 * priorVotes) / (votes + priorVotes);
}
