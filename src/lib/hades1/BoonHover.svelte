<script lang="ts">
  import HoverTooltip from "#lib/components/HoverTooltip.svelte";
  import { rankColor } from "#lib/stat-colors.ts";
  import BoonImg from "./BoonImg.svelte";
  import { boons, type Boon } from "./catalog.ts";
  import { isHiddenBoon } from "./spoilers.ts";
  import type { Snippet } from "svelte";

  type BoonEntry = Boon & { id: string };
  const boonByName = new Map(boons.map((b) => [b.name, b]));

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

  let resolvedBoon = $derived.by(() => {
    const entry = boonProp ?? (name ? boonByName.get(name) : undefined);
    if (!entry) return undefined;
    if (!spoilers && isHiddenBoon(entry)) return undefined;
    return entry;
  });
</script>

{#if resolvedBoon}
  <HoverTooltip
    idPrefix="h1-boon-tooltip"
    width={280}
    height={148}
    as="span"
    class={className}
    panelClass="rounded-md border border-edge-strong border-l-[3px] border-l-[#ffd15c] bg-linear-to-r from-card-start to-card-end p-2.5 shadow-[0_6px_24px_rgba(0,0,0,0.85)]"
  >
    {@render children()}
    {#snippet content()}
      <div class="flex items-start gap-2.5">
        <BoonImg id={resolvedBoon.id} name={resolvedBoon.name} />
        <div class="min-w-0 flex-1">
          <div class="mb-0.5 flex flex-wrap items-center gap-1.5">
            <span
              class="truncate font-sans text-[0.6rem] uppercase tracking-widest text-accent"
            >
              {resolvedBoon.gods.join(" · ")}
            </span>
            {#if resolvedBoon.kind !== "Other"}
              <span
                class="rounded-sm border border-frame bg-tag px-1 py-px font-sans text-[0.55rem] uppercase tracking-widest text-label"
              >
                {resolvedBoon.kind}
              </span>
            {/if}
          </div>
          <p
            class="m-0 font-serif text-xs leading-tight uppercase tracking-wide text-title"
          >
            {resolvedBoon.name}
          </p>
          <p class="mt-1 mb-0 font-sans text-[0.68rem] leading-snug text-copy">
            {resolvedBoon.effect}
          </p>
        </div>
      </div>

      {#if resolvedBoon.values.length}
        <div
          class="mt-2 flex flex-wrap items-center gap-x-1 gap-y-0.5 rounded border border-edge-muted bg-inset px-1.5 py-1"
        >
          {#if resolvedBoon.stat}
            <span
              class="mr-1 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-accent"
            >
              {resolvedBoon.stat}:
            </span>
          {/if}
          {#each resolvedBoon.values as value, i (i)}
            {#if i > 0}<span class="text-[0.65rem] text-[#591d2a]">/</span>{/if}
            <span
              class="rounded stat-chip bg-black px-1 py-px font-mono text-[0.65rem] font-bold {rankColor(i)}"
            >
              {value}
            </span>
          {/each}
        </div>
      {/if}
    {/snippet}
  </HoverTooltip>
{:else}
  <span class={className}>{@render children()}</span>
{/if}
