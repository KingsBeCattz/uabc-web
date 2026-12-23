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
    humanidadesycienciassociales: "Facultad de Humanidades y Ciencias Sociales",
    faccienciasquimicaseing: "Facultad de Ciencias Químicas e Ingeniería",
    facultadcienciasquimicaseingenieria: "Facultad de Ciencias Químicas e Ingeniería",
    facutaddehumanidesycienciassociales: "Facultad de Humanidades y Ciencias Sociales",
    cisalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    facisalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    fasisalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    facultadcienciasdelasalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    cienciasdelasalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    medicinacisalud: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    psicologiavalle: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    psicologiavalledelaspalmas: "Facultad de Ciencias de la Salud, Valle de las Palmas",
    psicologia: "Facultad de Medicina y Psicología",
    artes: "Facultad de Artes",
    artesplasticas: "Facultad de Artes",
    odontologia: "Facultad de Odontología",
    deportes: "Facultad de Deportes",
    idiomas: "Facultad de Idiomas",
    turismo: "Facultad de Turismo y Mercadotecnia",
    turismoymercadotecnia: "Facultad de Turismo y Mercadotecnia",
    ftm: "Facultad de Turismo y Mercadotecnia",
    feyri: "Facultad de Economía y Relaciones Internacionales",
    feyriuabc: "Facultad de Economía y Relaciones Internacionales",
    economia: "Facultad de Economía y Relaciones Internacionales",
    economiayrelacionesinternacionales: "Facultad de Economía y Relaciones Internacionales",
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
    sistemas: "Facultad de Ingeniería",
    uabcfca: "Facultad de Ciencias Administrativas",
    fcauabc: "Facultad de Ciencias Administrativas",
    csadministrativas: "Facultad de Ciencias Administrativas",
    contaduria: "Facultad de Ciencias Administrativas",
    contabilidad: "Facultad de Ciencias Administrativas",
    administrativas: "Facultad de Ciencias Administrativas",
    mercadotecnia: "Facultad de Ciencias Administrativas",
    facultadcienciassocialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    facultaddeciencassocialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    cienciassocialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    cienciaspoliticas: "Facultad de Ciencias Sociales y Políticas",
    cspoliticas: "Facultad de Ciencias Sociales y Políticas",
    humanas: "Facultad de Ciencias Humanas",
    uabccienciashumanas: "Facultad de Ciencias Humanas",
    psicologia: "Facultad de Ciencias Humanas",
    fchpsicologia: "Facultad de Ciencias Humanas",
    odontologia: "Facultad de Odontología",
    odontologiamexicali: "Facultad de Odontología",
    odontologiaortodoncia: "Facultad de Odontología",
    enfermeria: "Facultad de Enfermería",
    facenfermeria: "Facultad de Enfermería",
    deportes: "Facultad de Deportes",
    escueladedeportes: "Facultad de Deportes",
    idiomas: "Facultad de Idiomas",
    artes: "Facultad de Artes",
    iicv: "Instituto de Investigaciones en Ciencias Veterinarias",
    veterinaria: "Instituto de Investigaciones en Ciencias Veterinarias",
    ica: "Instituto de Ciencias Agrícolas",
    cienciasagricolas: "Instituto de Ciencias Agrícolas",
    fpie: "Facultad de Pedagogía e Innovación Educativa",
    pedagogia: "Facultad de Pedagogía e Innovación Educativa",
    facultaddepedagogia: "Facultad de Pedagogía e Innovación Educativa",
    guadalupevictoria: "Facultad de Ciencias Administrativas, Sociales e Ingeniería",
    fingv: "Facultad de Ciencias Administrativas, Sociales e Ingeniería",
  },
  Ensenada: {
    fcays: "Facultad de Ciencias Administrativas y Sociales",
    fiad: "Facultad de Ingeniería, Arquitectura y Diseño",
    ingenieria: "Facultad de Ingeniería, Arquitectura y Diseño",
    medicina: "Escuela de Ciencias de la Salud",
    derecho: "Facultad de Ciencias Administrativas y Sociales",
    artes: "Facultad de Artes",
    escueladeartes: "Facultad de Artes",
    psicologia: "Facultad de Ciencias Administrativas y Sociales",
    deportes: "Facultad de Deportes",
    idiomas: "Facultad de Idiomas",
    gastronomia: "Facultad de Enología y Gastronomía",
    enologia: "Facultad de Enología y Gastronomía",
    cienciasmarinas: "Facultad de Ciencias Marinas",
    fcm: "Facultad de Ciencias Marinas",
    sanquintin: "Facultad de Ingeniería y Negocios, San Quintín",
    fcaysyfiad: ["Facultad de Ciencias Administrativas y Sociales", "Facultad de Ingeniería, Arquitectura y Diseño"],
  },
};

function departmentParts(department: string) {
  const slash = department.split(/\s*\/+\s*/).map((part) => part.trim()).filter(Boolean);
  if (slash.length > 1) return slash;
  const comma = department.split(/\s*,\s*/).map((part) => part.trim()).filter(Boolean);
  if (comma.length > 1) return comma;
  const tagged = department.match(/^(.+?)\s+y\s+(.+)$/i);
  if (tagged && rankingIdentity(tagged[1]).length <= 8 && rankingIdentity(tagged[2]).length <= 8) {
    return [tagged[1], tagged[2]];
  }
  return [department];
}

function programIdentity(value: string) {
  return rankingIdentity(value.replace(/^(Licenciatura en |Licenciatura |Licenciado en |Licenciado |Ingeniero en |Ingeniera en |Ingeniero |Ingeniera )/i, ""));
}

function aliasFaculties(campus: string, key: string) {
  const table = aliases[campus];
  if (!table) return;
  const exact = table[key];
  if (exact) return Array.isArray(exact) ? exact : [exact];
  const prefix = Object.keys(table)
    .filter((alias) => {
      if (!key.startsWith(alias) || key.length <= alias.length) return false;
      return alias.length >= 5 || key.slice(alias.length).length >= 6;
    })
    .sort((a, b) => b.length - a.length)[0];
  if (!prefix) return;
  const value = table[prefix];
  return Array.isArray(value) ? value : [value];
}

export function facultyNamesForProfile(departments: string[], campus: string) {
  const options = academicOptions.filter((option) => option.campus === campus);
  const faculties = [...new Set(options.map((option) => option.faculty))];
  const found = new Set<string>();
  for (const department of departments.flatMap(departmentParts)) {
    const key = rankingIdentity(department);
    if (!key || key === "maestro" || key === "uabc" || key === "profesor") continue;
    const alias = aliasFaculties(campus, key);
    if (alias) { for (const faculty of alias) found.add(faculty); continue; }
    const exactFaculty = faculties.find((faculty) => rankingIdentity(faculty) === key || rankingIdentity(faculty.replace(/^(Facultad|Escuela|Instituto) de /, "")) === key);
    if (exactFaculty) { found.add(exactFaculty); continue; }
    const careerFaculties = [...new Set(options.filter((option) => {
      const careerKey = rankingIdentity(option.career);
      const stripped = programIdentity(option.career);
      return careerKey === key || stripped === key || (key.length >= 8 && (stripped.includes(key) || key.includes(stripped)));
    }).map((option) => option.faculty))];
    if (careerFaculties.length === 1) { found.add(careerFaculties[0]); continue; }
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
