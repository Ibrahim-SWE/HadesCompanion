import { immutable, assets, prerendered } from "$app/manifest";
import { version } from "$app/env";

const worker = self as unknown as ServiceWorkerGlobalScope;
const prefix = "companion-offline-";
const cacheName = prefix + version;
const paths = new Set(
  [...immutable, ...assets, ...prerendered].map(
    ({ path }) => "/" + path.replace(/^\//, ""),
  ),
);

async function install() {
  const cache = await caches.open(cacheName);
  const queue = [...paths];
  const controller = new AbortController();
  // Bound concurrency so a phone never holds an entire game's assets in memory.
  async function download() {
    while (queue.length && !controller.signal.aborted) {
      const path = queue.pop()!;
      const response = await fetch(path, {
        cache: "reload",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Download failed for " + path);
      await cache.put(path, response);
    }
  }
  const tasks = Array.from({ length: 10 }, download);
  try {
    await Promise.all(tasks);
  } catch (error) {
    queue.length = 0;
    controller.abort();
    await Promise.allSettled(tasks);
    await caches.delete(cacheName);
    throw error;
  }
  // Allow existing tabs to finish using their version before activation clears its cache.
}

worker.addEventListener("install", (event) => event.waitUntil(install()));
worker.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName) {
          await caches.delete(key);
        }
      }
      await worker.clients.claim();
    })(),
  ),
);

worker.addEventListener("message", (event) => {
  if (event.data === "status") {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(cacheName);
        const keys = await cache.keys();
        event.source?.postMessage({
          offline: keys.length === paths.size && paths.size > 0,
        });
      })(),
    );
  }
});

worker.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== worker.location.origin) {
    return;
  }
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (!paths.has(path)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const hit = await cache.match(path);
      if (hit) return hit;
      try {
        const response = await fetch(event.request);
        if (response.ok) await cache.put(path, response.clone());
        return response;
      } catch {
        return new Response("Offline content unavailable.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })(),
  );
});
