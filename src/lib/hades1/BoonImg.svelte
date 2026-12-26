<script lang="ts">
  import { loadHades1BoonImage } from "#lib/assets/hades1BoonImages.ts";
  import type { Picture } from "@sveltejs/enhanced-img";

  let {
    id,
    name,
  }: {
    id: string;
    name: string;
  } = $props();

  let image = $state<Picture | null>(null);
  let shouldLoad = $state(false);
  let container: HTMLDivElement | undefined = $state();

  function isInViewport(node: HTMLElement): boolean {
    const rect = node.getBoundingClientRect();
    return (
      rect.bottom >= 0 &&
      rect.top <= window.innerHeight &&
      rect.right >= 0 &&
      rect.left <= window.innerWidth
    );
  }

  $effect(() => {
    if (!container) return;

    if (isInViewport(container)) {
      shouldLoad = true;
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          shouldLoad = true;
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(container);
    return () => observer.disconnect();
  });

  $effect(() => {
    if (!shouldLoad) return;

    const currentId = id;
    let cancelled = false;

    loadHades1BoonImage(currentId)
      .then((picture) => {
        if (!cancelled) image = picture;
      })
      .catch(() => {
        if (!cancelled) image = null;
      });

    return () => {
      cancelled = true;
    };
  });
</script>

<div bind:this={container} class="relative shrink-0 pt-1.5 pr-1.5">
  <div class="relative h-14 w-14 sm:h-16 sm:w-16">
    <div
      class="absolute inset-0 overflow-hidden rounded-lg bg-black shadow-[0_0_15px_rgba(0,0,0,0.8)]"
    >
      {#if image}
        <enhanced:img
          src={image}
          alt="{name} Boon Image"
          class="h-full w-full object-cover object-top"
          sizes="64px"
          loading="eager"
          decoding="async"
        />
      {:else}
        <div
          class="h-full w-full animate-pulse bg-[#211917]"
          aria-hidden="true"
        ></div>
      {/if}
      <div
        class="pointer-events-none absolute inset-0 rounded-lg shadow-[inset_0_0_10px_rgba(0,0,0,0.8)]"
      ></div>
    </div>
  </div>
</div>
