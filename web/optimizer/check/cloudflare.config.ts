import { defineConfig, defineWorker, bindings } from "cf/config";
export default defineConfig({
  accountId: "5807b60399ca352c55a1780d3b5b8ec9",
  worker: defineWorker({
    name: "uabc-optimizer-check",
    compatibilityDate: "2026-12-16",
    entrypoint: "./index.ts",
    workersDev: false,
    env: { OPTIMIZER: bindings.worker({worker:"uabc-optimizer",dev:{remote:true}}) },
  }),
});
