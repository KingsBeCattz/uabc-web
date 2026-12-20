export const registrationEmailDomain = "uabc.edu.mx";

const localPartPattern = /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?$/;

export function registrationEmailFromLocal(local: string) {
  return `${local.trim().toLowerCase()}@${registrationEmailDomain}`;
}

/** Keep only the mailbox name; if a full address is pasted, take the part before @. */
export function sanitizeRegistrationLocal(input: string) {
  const value = input.trim();
  const local = value.includes("@") ? value.slice(0, value.indexOf("@")) : value;
  return local.replace(/[^a-zA-Z0-9._+-]/g, "").slice(0, 64);
}

export function registrationEmailError(input: string): string | null {
  const email = input.trim().toLowerCase();
  const suffix = `@${registrationEmailDomain}`;
  if (!email.endsWith(suffix)) return "Usa tu correo institucional @uabc.edu.mx.";
  const local = email.slice(0, -suffix.length);
  if (!local || local.length > 64 || !localPartPattern.test(local) || local.includes("..")) {
    return "Escribe solo la parte de tu correo antes de @uabc.edu.mx.";
  }
  return null;
}
