import { describe, expect, it } from "vitest";
import { pdfCourseKey } from "./ranking-facets";
import {
  canonicalSubjectName,
  listSubjects,
  normalizeSubjectKey,
  splitSubjectAliases,
  subjectByClave,
  subjectByNameKey,
} from "./subjects-catalog";

describe("subjects catalog", () => {
  it("loads subjects keyed by clave and nameKey", () => {
    expect(listSubjects().length).toBeGreaterThan(1000);
    const calculus = subjectByNameKey(normalizeSubjectKey("Cálculo Diferencial"));
    expect(calculus?.name.toLocaleLowerCase("es-MX")).toContain("cálculo");
    if (calculus?.clave) {
      expect(subjectByClave(calculus.clave)?.id).toBe(calculus.id);
    }
  });

  it("keeps normalizeSubjectKey aligned with pdfCourseKey", () => {
    expect(normalizeSubjectKey("Cálculo Diferencial")).toBe(pdfCourseKey("Cálculo Diferencial"));
    expect(normalizeSubjectKey("  Algebra   Lineal ")).toBe(pdfCourseKey("Algebra Lineal"));
  });

  it("splits slash-joined subject aliases when parts look like courses", () => {
    expect(splitSubjectAliases("Cálculo Multivariable / Ecuaciones Diferenciales")).toEqual([
      "Cálculo Multivariable",
      "Ecuaciones Diferenciales",
    ]);
    expect(splitSubjectAliases("PROB Y EST./SIMULACION/ERGONOMIA/I.O/ALGEBRA LINEAL")).toEqual([
      "PROB Y EST./SIMULACION/ERGONOMIA/I.O/ALGEBRA LINEAL",
    ]);
  });

  it("maps known raw names to canonical catalog titles", () => {
    const name = canonicalSubjectName("CALCULO DIFERENCIAL");
    expect(name).toBeTruthy();
    expect(normalizeSubjectKey(name!)).toBe(normalizeSubjectKey("Cálculo Diferencial"));
  });

  it("maps curated abbreviations to complete official titles", () => {
    expect(canonicalSubjectName("Esem")).toBe("Estructura Socioeconómica de México");
    expect(canonicalSubjectName("Coe")).toBe("Comunicación Oral y Escrita");
    expect(canonicalSubjectName("Introducción a la admi")).toBe("Introducción a la Administración");
    expect(canonicalSubjectName("Etica")).toBe("Ética");
    expect(canonicalSubjectName("Metodos Numericos")).toBe("Métodos Numéricos");
    expect(canonicalSubjectName("Calculo")).toBe("Cálculo");
    expect(canonicalSubjectName("Todas")).toBeNull();
    expect(canonicalSubjectName("Facultad de medicina")).toBeNull();
  });

  it("splits comma-joined subject lists", () => {
    expect(splitSubjectAliases("Esem, desarrollo humano")).toEqual([
      "Esem",
      "desarrollo humano",
    ]);
  });
});
