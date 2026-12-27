<script lang="ts">
  import {
    loadHades1Asset,
    type Hades1AssetCategory,
  } from "#lib/assets/hades1Assets.ts";
  import type { Picture } from "@sveltejs/enhanced-img";

  let {
    category,
    id,
    alt,
    sizeClass = "h-14 w-14 sm:h-16 sm:w-16",
    fit = "contain",
    positionClass = "object-center",
    bgClass = "bg-[#070506]",
    borderClass = "border border-[#591d2a]/80",
    paddingClass = "p-1",
    sizes = "96px",
  }: {
    category: Hades1AssetCategory;
    id: string;
    alt: string;
    sizeClass?: string;
    fit?: "cover" | "contain";
    positionClass?: string;
    bgClass?: string;
    borderClass?: string;
    paddingClass?: string;
    sizes?: string;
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

    const currentCategory = category;
    const currentId = id;
    let cancelled = false;

    loadHades1Asset(currentCategory, currentId)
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

<div bind:this={container} class="relative shrink-0">
  <div
    class="relative overflow-hidden rounded-lg {sizeClass} {bgClass} {borderClass} shadow-[0_0_15px_rgba(0,0,0,0.75)]"
  >
    {#if image}
      <enhanced:img
        src={image}
        {alt}
        class="h-full w-full {paddingClass} {fit === 'cover'
          ? 'object-cover'
          : 'object-contain'} {positionClass}"
        {sizes}
        loading="eager"
        decoding="async"
      />
    {:else}
      <div
        class="h-full w-full animate-pulse bg-[#120b0f]"
        aria-hidden="true"
      ></div>
    {/if}
    <div
      class="pointer-events-none absolute inset-0 rounded-lg shadow-[inset_0_0_10px_rgba(0,0,0,0.65)]"
    ></div>
  </div>
</div>
