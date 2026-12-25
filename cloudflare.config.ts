import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "hadescompanion-staging",
    compatibilityDate: "2026-05-01",
    compatibilityFlags: ["nodejs_als"],
    env: {
      DB: bindings.d1({ name: "hadescompanion-staging" }),
      ART: bindings.r2({ name: "hadescompanion-art-staging" }),
      BACKUPS: bindings.r2({ name: "hadescompanion-backups-staging" }),
    },
  },
});
