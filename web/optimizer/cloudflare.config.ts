import { defineConfig, defineContainer, defineWorker, exports } from "cf/config";

const optimizer = defineContainer({
  name: "uabc-optimizer",
  schedulingPolicy: "durable-object",
  images: {
    base: { reference: "registry.cloudflare.com/5807b60399ca352c55a1780d3b5b8ec9/uabc-optimizer@sha256:a5d4b6fb2e23af455bff9168ecd00401ecb6bd9eddc3394de3ee7b95c2417654" },
  },
});

export default defineConfig({
  accountId: "5807b60399ca352c55a1780d3b5b8ec9",
  containers: [optimizer],
  worker: defineWorker({
    name: "uabc-optimizer",
    entrypoint: "./index.ts",
    compatibilityDate: "2026-12-16",
    workersDev: false,
    observability: { enabled: true },
    exports: {
      Optimizer: exports.durableObject({ storage: "sqlite", container: optimizer }),
    },
  }),
});
