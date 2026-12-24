import grids from "../data/engineering-2027-1.json";
import type { Offering, Session } from "./scheduler";
import { cleanTeacherName } from "./teacher-names";

export const gridPrograms = grids.map(({ campus, name, url, rows }) => {
  const site = campus === "Tijuana" ? "Valle de las Palmas" : "Ensenada";
  const key = `${name} · ${site}`;
  const offerings: Offering[] = rows.map(row => {
    // The grid publishes a complete weekly group, without registration control IDs.
    const id = `${site}-${row.grupoPagina}-${row.clave}`;
    return {
      ...row, id, carrera: key, plan: "", control: id, tipo: "C",
      capacidad: null, salon: null,
      docente: cleanTeacherName("docente" in row ? String(row.docente ?? "") : ""),
      sesiones: row.sesiones as Session[],
    };
  });
  return { key, name, site, url, offerings, core: `Tronco común de Ingeniería · ${site}` };
});
