import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  accountId: "5807b60399ca352c55a1780d3b5b8ec9",
  worker: {
    name: "uabc-status-monitor",
    entrypoint,
    compatibilityDate: "2026-12-17",
    triggers: [triggers.scheduled({ schedule: "*/10 * * * *" })],
    env: {
      DB: bindings.d1({ name: "uabc-app", id: "221b53b8-f13f-4923-bc2c-971bf7f5b47a" }),
      OPTIMIZER: bindings.worker({ worker: "uabc-optimizer" }),
      STATUS_SECRET: bindings.secret(),
    },
  },
});
