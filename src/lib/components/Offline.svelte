<script lang="ts">
  import { onMount } from "svelte";
  import { dev } from "$app/env";
  let info = $state("");
  onMount(() => {
    if (dev || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    let disposed = false;
    const cleanups: (() => void)[] = [];

    function status(e: MessageEvent) {
      if (typeof e.data?.offline === "boolean") {
        info = e.data.offline ? "Offline ready" : "Incomplete download";
      }
    }

    function requestStatus() {
      sw.controller?.postMessage("status");
    }

    function watchWorker(worker: ServiceWorker | null, hasActive: boolean) {
      if (!worker) return;
      const onState = () => {
        if (disposed) return;
        if (worker.state === "activated") {
          worker.postMessage("status");
        } else if (worker.state === "redundant" && !hasActive) {
          info = "Offline unavailable";
        }
      };
      worker.addEventListener("statechange", onState);
      cleanups.push(() => worker.removeEventListener("statechange", onState));
    }

    async function prepare() {
      info = "Preparing offline…";
      try {
        const registration = await sw.register("/service-worker.js", {
          updateViaCache: "none",
        });
        if (disposed) return;
        const onUpdateFound = () => {
          watchWorker(registration.installing, Boolean(registration.active));
        };
        watchWorker(registration.installing, Boolean(registration.active));
        registration.addEventListener("updatefound", onUpdateFound);
        cleanups.push(() =>
          registration.removeEventListener("updatefound", onUpdateFound),
        );
        if (registration.active) {
          registration.active.postMessage("status");
        }
      } catch {
        if (!disposed) info = "Offline unavailable";
      }
    }

    sw.addEventListener("message", status);
    sw.addEventListener("controllerchange", requestStatus);
    window.addEventListener("appinstalled", prepare);
    if (
      matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && Boolean(navigator.standalone))
    ) {
      void prepare();
    } else {
      requestStatus();
    }

    return () => {
      disposed = true;
      window.removeEventListener("appinstalled", prepare);
      sw.removeEventListener("message", status);
      sw.removeEventListener("controllerchange", requestStatus);
      for (const fn of cleanups) fn();
    };
  });
</script>

{#if info}<span class="offline-status" role="status">{info}</span>{/if}

<style>
  .offline-status {
    font-size: 0.72rem;
    color: #d6bc7b;
    text-align: center;
    white-space: nowrap;
  }
  @media (max-width: 520px) {
    .offline-status {
      font-size: 0.65rem;
      white-space: normal;
      line-height: 1.15;
    }
  }
</style>
