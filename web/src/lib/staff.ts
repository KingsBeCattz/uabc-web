export const technicalStaffLabel = "Miembro del Staff Técnico";
export const technicalStaffPinLabel = "Fijado por un Miembro del Staff Técnico";
export const staffFeedPinDurationMs = 7 * 24 * 60 * 60 * 1000;

export function isTechnicalStaff(role: string | null | undefined) {
  return role === "admin" || role === "staff";
}

export function staffPinUntil(from = Date.now()) {
  return new Date(from + staffFeedPinDurationMs).toISOString();
}
