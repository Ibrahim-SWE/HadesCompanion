<script module lang="ts">
  let tooltipSeq = 0;
  function nextTooltipId() {
    tooltipSeq += 1;
    return `h1-boon-tooltip-${tooltipSeq}`;
  }
</script>

<script lang="ts">
  import { browser } from "$app/env";
  import { portal } from "#lib/actions/portal.ts";
  import BoonImg from "./BoonImg.svelte";
  import { boons, type Boon } from "./catalog.ts";
  import { isHiddenBoon } from "./spoilers.ts";
  import type { Attachment } from "svelte/attachments";
  import type { Snippet } from "svelte";

  type BoonEntry = Boon & { id: string };
  const boonByName = new Map(boons.map((b) => [b.name, b]));

  const tooltipId = nextTooltipId();

  let {
    boon: boonProp,
    name,
    spoilers = false,
    class: className = "",
    children,
  }: {
    boon?: BoonEntry;
    name?: string;
    spoilers?: boolean;
    class?: string;
    children: Snippet;
  } = $props();

  let trigger: HTMLElement | undefined = $state();
  let showPreview = $state(false);
  let previewTop = $state(0);
  let previewLeft = $state(0);

  let resolvedBoon = $derived.by(() => {
    const entry = boonProp ?? (name ? boonByName.get(name) : undefined);
    if (!entry) return undefined;
    if (!spoilers && isHiddenBoon(entry)) return undefined;
    return entry;
  });

  function rarityColorClass(valuesLength: number, index: number): string {
    if (valuesLength === 1) return "text-[#d6d1c2]";
    return (
      [
        "text-[#d6d1c2]",
        "text-[#70aaff]",
        "text-[#c988ff]",
        "text-[#ff6b78]",
      ][index] ?? "text-[#d6d1c2]"
    );
  }

  function updatePreviewPosition() {
    if (!trigger || !browser) return;

    const rect = trigger.getBoundingClientRect();
    const previewWidth = 280;
    const previewHeight = 148;
    const gap = 6;

    let top = rect.bottom + gap;
    if (top + previewHeight > window.innerHeight - 8) {
      top = Math.max(8, rect.top - previewHeight - gap);
    }

    let left = rect.left;
    if (left + previewWidth > window.innerWidth - 8) {
      left = window.innerWidth - previewWidth - 8;
    }
    left = Math.max(8, left);

    previewTop = top;
    previewLeft = left;
  }

  function openPreview() {
    if (!resolvedBoon) return;
    updatePreviewPosition();
    showPreview = true;
  }

  function closePreview() {
    showPreview = false;
  }

  function captureTrigger(): Attachment<HTMLElement> {
    return (element) => {
      trigger = element;
      return () => {
        trigger = undefined;
      };
    };
  }
</script>

{#if resolvedBoon}
  <span
    {@attach captureTrigger()}
    class="inline {className}"
    aria-describedby={showPreview ? tooltipId : undefined}
    role="presentation"
    onmouseenter={openPreview}
    onmouseleave={closePreview}
    onfocusin={openPreview}
    onfocusout={closePreview}
    onkeydown={(e) => {
      if (e.key === "Escape") closePreview();
    }}
  >
    {@render children()}
  </span>

  {#if showPreview && browser}
    <div
      {@attach portal}
      id={tooltipId}
      class="pointer-events-none fixed z-9999 w-[280px] rounded-md border border-[#6b4934] border-l-[3px] border-l-[#ffbe70] bg-linear-to-r from-[#1d1311] to-[#120c0b] p-2.5 shadow-[0_6px_24px_rgba(0,0,0,0.85)]"
      style="top: {previewTop}px; left: {previewLeft}px;"
      role="tooltip"
    >
      <div class="flex items-start gap-2.5">
        <BoonImg id={resolvedBoon.id} name={resolvedBoon.name} />
        <div class="min-w-0 flex-1">
          <div class="mb-0.5 flex flex-wrap items-center gap-1.5">
            <span
              class="truncate font-sans text-[0.6rem] uppercase tracking-widest text-[#ffbe70]"
            >
              {resolvedBoon.gods.join(" · ")}
            </span>
            <span
              class="rounded-sm border border-[#58352b] bg-[#1c1311] px-1 py-px font-sans text-[0.55rem] uppercase tracking-widest text-[#eed8ac]"
            >
              {resolvedBoon.kind}
            </span>
          </div>
          <p
            class="m-0 font-serif text-xs leading-tight uppercase tracking-wide text-[#ffdf96]"
          >
            {resolvedBoon.name}
          </p>
          <p class="mt-1 mb-0 font-sans text-[0.68rem] leading-snug text-[#d4bfac]">
            {resolvedBoon.effect}
          </p>
        </div>
      </div>

      {#if resolvedBoon.values.length}
        <div
          class="mt-2 flex flex-wrap items-center gap-x-1 gap-y-0.5 rounded border border-[#4a2e24] bg-[#170f0e] px-1.5 py-1"
        >
          {#if resolvedBoon.stat}
            <span
              class="mr-1 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-[#ffbe70]"
            >
              {resolvedBoon.stat}:
            </span>
          {/if}
          {#each resolvedBoon.values as value, i (i)}
            {#if i > 0}<span class="text-[0.65rem] text-[#58352b]">/</span>{/if}
            <span
              class="rounded bg-black px-1 py-px font-mono text-[0.65rem] font-bold {rarityColorClass(
                resolvedBoon.values.length,
                i,
              )}"
            >
              {value}
            </span>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
{:else}
  <span class={className}>{@render children()}</span>
{/if}
