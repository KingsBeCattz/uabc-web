export type CampusCity = "Tijuana" | "Mexicali" | "Ensenada";

export type FacultySite = {
  id: string;
  campus: CampusCity;
  faculty: string;
  area: string;
  lat: number;
  lng: number;
};

export const facultySites: FacultySite[] = [
  { id: "ens-salud", campus: "Ensenada", faculty: "Escuela de Ciencias de la Salud", area: "Campus Ensenada, El Sauzal", lat: 31.868, lng: -116.6636 },
  { id: "ens-artes", campus: "Ensenada", faculty: "Facultad de Artes", area: "Centro de Ensenada", lat: 31.8631, lng: -116.6024 },
  { id: "ens-ciencias", campus: "Ensenada", faculty: "Facultad de Ciencias", area: "Campus Ensenada, El Sauzal", lat: 31.8664, lng: -116.6672 },
  { id: "ens-fcays", campus: "Ensenada", faculty: "Facultad de Ciencias Administrativas y Sociales", area: "Campus Ensenada, El Sauzal", lat: 31.8688, lng: -116.667 },
  { id: "ens-marinas", campus: "Ensenada", faculty: "Facultad de Ciencias Marinas", area: "Campus Ensenada, El Sauzal", lat: 31.872, lng: -116.6684 },
  { id: "ens-deportes", campus: "Ensenada", faculty: "Facultad de Deportes", area: "Campus Ensenada, El Sauzal", lat: 31.8708, lng: -116.6624 },
  { id: "ens-enologia", campus: "Ensenada", faculty: "Facultad de Enología y Gastronomía", area: "Campus Ensenada, El Sauzal", lat: 31.8692, lng: -116.6648 },
  { id: "ens-idiomas", campus: "Ensenada", faculty: "Facultad de Idiomas", area: "Campus Ensenada, El Sauzal", lat: 31.8672, lng: -116.6658 },
  { id: "ens-sq", campus: "Ensenada", faculty: "Facultad de Ingeniería y Negocios, San Quintín", area: "San Quintín", lat: 30.5564, lng: -115.9422 },
  { id: "ens-fiad", campus: "Ensenada", faculty: "Facultad de Ingeniería, Arquitectura y Diseño", area: "Campus Ensenada, El Sauzal", lat: 31.8656, lng: -116.666 },
  { id: "mxl-arquitectura", campus: "Mexicali", faculty: "Facultad de Arquitectura y Diseño", area: "Unidad universitaria", lat: 32.6308, lng: -115.4418 },
  { id: "mxl-artes", campus: "Mexicali", faculty: "Facultad de Artes", area: "Unidad universitaria", lat: 32.6336, lng: -115.4476 },
  { id: "mxl-fca", campus: "Mexicali", faculty: "Facultad de Ciencias Administrativas", area: "Unidad universitaria", lat: 32.6322, lng: -115.4462 },
  { id: "mxl-facasi", campus: "Mexicali", faculty: "Facultad de Ciencias Administrativas, Sociales e Ingeniería", area: "Guadalupe Victoria", lat: 32.2872, lng: -115.103 },
  { id: "mxl-humanas", campus: "Mexicali", faculty: "Facultad de Ciencias Humanas", area: "Unidad universitaria", lat: 32.6332, lng: -115.4436 },
  { id: "mxl-sociales", campus: "Mexicali", faculty: "Facultad de Ciencias Sociales y Políticas", area: "Unidad universitaria", lat: 32.631, lng: -115.4474 },
  { id: "mxl-deportes", campus: "Mexicali", faculty: "Facultad de Deportes", area: "Unidad universitaria", lat: 32.6342, lng: -115.4454 },
  { id: "mxl-derecho", campus: "Mexicali", faculty: "Facultad de Derecho", area: "Unidad universitaria", lat: 32.6326, lng: -115.4452 },
  { id: "mxl-enfermeria", campus: "Mexicali", faculty: "Facultad de Enfermería", area: "Unidad universitaria", lat: 32.6287, lng: -115.4462 },
  { id: "mxl-idiomas", campus: "Mexicali", faculty: "Facultad de Idiomas", area: "Unidad universitaria", lat: 32.6316, lng: -115.4442 },
  { id: "mxl-ingenieria", campus: "Mexicali", faculty: "Facultad de Ingeniería", area: "Unidad universitaria", lat: 32.6304, lng: -115.4429 },
  { id: "mxl-medicina", campus: "Mexicali", faculty: "Facultad de Medicina y Nutrición", area: "Unidad universitaria", lat: 32.6294, lng: -115.4456 },
  { id: "mxl-odontologia", campus: "Mexicali", faculty: "Facultad de Odontología", area: "Unidad universitaria", lat: 32.629, lng: -115.4444 },
  { id: "mxl-fpie", campus: "Mexicali", faculty: "Facultad de Pedagogía e Innovación Educativa", area: "Unidad universitaria", lat: 32.6328, lng: -115.4482 },
  { id: "mxl-ica", campus: "Mexicali", faculty: "Instituto de Ciencias Agrícolas", area: "Ejido Nuevo León", lat: 32.4085, lng: -115.1892 },
  { id: "mxl-iicv", campus: "Mexicali", faculty: "Instituto de Investigaciones en Ciencias Veterinarias", area: "Mexicali poniente", lat: 32.6258, lng: -115.4552 },
  { id: "mxl-morelos", campus: "Mexicali", faculty: "Unidad Universitaria Ciudad Morelos", area: "Ciudad Morelos", lat: 32.3765, lng: -115.0028 },
  { id: "mxl-felipe", campus: "Mexicali", faculty: "Unidad Universitaria San Felipe", area: "San Felipe", lat: 31.0275, lng: -114.8386 },
  { id: "tij-artes", campus: "Tijuana", faculty: "Facultad de Artes", area: "Mesa de Otay", lat: 32.5292, lng: -116.9686 },
  { id: "tij-fcqi", campus: "Tijuana", faculty: "Facultad de Ciencias Químicas e Ingeniería", area: "Mesa de Otay", lat: 32.5312, lng: -116.9661 },
  { id: "tij-fcitec", campus: "Tijuana", faculty: "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas", area: "Valle de las Palmas", lat: 32.4132, lng: -116.6764 },
  { id: "tij-tecate", campus: "Tijuana", faculty: "Facultad de Ciencias de la Ingeniería, Administrativas y Sociales, Tecate", area: "Tecate", lat: 32.5574, lng: -116.6318 },
  { id: "tij-salud-valle", campus: "Tijuana", faculty: "Facultad de Ciencias de la Salud, Valle de las Palmas", area: "Valle de las Palmas", lat: 32.4118, lng: -116.6748 },
  { id: "tij-fca", campus: "Tijuana", faculty: "Facultad de Contaduría y Administración", area: "Mesa de Otay", lat: 32.5306, lng: -116.9684 },
  { id: "tij-deportes", campus: "Tijuana", faculty: "Facultad de Deportes", area: "Mesa de Otay", lat: 32.5334, lng: -116.9696 },
  { id: "tij-derecho", campus: "Tijuana", faculty: "Facultad de Derecho", area: "Mesa de Otay", lat: 32.5301, lng: -116.9674 },
  { id: "tij-feyri", campus: "Tijuana", faculty: "Facultad de Economía y Relaciones Internacionales", area: "Mesa de Otay", lat: 32.532, lng: -116.9688 },
  { id: "tij-humanidades", campus: "Tijuana", faculty: "Facultad de Humanidades y Ciencias Sociales", area: "Mesa de Otay", lat: 32.5295, lng: -116.9692 },
  { id: "tij-idiomas", campus: "Tijuana", faculty: "Facultad de Idiomas", area: "Mesa de Otay", lat: 32.5308, lng: -116.9698 },
  { id: "tij-medicina", campus: "Tijuana", faculty: "Facultad de Medicina y Psicología", area: "Mesa de Otay", lat: 32.5284, lng: -116.9646 },
  { id: "tij-odontologia", campus: "Tijuana", faculty: "Facultad de Odontología", area: "Mesa de Otay", lat: 32.5279, lng: -116.9652 },
  { id: "tij-turismo", campus: "Tijuana", faculty: "Facultad de Turismo y Mercadotecnia", area: "Mesa de Otay", lat: 32.5317, lng: -116.9654 },
];

export const defaultFacultySite = facultySites.find((site) => site.id === "tij-fcqi") ?? facultySites[0];

export function facultySiteKey(campus: string, faculty: string) {
  return `${campus}::${faculty}`;
}

export function resolveFacultySite(campus: string | null | undefined, faculty: string | null | undefined) {
  if (campus && faculty) {
    const exact = facultySites.find((site) => site.campus === campus && site.faculty === faculty);
    if (exact) return exact;
  }
  if (faculty) {
    const byFaculty = facultySites.find((site) => site.faculty === faculty);
    if (byFaculty) return byFaculty;
  }
  if (campus) {
    const byCampus = facultySites.find((site) => site.campus === campus);
    if (byCampus) return byCampus;
  }
  return defaultFacultySite;
}

export const facultiesByCity = (["Tijuana", "Mexicali", "Ensenada"] as const).map((campus) => ({
  campus,
  faculties: facultySites.filter((site) => site.campus === campus),
}));
