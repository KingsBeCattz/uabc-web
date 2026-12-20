export const technicalStaffLabel = "Miembro del Staff";
export const technicalStaffPinLabel = "Fijado por un Miembro del Staff";
export const staffFeedPinDurationMs = 7 * 24 * 60 * 60 * 1000;

/** Admin / staff: feed pin, delete any post, delete any message. */
export function isTechnicalStaff(role: string | null | undefined) {
  return role === "admin" || role === "staff";
}

/** Mod and above can delete other people's direct messages. */
export function canModerateMessages(role: string | null | undefined) {
  return role === "mod" || isTechnicalStaff(role);
}

/** Mod / staff / admin can view and reply to support tickets. */
export function canManageTickets(role: string | null | undefined) {
  return canModerateMessages(role);
}

/** Profile badge for mod / staff / admin. */
export function showsStaffBadge(role: string | null | undefined) {
  return canModerateMessages(role);
}

export function staffPinUntil(from = Date.now()) {
  return new Date(from + staffFeedPinDurationMs).toISOString();
}
