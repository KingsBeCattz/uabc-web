const names: Record<string, string> = {
  BIOINGENIERO: "Bioingeniería",
  "INGENIERO AEROESPACIAL": "Ingeniería Aeroespacial",
  "INGENIERO CIVIL": "Ingeniería Civil",
  "INGENIERO ELECTRICISTA": "Ingeniería Eléctrica",
  "INGENIERO EN COMPUTACION": "Ingeniería en Computación",
  "INGENIERO EN ELECTRONICA": "Ingeniería en Electrónica",
  "INGENIERO EN ENERGIAS RENOVABLES": "Ingeniería en Energías Renovables",
  "INGENIERO EN MECATRONICA": "Ingeniería en Mecatrónica",
  "INGENIERO EN SEMICONDUCTORES Y MICROELECTRONICA": "Ingeniería en Semiconductores y Microelectrónica",
  "INGENIERO INDUSTRIAL": "Ingeniería Industrial",
  "INGENIERO MECANICO": "Ingeniería Mecánica",
  "LICENCIADO EN SISTEMAS COMPUTACIONALES": "Sistemas Computacionales",
  "TRONCO COMUN (AREA DE INGENIERIA)": "Tronco común de Ingeniería",
  "TRONCO COMUN DE CIENCIAS EXACTAS": "Tronco común de Ciencias Exactas",
  "TRONCO COMUN DE CIENCIAS NATURALES": "Tronco común de Ciencias Naturales",
  BIOLOGO: "Biología",
  FISICO: "Física",
  "LICENCIADO EN CIENCIAS COMPUTACIONALES": "Ciencias Computacionales",
  "LICENCIADO EN MATEMATICAS APLICADAS": "Matemáticas Aplicadas",
};

export function careerName(key: string) {
  return names[key] ?? key;
}
