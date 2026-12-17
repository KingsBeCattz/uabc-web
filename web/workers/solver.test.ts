import { expect, it } from "vitest";
import { runSolver } from "./solver";

it("rejects conflicts, vetoed teachers and lost controls and respects pinned groups", async () => {
  const option = (id: string, inicio: string, fin: string) => ({
    id, clave: id[0], teachers: [id], controls: [id], sessions: [{ dia: "lunes" as const, inicio, fin }],
  });
  const request = {
    courses: [
      { clave: "a", materia: "A", bundles: [option("a1", "09:00", "10:00")] },
      { clave: "b", materia: "B", bundles: [
        option("b1", "09:30", "10:30"), option("b2", "10:00", "11:00"),
        option("b3", "11:00", "12:00"), option("b4", "12:00", "13:00"),
      ] },
    ],
    preferences: { start: "07:00", end: "14:00", blockedDay: "ninguno" as const,
      freeStart: "10:00", freeEnd: "11:00", requireFreeBlock: false },
    mode: "desde-cero", confirmed: {}, previous: {}, lostControls: ["b4"],
    teacherPreferences: { b: { preferred: [], vetoed: ["b3"] } },
  };
  const { plans } = JSON.parse(await runSolver(request));
  expect(plans).toHaveLength(1);
  expect(plans[0]).toMatchObject({ bundleIds: ["a1", "b2"], gapMinutes: 0, campusMinutes: 120 });
  expect(JSON.parse(await runSolver({ ...request, confirmed: { b: "b1" } })).plans).toEqual([]);
  request.preferences.requireFreeBlock = true;
  expect(JSON.parse(await runSolver(request)).plans).toEqual([]);
});

it("uses teacher order to rank equal schedules", async () => {
  const bundle = (id: string, teacher: string) => ({ id, clave: "a", teachers: [teacher], controls: [id], sessions: [{ dia: "lunes" as const, inicio: "09:00", fin: "10:00" }] });
  const request = {
    courses: [{ clave: "a", materia: "A", bundles: [bundle("a1", "A"), bundle("a2", "B")] }],
    preferences: { start: "08:00", end: "12:00", blockedDay: "ninguno" as const, freeStart: "10:00", freeEnd: "11:00", requireFreeBlock: false },
    mode: "desde-cero", confirmed: {}, previous: {}, lostControls: [],
    teacherPreferences: { a: { preferred: ["B", "A"], vetoed: [] as string[] } },
  };
  expect(JSON.parse(await runSolver(request)).plans[0].bundleIds).toEqual(["a2"]);
  request.teacherPreferences.a.preferred = ["A", "B"];
  expect(JSON.parse(await runSolver(request)).plans[0].bundleIds).toEqual(["a1"]);
});
