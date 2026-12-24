import { bindings, defineConfig, defineWorker, triggers } from "cf/config";
import { createWorkersResponseStoreServiceBindingConfig } from "@vinext/cloudflare/cache/config";

const responseStore = await createWorkersResponseStoreServiceBindingConfig({
  worker: {
    name: "uabc-app-response-store",
    compatibilityDate: "2026-12-16",
  },
  bucket: "uabc-app-response-store-cache-bodies",
});

export const responseStoreServiceBinding = responseStore.serviceBindingWorker;

export default defineConfig({
  accountId: "5807b60399ca352c55a1780d3b5b8ec9",
  worker: defineWorker({
    ...responseStore.applicationWorker,
    name: "uabc-app",
    domains: ["uabc.app", "www.uabc.app"],
    triggers: [
      triggers.fetch({ pattern: "admin.uabc.app/*", zone: "uabc.app" }),
    ],
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-16",
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ...responseStore.applicationWorker.env,
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      OPTIMIZER: bindings.worker({ worker: "uabc-optimizer" }),
      OTP_LIMIT: bindings.rateLimit({ namespace: "1001", simple: { limit: 3, period: 60 } }),
      LOGIN_LIMIT: bindings.rateLimit({ namespace: "1002", simple: { limit: 20, period: 60 } }),
      EMAIL: bindings.sendEmail({}),
      DISCORD_CLIENT_SECRET: bindings.secret(),
      CIMA_HEARTBEAT_SECRET: bindings.secret(),
      DB: bindings.d1({ name: "uabc-app", id: "221b53b8-f13f-4923-bc2c-971bf7f5b47a" }),
      MEDIA: bindings.r2({ name: "uabc-app-media" }),
    },
  }),
});
