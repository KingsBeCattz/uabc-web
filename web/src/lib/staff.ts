export const technicalStaffLabel = "Member of Technical Staff";
export const technicalStaffPinLabel = "Pinned by a Member of Technical Staff";
export const staffFeedPinDurationMs = 7 * 24 * 60 * 60 * 1000;

export function isTechnicalStaff(role: string | null | undefined) {
  return role === "admin" || role === "staff";
}

export function staffPinUntil(from = Date.now()) {
  return new Date(from + staffFeedPinDurationMs).toISOString();
}
