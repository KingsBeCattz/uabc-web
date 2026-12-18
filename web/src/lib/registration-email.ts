const reservedDomains = new Set(["example.com", "example.net", "example.org"]);
const reservedSuffixes = [".invalid", ".example", ".test", ".localhost", ".local"];

export function registrationEmailError(input: string): string | null {
  const email = input.trim().toLowerCase();
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Escribe un correo válido.";
  const domain = email.slice(email.lastIndexOf("@") + 1);
  const labels = domain.split(".");
  if (labels.some(label => !label || label.length > 63 || label.startsWith("-") || label.endsWith("-") || !/^[a-z0-9-]+$/.test(label))) return "Revisa el dominio de tu correo.";
  if (reservedDomains.has(domain) || reservedSuffixes.some(suffix => domain.endsWith(suffix))) return "Usa un correo real al que puedas recibir el código.";
  return null;
}
