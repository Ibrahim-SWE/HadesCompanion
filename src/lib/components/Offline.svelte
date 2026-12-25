<script lang="ts">
  import { onMount } from "svelte";
  import { dev } from "$app/env";
  let info = $state("");
  onMount(() => {
    if (dev || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    function status(e: MessageEvent) {
      if (typeof e.data?.offline === "boolean")
        info = e.data.offline ? "Offline ready" : "Incomplete download";
    }
    async function prepare() {
      info = "Preparing offline…";
      try {
        const registration = await sw.register("/service-worker.js", {
          updateViaCache: "none",
        });
        const monitor = () => {
          const update = registration.installing;
          update?.addEventListener("statechange", () => {
            if (update.state === "redundant" && !registration.active)
              info = "Offline unavailable";
          });
        };
        monitor();
        registration.addEventListener("updatefound", monitor);
        (await sw.ready).active?.postMessage("status");
      } catch {
        info = "Offline unavailable";
      }
    }
    sw.addEventListener("message", status);
    window.addEventListener("appinstalled", prepare);
    if (
      matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && navigator.standalone)
    )
      void prepare();
    else sw.controller?.postMessage("status");
    return () => {
      window.removeEventListener("appinstalled", prepare);
      sw.removeEventListener("message", status);
    };
  });
</script>

{#if info}<span role="status">{info}</span>{/if}

<style>
  span {
    font-size: 0.72rem;
    color: #d6bc7b;
    text-align: center;
  }
  @media (max-width: 520px) {
    span {
      max-width: 68px;
      font-size: 0.66rem;
    }
  }
</style>
