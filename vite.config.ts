import adapter from "@sveltejs/adapter-cloudflare";
import tailwindcss from "@tailwindcss/vite";
import { enhancedImages } from "@sveltejs/enhanced-img";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

const usePolling = process.env.VITE_USE_POLLING === "true";

export default defineConfig({
  plugins: [
    tailwindcss(),
    enhancedImages(),
    sveltekit({
      serviceWorker: { register: false },
      adapter: adapter({ remoteBindings: false }),
    }),
  ],
  server: {
    watch: usePolling
      ? {
          usePolling: true,
          interval: 500,
        }
      : undefined,
  },
});
