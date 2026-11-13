import academicOffer from "@/data/uabc-academic-offer.json";

export type AcademicSelection = { campus: string; faculty: string; career: string };

export const academicOptions: AcademicSelection[] = academicOffer.options;
export const academicSource = academicOffer.source;

export function isValidAcademicSelection(selection: AcademicSelection) {
  return academicOptions.some((option) => option.campus === selection.campus
    && option.faculty === selection.faculty && option.career === selection.career);
}
