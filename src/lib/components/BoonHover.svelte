<script lang="ts">
  import HoverTooltip from "./HoverTooltip.svelte";
  import { getBoonByName } from "#lib/boon-lookup.ts";
  import BoonDescriptionRich from "./BoonDescriptionRich.svelte";
  import BoonImgElemIcon from "./BoonImg_ElemIcon.svelte";
  import type { BoonData } from "#lib/types/hades2.ts";
  import type { Snippet } from "svelte";

  let {
    boon: boonProp,
    name,
    class: className = "",
    children,
  }: {
    boon?: BoonData;
    name?: string;
    class?: string;
    children: Snippet;
  } = $props();

  let resolvedBoon = $derived(
    boonProp ?? (name ? getBoonByName(name) : undefined),
  );

  let godLabel = $derived(
    resolvedBoon
      ? resolvedBoon.gods.length > 1
        ? resolvedBoon.gods.join(" · ")
        : resolvedBoon.gods[0]
      : "",
  );

  const triggerClass = $derived(
    "inline select-text cursor-help font-inherit text-inherit underline decoration-dotted decoration-accent/50 underline-offset-2 " +
      className,
  );
</script>

{#if resolvedBoon}
  <HoverTooltip
    idPrefix="boon-tooltip"
    width={260}
    height={160}
    as="button"
    class={triggerClass}
    panelClass="rounded-md border border-neutral-edge bg-well p-2.5 shadow-[0_4px_20px_rgba(0,0,0,0.8)]"
  >
    {@render children()}
    {#snippet content()}
      <div class="flex items-start gap-2">
        <BoonImgElemIcon boon={resolvedBoon} />
        <div class="min-w-0 flex-1">
          <span
            class="font-god mb-0.5 block text-balance text-xs uppercase tracking-wide text-accent"
          >
            {godLabel}
          </span>
          <p
            class="m-0 font-serif text-xs uppercase tracking-wide text-title leading-tight"
          >
            {resolvedBoon.name}
          </p>
          <p class="mt-1 font-sans text-[0.65rem] leading-snug text-copy">
            <BoonDescriptionRich
              parts={resolvedBoon.description_rich}
              imageClass="inline-block h-[1.2em] w-auto align-middle object-contain"
              rangeClass="font-mono text-[0.95em] font-semibold text-ink tabular-nums"
            />
          </p>
        </div>
      </div>
    {/snippet}
  </HoverTooltip>
{:else}
  <span class={className}>{@render children()}</span>
{/if}
