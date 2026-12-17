import { academicOptions } from "./academic-offer";
import { gridPrograms } from "./engineering-catalog";

const sites = [
  ["Tijuana · Otay", "Facultad de Ciencias Químicas e Ingeniería"],
  ["Tijuana · Valle de las Palmas", "Valle de las Palmas"],
  ["Tijuana · Tecate", "Tecate"],
  ["Mexicali · Instituto de Ciencias Agrícolas", "Instituto de Ciencias Agrícolas"],
  ["Ensenada · San Quintín", "San Quintín"],
];

// Pending entries are display-only. Never send them to the planner or solver.
export const pendingEngineering = sites.map(([site, faculty]) => ({
  site,
  names: academicOptions
    .filter(option => option.faculty.endsWith(faculty) && /ingenier/i.test(option.career))
    .map(option => option.career)
    .filter(name => !gridPrograms.some(program => site.endsWith(program.site) && program.name === name)),
})).filter(group => group.names.length);
