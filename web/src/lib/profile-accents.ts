export const profileAccentPalette = [
  { hex: "#00723f", dark: "#8ad4a7", label: "Verde UABC" },
  { hex: "#ca4944", dark: "#f0a39e", label: "Rojo" },
  { hex: "#dd7c32", dark: "#f0b878", label: "Naranja" },
  { hex: "#b48b24", dark: "#e0c56a", label: "Mostaza" },
  { hex: "#26789b", dark: "#7eb8d4", label: "Azul" },
  { hex: "#7a5aa3", dark: "#b89ad4", label: "Morado" },
  { hex: "#ce6495", dark: "#e8a0c0", label: "Rosa" },
] as const;

const paletteHex = new Set<string>(profileAccentPalette.map((entry) => entry.hex));
const darkByBase = new Map<string, string>(profileAccentPalette.map((entry) => [entry.hex, entry.dark]));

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
  return [...profileAccentPalette, { hex, dark: darkProfileAccent(hex), label: "Tu color" }];
}

function parseHex(hex: string) {
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  };
}

function toHex({ r, g, b }: { r: number; g: number; b: number }) {
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

/** Lift a custom accent so it stays readable on dark surfaces. */
function liftForDarkBackground(hex: string) {
  const { r, g, b } = parseHex(hex);
  const mix = 0.42;
  return toHex({
    r: r + (255 - r) * mix,
    g: g + (255 - g) * mix,
    b: b + (255 - b) * mix,
  });
}

export function darkProfileAccent(value: string | null | undefined) {
  const hex = normalizeProfileAccent(value);
  return darkByBase.get(hex) ?? liftForDarkBackground(hex);
}

type AccentKind = "post" | "profile" | "dm" | "dm-mine";

/** Light + dark CSS vars; dark theme swaps via dark.css. */
export function accentCssVars(kind: AccentKind, value: string | null | undefined): Record<string, string> {
  const base = normalizeProfileAccent(value);
  const dark = darkProfileAccent(base);
  if (kind === "post") {
    return { "--post-accent-base": base, "--post-accent-dark": dark, "--post-accent": base };
  }
  if (kind === "profile") {
    return { "--profile-accent-base": base, "--profile-accent-dark": dark, "--profile-accent": base };
  }
  if (kind === "dm-mine") {
    return { "--dm-mine-accent-base": base, "--dm-mine-accent-dark": dark, "--dm-mine-accent": base };
  }
  return { "--dm-accent-base": base, "--dm-accent-dark": dark, "--dm-accent": base };
}
