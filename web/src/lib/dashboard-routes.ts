export const dashboardSections = {
  feed: "feed",
  marketplace: "marketplace",
  profesores: "ranking",
  comida: "restaurantes",
  horarios: "mis-horarios",
  notificaciones: "notificaciones",
  ajustes: "ajustes",
  perfil: "perfil",
  soporte: "soporte",
} as const;

export type DashboardSection = keyof typeof dashboardSections;
export type DashboardRoute =
  | { kind: "section"; section: DashboardSection }
  | { kind: "post"; id: string }
  | { kind: "user"; id: string }
  | { kind: "professor"; id: string };

export function dashboardSectionPath(section: DashboardSection): string {
  return `/dashboard/${dashboardSections[section]}`;
}

export function dashboardRoutePath(route: DashboardRoute): string {
  if (route.kind === "section") return dashboardSectionPath(route.section);
  const collection = { post: "posts", user: "usuarios", professor: "profesores" }[route.kind];
  return `/dashboard/${collection}/${encodeURIComponent(route.id)}`;
}

export function publicPostPath(number: number): string {
  return `/status/${number}`;
}

export function publicProfilePath(handle: string): string {
  return `/profile/${encodeURIComponent(handle)}`;
}

// The catalog has no database ID. A numeric fingerprint keeps its URLs stable
// when new professors are added or the ranking order changes.
export function professorNumber(key: string): string {
  let hash = BigInt("14695981039346656037");
  for (const byte of new TextEncoder().encode(key.normalize("NFC"))) {
    hash = (hash ^ BigInt(byte)) * BigInt("1099511628211") & BigInt("0xffffffffffffffff");
  }
  return String(hash % BigInt("1000000000000"));
}

export function publicProfessorPath(key: string): string {
  return `/profesor/${professorNumber(key)}`;
}

export function parseDashboardPath(pathname: string): DashboardRoute | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "dashboard") return null;
  if (parts.length === 1) return { kind: "section", section: "feed" };
  if (parts.length === 2) {
    const section = (Object.keys(dashboardSections) as DashboardSection[])
      .find((key) => dashboardSections[key] === parts[1]);
    return section ? { kind: "section", section } : null;
  }
  if (parts.length !== 3) return null;
  const kind = { posts: "post", usuarios: "user", profesores: "professor" }[parts[1] as "posts" | "usuarios" | "profesores"] as DashboardRoute["kind"] | undefined;
  if (!kind) return null;
  try {
    const id = decodeURIComponent(parts[2]);
    return id && !id.includes("/") && id.length <= 160
      ? { kind, id } as DashboardRoute : null;
  } catch {
    return null;
  }
}
