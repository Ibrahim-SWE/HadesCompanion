import { bindings, defineConfig } from "cf/config";

const preview =
  process.env.WORKERS_CI === "1" && process.env.WORKERS_CI_BRANCH === "hades1";

export default defineConfig({
  worker: {
    name: preview ? "hadescompanion-preview" : "hadescompanion-staging",
    compatibilityDate: "2026-05-01",
    compatibilityFlags: ["nodejs_als"],
    env: preview
      ? {}
      : {
          DB: bindings.d1({ name: "hadescompanion-staging" }),
          ART: bindings.r2({ name: "hadescompanion-art-staging" }),
          BACKUPS: bindings.r2({ name: "hadescompanion-backups-staging" }),
        },
  },
});
