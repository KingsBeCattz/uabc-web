export const profileAccentPalette = [
  { hex: "#00723f", label: "Verde UABC" },
  { hex: "#ca4944", label: "Rojo" },
  { hex: "#dd7c32", label: "Naranja" },
  { hex: "#b48b24", label: "Mostaza" },
  { hex: "#26789b", label: "Azul" },
  { hex: "#7a5aa3", label: "Morado" },
  { hex: "#ce6495", label: "Rosa" },
] as const;

const paletteHex = new Set<string>(profileAccentPalette.map((entry) => entry.hex));

export function isProfileAccent(value: string | null | undefined): value is string {
  return Boolean(value && /^#[0-9a-fA-F]{6}$/.test(value));
}

export function normalizeProfileAccent(value: string | null | undefined) {
  return isProfileAccent(value) ? value.toLowerCase() : profileAccentPalette[0].hex;
}

/** Curated palette plus the user's current color when it is not already listed. */
export function accentChoicesFor(current: string | null | undefined) {
  const hex = isProfileAccent(current) ? current.toLowerCase() : null;
  if (!hex || paletteHex.has(hex)) return [...profileAccentPalette];
  return [...profileAccentPalette, { hex, label: "Tu color" }];
}
