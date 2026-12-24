"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar, Card, Chip, Input, Table, Typography } from "@heroui/react";

type Totals = { users: number; sessions: number; online: number; places: number };
type DayPoint = { day: string; count: number };
type CampusPoint = { campus: string; count: number };
type UserRow = {
  id: string;
  name: string;
  handle: string | null;
  email: string;
  campus: string | null;
  faculty: string | null;
  role: string | null;
  created_at: string;
  last_active_at: string | null;
};

function formatDay(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  return date.toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
}

function timeAgo(value: string | null) {
  if (!value) return "Sin actividad";
  const delta = Date.now() - new Date(value).getTime();
  const minutes = Math.round(delta / 60000);
  if (minutes < 2) return "Ahora";
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `Hace ${days} d`;
}

function SignupChart({ points }: { points: DayPoint[] }) {
  const width = 640;
  const height = 280;
  const pad = { top: 16, right: 12, bottom: 28, left: 28 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(1, ...points.map((point) => point.count));
  const coords = points.map((point, index) => {
    const x = pad.left + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW);
    const y = pad.top + innerH - (point.count / max) * innerH;
    return `${x},${y}`;
  });
  const area = `${pad.left},${pad.top + innerH} ${coords.join(" ")} ${pad.left + innerW},${pad.top + innerH}`;
  return <svg className="admin-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Altas de los últimos 14 días">
    <polyline fill="none" stroke="#dce5df" strokeWidth="1" points={`${pad.left},${pad.top + innerH} ${pad.left + innerW},${pad.top + innerH}`} />
    <polygon fill="#d9eee1" points={area} />
    <polyline fill="none" stroke="#00723f" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={coords.join(" ")} />
    {points.filter((_, index) => index % 2 === 0).map((point, index) => {
      const x = pad.left + (points.length === 1 ? innerW / 2 : ((index * 2) / (points.length - 1)) * innerW);
      return <text key={point.day} x={x} y={height - 8} textAnchor="middle" fill="#5e6b62" fontSize="11">{formatDay(point.day)}</text>;
    })}
  </svg>;
}

export function AdminDashboard() {
  const [totals, setTotals] = useState<Totals | null>(null);
  const [signups, setSignups] = useState<DayPoint[]>([]);
  const [campuses, setCampuses] = useState<CampusPoint[]>([]);
  const [recent, setRecent] = useState<UserRow[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/admin/stats", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "No se pudo cargar el panel.");
        setTotals(payload.totals);
        setSignups(payload.signups);
        setCampuses(payload.campuses);
        setRecent(payload.recent);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo cargar el panel."));
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return recent;
    return recent.filter((row) => [row.name, row.handle, row.email, row.campus, row.faculty].some((value) => value?.toLowerCase().includes(needle)));
  }, [query, recent]);
  const maxCampus = Math.max(1, ...campuses.map((item) => item.count));

  return <>
    <header className="admin-header">
      <div>
        <Typography type="h1">Actividad</Typography>
        <p>Quién entra, cuántas cuentas hay y cómo se reparte el campus.</p>
      </div>
    </header>
    {error ? <p className="admin-error" role="alert">{error}</p> : null}
    <section className="admin-stats">
      {[
        ["Usuarios", totals?.users],
        ["Sesiones abiertas", totals?.sessions],
        ["En línea", totals?.online],
        ["Lugares agregados", totals?.places],
      ].map(([label, value]) => <Card key={String(label)} className="admin-stat">
        <span>{label}</span>
        <strong>{value ?? "—"}</strong>
      </Card>)}
    </section>
    <section className="admin-grid">
      <Card className="admin-panel">
        <h2>Altas, últimos 14 días</h2>
        {signups.some((point) => point.count > 0) ? <SignupChart points={signups} /> : <div className="admin-chart-empty">Todavía no hay altas en esta ventana.</div>}
      </Card>
      <Card className="admin-panel">
        <h2>Por campus</h2>
        {campuses.length ? <div className="admin-bars">
          {campuses.map((item) => <div className="admin-bar" key={item.campus}>
            <span>{item.campus}</span>
            <span className="admin-bar-track"><i style={{ width: `${Math.max(6, (item.count / maxCampus) * 100)}%` }} /></span>
            <span>{item.count}</span>
          </div>)}
        </div> : <div className="admin-chart-empty">Sin datos de campus.</div>}
      </Card>
    </section>
    <Card className="admin-panel admin-users">
      <h2>Quién se ha metido</h2>
      <Input aria-label="Buscar usuarios" placeholder="Buscar por nombre, correo o campus" value={query} onChange={(event) => setQuery(event.target.value)} />
      {filtered.length ? <Table>
        <Table.ScrollContainer>
          <Table.Content aria-label="Usuarios recientes">
            <Table.Header>
              <Table.Column isRowHeader>Persona</Table.Column>
              <Table.Column>Campus</Table.Column>
              <Table.Column>Rol</Table.Column>
              <Table.Column>Actividad</Table.Column>
            </Table.Header>
            <Table.Body>
              {filtered.map((row) => <Table.Row id={row.id} key={row.id}>
                <Table.Cell>
                  <div className="admin-user">
                    <Avatar size="sm"><Avatar.Fallback>{row.name.slice(0, 1)}</Avatar.Fallback></Avatar>
                    <span>
                      <strong>{row.name}</strong>
                      <small>{row.handle ? `@${row.handle}` : row.email}</small>
                    </span>
                  </div>
                </Table.Cell>
                <Table.Cell>{row.campus ?? "—"}</Table.Cell>
                <Table.Cell><Chip size="sm" variant="soft">{row.role && row.role !== "user" ? row.role : "estudiante"}</Chip></Table.Cell>
                <Table.Cell>{timeAgo(row.last_active_at)}</Table.Cell>
              </Table.Row>)}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table> : <div className="admin-table-empty">Nadie coincide con esa búsqueda.</div>}
    </Card>
  </>;
}
