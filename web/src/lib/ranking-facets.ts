import { academicOptions } from "./academic-offer";
import { matchesRankingSearchQuery } from "./ranking-search";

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
    relacionesinternacionales: "Facultad de Economía y Relaciones Internacionales",
    ftym: "Facultad de Turismo y Mercadotecnia",
    facultadturismo: "Facultad de Turismo y Mercadotecnia",
    tecate: "Facultad de Ciencias de la Ingeniería, Administrativas y Sociales, Tecate",
    fcias: "Facultad de Ciencias de la Ingeniería, Administrativas y Sociales, Tecate",
    fciastecate: "Facultad de Ciencias de la Ingeniería, Administrativas y Sociales, Tecate",
    ciencisquimicas: "Facultad de Ciencias Químicas e Ingeniería",
    ingenieroa: "Facultad de Ciencias Químicas e Ingeniería",
    direccionfcqi: "Facultad de Ciencias Químicas e Ingeniería",
    bufetejuridico: "Facultad de Derecho",
    maestriaencontaduria: "Facultad de Contaduría y Administración",
    contaduria: "Facultad de Contaduría y Administración",
    contaduriayadministracion: "Facultad de Contaduría y Administración",
    facultaddecontaduriayadministracion: "Facultad de Contaduría y Administración",
    derecjo: "Facultad de Derecho",
    diseno: "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas",
    citec: "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas",
    citecvalledelaspalmas: "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas",
    comunicacion: "Facultad de Humanidades y Ciencias Sociales",
    periodismo: "Facultad de Humanidades y Ciencias Sociales",
    negociosinternacionales: "Facultad de Economía y Relaciones Internacionales",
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
    facsocialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    socialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    cienciassocialesypoliticas: "Facultad de Ciencias Sociales y Políticas",
    endocrinologia: "Facultad de Medicina y Nutrición",
    derecjo: "Facultad de Derecho",
    cienciaspoliticas: "Facultad de Ciencias Sociales y Políticas",
    cspoliticas: "Facultad de Ciencias Sociales y Políticas",
    humanas: "Facultad de Ciencias Humanas",
    uabccienciashumanas: "Facultad de Ciencias Humanas",
    psicologia: "Facultad de Ciencias Humanas",
    fchpsicologia: "Facultad de Ciencias Humanas",
    odontologia: "Facultad de Odontología",
    odontologiamexicali: "Facultad de Odontología",
    odontologiaortodoncia: "Facultad de Odontología",
    odontolojia: "Facultad de Odontología",
    enfermeria: "Facultad de Enfermería",
    facenfermeria: "Facultad de Enfermería",
    deportes: "Facultad de Deportes",
    deporte: "Facultad de Deportes",
    escueladedeportes: "Facultad de Deportes",
    idiomas: "Facultad de Idiomas",
    artes: "Facultad de Artes",
    infenieria: "Facultad de Ingeniería",
    cienciasadministativas: "Facultad de Ciencias Administrativas",
    adminstracion: "Facultad de Ciencias Administrativas",
    dereccho: "Facultad de Derecho",
    cienciasdelasalud: "Facultad de Medicina y Nutrición",
    unidadcienciassalud: "Facultad de Medicina y Nutrición",
    cisa: "Facultad de Medicina y Nutrición",
    cisalud: [] as string[],
    facisalud: [] as string[],
    fasisalud: [] as string[],
    medicinacisalud: [] as string[],
    iicv: "Instituto de Investigaciones en Ciencias Veterinarias",
    veterinaria: "Instituto de Investigaciones en Ciencias Veterinarias",
    ica: "Instituto de Ciencias Agrícolas",
    cienciasagricolas: "Instituto de Ciencias Agrícolas",
    fpie: "Facultad de Pedagogía e Innovación Educativa",
    pedagogia: "Facultad de Pedagogía e Innovación Educativa",
    facultaddepedagogia: "Facultad de Pedagogía e Innovación Educativa",
    guadalupevictoria: "Facultad de Ciencias Administrativas, Sociales e Ingeniería",
    fingv: "Facultad de Ciencias Administrativas, Sociales e Ingeniería",
    morelos: "Unidad Universitaria Ciudad Morelos",
    ciudadmorelos: "Unidad Universitaria Ciudad Morelos",
    sanfelipe: "Unidad Universitaria San Felipe",
    cienciasadminsitrativas: "Facultad de Ciencias Administrativas",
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
    cecidiomas: "Facultad de Idiomas",
    gastronomia: "Facultad de Enología y Gastronomía",
    enologia: "Facultad de Enología y Gastronomía",
    cienciasmarinas: "Facultad de Ciencias Marinas",
    fcm: "Facultad de Ciencias Marinas",
    oceanografica: "Facultad de Ciencias Marinas",
    sanquintin: "Facultad de Ingeniería y Negocios, San Quintín",
    fcaysyfiad: ["Facultad de Ciencias Administrativas y Sociales", "Facultad de Ingeniería, Arquitectura y Diseño"],
    dercho: "Facultad de Ciencias Administrativas y Sociales",
    ingnieria: "Facultad de Ingeniería, Arquitectura y Diseño",
    ingeniaria: "Facultad de Ingeniería, Arquitectura y Diseño",
    ingelectronica: "Facultad de Ingeniería, Arquitectura y Diseño",
    nanotecnologia: "Facultad de Ingeniería, Arquitectura y Diseño",
  },
};

const SHORT_CONTAINED_ALIASES = new Set(["fcqi", "ftm", "fad", "fch", "fim", "fcm"]);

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

function asFacultyList(value: string | string[] | undefined) {
  if (!value) return;
  return Array.isArray(value) ? value : [value];
}

function aliasFaculties(campus: string, key: string) {
  const table = aliases[campus];
  if (!table || !key) return;
  const exact = asFacultyList(table[key]);
  if (exact) return exact;
  const prefix = Object.keys(table)
    .filter((alias) => {
      if (!key.startsWith(alias) || key.length <= alias.length) return false;
      return alias.length >= 5 || key.slice(alias.length).length >= 6;
    })
    .sort((a, b) => b.length - a.length)[0];
  if (prefix) return asFacultyList(table[prefix]);
  const contained = Object.keys(table)
    .filter((alias) => (alias.length >= 5 || SHORT_CONTAINED_ALIASES.has(alias)) && key.includes(alias))
    .sort((a, b) => b.length - a.length);
  if (!contained.length) return;
  const matched = new Set<string>();
  for (const alias of contained) for (const faculty of asFacultyList(table[alias]) ?? []) matched.add(faculty);
  return [...matched];
}

const SKIP_MAPPING_KEYS = new Set(["uabc", "maestro", "profesor", "docente", "campus"]);

function mappingKeys(department: string) {
  const full = rankingIdentity(department).replace(/\d+$/g, "");
  if (!full || SKIP_MAPPING_KEYS.has(full)) return [];
  const valle = /valledelaspalmas|valledelas/.test(full);
  const stripped = full.replace(/uabc|campus|tijuana|mexicali|ensenada|mxli|valledelaspalmas|valledelas/g, "");
  const noUnit = stripped.replace(/^(facultadde|facultad|escuelade|escuela|institutode|instituto)/, "");
  return [...new Set([full, stripped, noUnit, ...(valle ? ["valledelaspalmas"] : [])].filter((key) => key.length >= 3 && !SKIP_MAPPING_KEYS.has(key)))];
}

const SUBJECT_FACULTY_HINTS: Record<string, { pattern: RegExp; faculty: string }[]> = {
  Tijuana: [
    { pattern: /artesplasticas|tallerdeteatro|danzafolklor|cinematograf|animaciondigital|efectosvisuales/, faculty: "Facultad de Artes" },
    { pattern: /ensenanzadelenguas|traduccioninterpretacion|lenguainglesa|facultaddeidiomas/, faculty: "Facultad de Idiomas" },
    { pattern: /cirujanodentista|odontologia|ortodoncia|endodoncia/, faculty: "Facultad de Odontología" },
    { pattern: /actividadfisica|entrenamientodeportivo|educacionfisica/, faculty: "Facultad de Deportes" },
    { pattern: /turismoymercadotecnia|gestionturistica|gastronomia/, faculty: "Facultad de Turismo y Mercadotecnia" },
    { pattern: /periodismo|comunicacionmediatica|cienciasdelacomunicacion|psicopedagogia/, faculty: "Facultad de Humanidades y Ciencias Sociales" },
  ],
  Mexicali: [
    { pattern: /cirujanodentista|odontologia|ortodoncia|endodoncia/, faculty: "Facultad de Odontología" },
    { pattern: /actividadfisica|entrenamientodeportivo|educacionfisica|facultaddeportes/, faculty: "Facultad de Deportes" },
    { pattern: /ensenanzadelenguas|traduccioninterpretacion|facultaddeidiomas/, faculty: "Facultad de Idiomas" },
  ],
  Ensenada: [
    { pattern: /artesplasticas|escueladeartes|tallerdeteatro/, faculty: "Facultad de Artes" },
    { pattern: /ensenanzadelenguas|facultaddeidiomas/, faculty: "Facultad de Idiomas" },
    { pattern: /actividadfisica|educacionfisica/, faculty: "Facultad de Deportes" },
    { pattern: /programacionestructurada|arquitecturadepcs|ambientesdeprogramacionvisual/, faculty: "Facultad de Ingeniería, Arquitectura y Diseño" },
  ],
};

function facultiesFromSubjects(campus: string, subjects: string[]) {
  const text = rankingIdentity(subjects.join(" "));
  if (!text) return [];
  return (SUBJECT_FACULTY_HINTS[campus] ?? []).filter((hint) => hint.pattern.test(text)).map((hint) => hint.faculty);
}

const valleFcitec = "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas";
const valleSalud = "Facultad de Ciencias de la Salud, Valle de las Palmas";

export function inferredCampuses(labels: string[]) {
  const blob = rankingIdentity(labels.join(" "));
  if (!blob) return [];
  const found = new Set<string>();
  if (/tijuana|tecate|rosarito|valledelaspalmas|valledelas/.test(blob)) found.add("Tijuana");
  if (/mexicali|mxli|sanfelipe|ciudadmorelos/.test(blob)) found.add("Mexicali");
  if (/ensenada|sanquintin/.test(blob)) found.add("Ensenada");
  if (/fcqi|fcitec|cisalud|facisalud|fasisalud|feyri|ftym|fcias|humanidadesycienciassociales|turismoymercadotecnia|medicinaypsicologia/.test(blob)) found.add("Tijuana");
  if (/fpie|iicv|fingv|guadalupevictoria|cienciashumanas|cienciasagricolas/.test(blob)) found.add("Mexicali");
  if (/fcays|fiad|cienciasmarinas|cienciasadministrativasysociales|nanotecnologia/.test(blob)) found.add("Ensenada");
  return [...found];
}

function facultyNamedSubjects(subjects: string[]) {
  return subjects.filter((subject) => /^(facultad|escuela|instituto)\b/i.test(subject.trim()));
}

export function facultyNamesForProfile(departments: string[], campus: string, subjects: string[] = []) {
  const options = academicOptions.filter((option) => option.campus === campus);
  const faculties = [...new Set(options.map((option) => option.faculty))];
  const found = new Set<string>();
  for (const department of [...departments, ...facultyNamedSubjects(subjects)].flatMap(departmentParts)) {
    for (const key of mappingKeys(department)) {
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
  }
  if (campus === "Tijuana" && departments.some((department) => /valledelaspalmas|valledelas/.test(rankingIdentity(department)))) {
    const blob = rankingIdentity(departments.join(" "));
    if (/diseno|fcitec|ingenier|electric|mecanic|civil|comput|industrial|sistemas/.test(blob)) found.add(valleFcitec);
    if (/salud|medicina|psicolog|enfermer|nutricion|cisalud/.test(blob)) found.add(valleSalud);
  }
  if (!found.size) for (const faculty of facultiesFromSubjects(campus, subjects)) found.add(faculty);
  return [...found];
}

export function profileFacultyLabels(profile: { departments: string[]; school_names?: string[]; subjects?: { name: string }[] }, campus: string) {
  return facultyNamesForProfile(
    [...profile.departments, ...(profile.school_names ?? [])],
    campus,
    profile.subjects?.map((subject) => subject.name) ?? [],
  );
}

export function facultyNamesWithSchedule(departments: string[], campus: string, locations: { campus: string; faculty: string }[] = [], subjects: string[] = []) {
  return [...new Set([
    ...facultyNamesForProfile(departments, campus, subjects),
    ...locations.filter((location) => location.campus === campus).map((location) => location.faculty),
  ])];
}

export function ratingScore(entries: { rating: number; count: number }[], priorVotes = 5) {
  const votes = entries.reduce((sum, entry) => sum + entry.count, 0);
  const sum = entries.reduce((total, entry) => total + entry.rating * entry.count, 0);
  return (sum + 3.5 * priorVotes) / (votes + priorVotes);
}

export function filterRankingBoards<T extends { entries: { professor: { name: string; courses: string[] } }[] }>(boards: T[], query: string): T[] {
  const needle = query.trim();
  if (!needle) return boards;
  return boards
    .map((board) => ({
      ...board,
      entries: board.entries.filter((entry) => matchesRankingSearchQuery(entry.professor.name, entry.professor.courses, needle)),
    }))
    .filter((board) => board.entries.length > 0);
}
