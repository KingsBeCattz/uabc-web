"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar, Card, Chip, Input, Table, Typography } from "@heroui/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  XAxis,
  YAxis,
} from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

type Totals = { users: number; sessions: number; online: number; places: number };
type DayPoint = { day: string; count: number };
type NamedPoint = { name: string; count: number };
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
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
}

function timeAgo(value: string | null) {
  if (!value) return "Sin actividad";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 2) return "Ahora";
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  return `Hace ${Math.round(hours / 24)} d`;
}

function roleLabel(role: string | null) {
  if (!role || role === "user") return "estudiante";
  return role;
}

const trendConfig = {
  altas: { label: "Altas", color: "var(--chart-1)" },
  activos: { label: "Activos", color: "var(--chart-2)" },
} satisfies ChartConfig;

const campusConfig = {
  count: { label: "Cuentas", color: "var(--chart-1)" },
} satisfies ChartConfig;

const facultyConfig = {
  cuentas: { label: "Cuentas", color: "var(--chart-1)" },
} satisfies ChartConfig;

const onlineConfig = {
  value: { label: "Personas", color: "var(--chart-1)" },
} satisfies ChartConfig;

const roleColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export function AdminDashboard() {
  const [totals, setTotals] = useState<Totals | null>(null);
  const [signups, setSignups] = useState<DayPoint[]>([]);
  const [activity, setActivity] = useState<DayPoint[]>([]);
  const [campuses, setCampuses] = useState<NamedPoint[]>([]);
  const [roles, setRoles] = useState<NamedPoint[]>([]);
  const [faculties, setFaculties] = useState<NamedPoint[]>([]);
  const [recent, setRecent] = useState<UserRow[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/admin/stats", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "No se pudo cargar el panel.");
        setTotals(payload.totals);
        setSignups(payload.signups ?? []);
        setActivity(payload.activity ?? []);
        setCampuses(payload.campuses ?? []);
        setRoles(payload.roles ?? []);
        setFaculties(payload.faculties ?? []);
        setRecent(payload.recent ?? []);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo cargar el panel."));
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return recent;
    return recent.filter((row) => [row.name, row.handle, row.email, row.campus, row.faculty].some((value) => value?.toLowerCase().includes(needle)));
  }, [query, recent]);

  const trend = signups.map((point, index) => ({
    day: formatDay(point.day),
    altas: point.count,
    activos: activity[index]?.count ?? 0,
  }));
  const campusBars = campuses.map((item) => ({ campus: item.name, count: item.count }));
  const roleConfig = Object.fromEntries(
    roles.map((item, index) => [roleLabel(item.name), { label: roleLabel(item.name), color: roleColors[index % roleColors.length] }]),
  ) as ChartConfig;
  const roleSlices = roles.map((item, index) => ({
    name: roleLabel(item.name),
    value: item.count,
    fill: roleColors[index % roleColors.length],
  }));
  const facultyRadar = faculties.map((item) => ({
    facultad: item.name.length > 18 ? `${item.name.slice(0, 16)}…` : item.name,
    cuentas: item.count,
  }));
  const onlineShare = totals ? Math.round((totals.online / Math.max(1, totals.users)) * 100) : 0;
  const radial = totals ? [
    { name: "En línea", value: totals.online, fill: "var(--chart-1)" },
    { name: "Fuera", value: Math.max(0, totals.users - totals.online), fill: "var(--chart-5)" },
  ] : [];
  const hasTrend = trend.some((point) => point.altas > 0 || point.activos > 0);

  return <>
    <header className="admin-header">
      <div>
        <Typography type="h1">Actividad</Typography>
        <p>Cuentas, campus y quién entra a UABC.app</p>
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
        <h2>Altas y gente activa, 14 días</h2>
        {hasTrend ? <ChartContainer config={trendConfig} className="h-[320px] w-full">
          <ComposedChart accessibilityLayer data={trend}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Area dataKey="altas" type="monotone" fill="var(--color-altas)" fillOpacity={0.22} stroke="var(--color-altas)" strokeWidth={2} />
            <Line dataKey="activos" type="monotone" stroke="var(--color-activos)" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ChartContainer> : <div className="admin-chart-empty">Todavía no hay altas en esta ventana</div>}
      </Card>
      <div className="admin-stack">
        <Card className="admin-panel">
          <h2>Quién está en línea</h2>
          {totals && totals.users > 0 ? <>
            <ChartContainer config={onlineConfig} className="h-[180px] w-full">
              <RadialBarChart data={radial} innerRadius={48} outerRadius={80} startAngle={90} endAngle={-270}>
                <RadialBar dataKey="value" background cornerRadius={8} />
                <ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} />
              </RadialBarChart>
            </ChartContainer>
            <p className="admin-chart-caption"><b>{onlineShare}%</b> de las cuentas con actividad reciente</p>
          </> : <div className="admin-chart-empty">Sin cuentas todavía</div>}
        </Card>
        <Card className="admin-panel">
          <h2>Roles</h2>
          {roleSlices.some((item) => item.value > 0) ? <ChartContainer config={roleConfig} className="h-[180px] w-full">
            <PieChart>
              <Pie data={roleSlices} dataKey="value" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={3} stroke="none">
                {roleSlices.map((item) => <Cell key={item.name} fill={item.fill} />)}
              </Pie>
              <ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} />
            </PieChart>
          </ChartContainer> : <div className="admin-chart-empty">Sin roles</div>}
        </Card>
      </div>
    </section>
    <section className="admin-grid admin-grid-even">
      <Card className="admin-panel">
        <h2>Por campus</h2>
        {campusBars.length ? <ChartContainer config={campusConfig} className="h-[280px] w-full">
          <BarChart accessibilityLayer data={campusBars} layout="vertical">
            <CartesianGrid horizontal={false} />
            <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="campus" width={96} tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent hideLabel />} />
            <Bar dataKey="count" fill="var(--color-count)" radius={[0, 6, 6, 0]} maxBarSize={18} />
          </BarChart>
        </ChartContainer> : <div className="admin-chart-empty">Sin datos de campus</div>}
      </Card>
      <Card className="admin-panel">
        <h2>Facultades</h2>
        {facultyRadar.length ? <ChartContainer config={facultyConfig} className="h-[280px] w-full">
          <RadarChart data={facultyRadar} cx="50%" cy="50%" outerRadius="72%">
            <PolarGrid />
            <PolarAngleAxis dataKey="facultad" tick={{ fontSize: 10, fill: "#737373" }} />
            <PolarRadiusAxis tick={false} axisLine={false} />
            <Radar dataKey="cuentas" fill="var(--color-cuentas)" fillOpacity={0.18} stroke="var(--color-cuentas)" />
            <ChartTooltip content={<ChartTooltipContent />} />
          </RadarChart>
        </ChartContainer> : <div className="admin-chart-empty">Sin facultades</div>}
      </Card>
    </section>
    <section className="admin-grid admin-grid-even">
      <Card className="admin-panel">
        <h2>Altas</h2>
        {hasTrend ? <ChartContainer config={trendConfig} className="h-[220px] w-full">
          <AreaChart accessibilityLayer data={trend}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Area dataKey="altas" type="monotone" fill="var(--color-altas)" fillOpacity={0.22} stroke="var(--color-altas)" strokeWidth={2} />
          </AreaChart>
        </ChartContainer> : <div className="admin-chart-empty">Sin altas</div>}
      </Card>
      <Card className="admin-panel">
        <h2>Activos</h2>
        {hasTrend ? <ChartContainer config={trendConfig} className="h-[220px] w-full">
          <LineChart accessibilityLayer data={trend}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Line dataKey="activos" type="monotone" stroke="var(--color-activos)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartContainer> : <div className="admin-chart-empty">Sin actividad</div>}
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
                <Table.Cell><Chip size="sm" variant="soft">{roleLabel(row.role)}</Chip></Table.Cell>
                <Table.Cell>{timeAgo(row.last_active_at)}</Table.Cell>
              </Table.Row>)}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table> : <div className="admin-table-empty">Nadie coincide con esa búsqueda</div>}
    </Card>
  </>;
}
