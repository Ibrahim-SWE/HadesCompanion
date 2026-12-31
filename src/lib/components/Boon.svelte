<script lang="ts">
  import { slug, hasBoonGuide } from "#lib/reference.ts";
  import { resolve } from "$app/paths";
  import { boonTheme } from "#lib/boon-theme.ts";
  import { rarityColors } from "#lib/stat-colors.ts";
  import BoonImgElemIcon from "./BoonImg_ElemIcon.svelte";
  import BoonDescriptionRich from "./BoonDescriptionRich.svelte";
  import BoonPrerequisites from "./BoonPrerequisites.svelte";
  import {
    compactRarityValue,
    getBoonStyleType,
    getOrderedRarityEffects,
    isChaosBlessing,
  } from "#lib/boon-display.ts";
  import type { BoonData } from "#lib/types/hades2.ts";

  let {
    boon,
    onGodFilter,
  }: {
    boon: BoonData;
    onGodFilter?: (god: string) => void;
  } = $props();

  const boonColors: Record<string, string> = {
    ...rarityColors,
    duo: "text-accent",
    legendary: "text-gold",
    infusion: "text-magic",
  };

  let chaosBlessing = $derived(isChaosBlessing(boon));
  let effectsValues = $derived(
    chaosBlessing
      ? getOrderedRarityEffects(boon)
      : Object.entries(boon.rarities_effect).filter(
          (entry): entry is [string, string] => entry[1] !== null,
        ),
  );

  const theme = $derived(boonTheme("hades2", getBoonStyleType(boon)));

  let godLabel = $derived(
    boon.gods.length > 1 ? boon.gods.join(" · ") : boon.gods[0],
  );

  function handleGodFilter(god: string) {
    onGodFilter?.(god);
  }

  let chaosTypeLabel = $derived.by(() => {
    const chaosType = (boon.chaosType ?? "").trim().toLowerCase();
    return chaosType === "blessing" || chaosType === "curse" ? chaosType : null;
  });

  const chaosBadgeStyle = $derived(
    chaosTypeLabel ? boonTheme("hades2", chaosTypeLabel).badge : "",
  );

  function effectValueColor(rarity: string): string {
    return boonColors[rarity] ?? "text-magic";
  }
</script>

<article
  class="flex h-full flex-col gap-2 {theme.card} border border-l-[3px] rounded-md p-2.5 shadow-panel relative overflow-hidden transition-all group"
  style="border-left-color: {theme.accent};"
>
  <div
    class="absolute left-0 top-0 bottom-0 w-0.5 bg-linear-to-b {theme.stripe} to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"
  ></div>

  <div class="flex flex-1 items-start gap-2.5 z-10 relative min-w-0">
    <BoonImgElemIcon {boon} />

    <div class="flex-1 min-w-0">
      <span
        class="font-god text-xs uppercase tracking-wide text-accent block leading-tight mb-0.5 text-balance"
      >
        {#if onGodFilter}
          {#each boon.gods as god, i (god)}
            {#if i > 0}<span class="opacity-60"> · </span>{/if}
            <button
              type="button"
              class="hover:text-link-hover transition-colors hover:underline underline-offset-2"
              onclick={() => handleGodFilter(god)}
            >
              {god}
            </button>
          {/each}
        {:else}
          {godLabel}
        {/if}
      </span>
      <h2
        class="text-sm sm:text-base font-serif text-title uppercase tracking-wide m-0 drop-shadow-sm leading-tight"
      >
        {#if hasBoonGuide(boon.type)}<a
            class="hover:underline underline-offset-4 hover:text-link-hover"
            href={resolve("/[game]/[category]/[slug]", {
              game: "hades2",
              category: "boons",
              slug: slug(boon.name),
            })}
          >
            {boon.name}
          </a>{:else}{boon.name}{/if}
      </h2>
      <p class="text-xs text-copy font-sans leading-snug mt-1">
        <BoonDescriptionRich parts={boon.description_rich} />
      </p>
    </div>
  </div>

  {#if boon.type || chaosTypeLabel || boon.is_core || boon.deals_olympian_damage || effectsValues.length > 0 || boon.prerequisites}
    <div class="flex shrink-0 flex-col gap-1.5 z-10 relative">
    {#if boon.type || chaosTypeLabel || boon.is_core || boon.deals_olympian_damage}
      <div class="flex flex-wrap gap-1">
        {#if boon.type}
          <span
            class="text-[0.6rem] uppercase tracking-widest py-0.5 px-1.5 rounded-sm border {theme.badge}"
          >
            {boon.type}
          </span>
        {/if}
        {#if chaosTypeLabel}
          <span
            class="text-[0.6rem] uppercase tracking-widest py-0.5 px-1.5 rounded-sm border {chaosBadgeStyle}"
          >
            {chaosTypeLabel}
          </span>
        {/if}
        {#if boon.is_core}
          <span
            class="text-[0.6rem] uppercase tracking-widest py-0.5 px-1.5 rounded-sm border {theme.badge}"
          >
            Core
          </span>
        {/if}
        {#if boon.deals_olympian_damage}
          <span
            class="text-[0.6rem] uppercase tracking-widest py-0.5 px-1.5 rounded-sm border {theme.badge}"
            title="Olympian Damage"
          >
            Olympian DMG
          </span>
        {/if}
      </div>
    {/if}

    {#if effectsValues.length > 0}
      <div class="border rounded-md px-2 py-1.5 {theme.effect}">
        {#if boon.effect}
          <div class="flex items-center gap-1.5">
            <span class="{theme.label} text-[0.65rem]">▶</span>
            <span
              class="text-[0.65rem] uppercase tracking-widest font-sans font-semibold shrink-0 {theme.label}"
              >{boon.effect}</span
            >
          </div>
        {/if}
        <div
          class="flex flex-wrap items-center gap-x-1 gap-y-0.5 {boon.effect
            ? 'mt-1 pl-3.5'
            : ''}"
        >
          {#each effectsValues as [rarity, value], i (rarity)}
            {#if i > 0}<span class="{theme.divider}">/</span>{/if}
            <span
              class="stat-chip bg-black px-1 py-px rounded font-mono text-[0.7rem] font-bold leading-tight {effectValueColor(
                rarity,
              )}"
              title={value}
              >{chaosBlessing ? compactRarityValue(value) : value}</span
            >
          {/each}
        </div>
      </div>
    {/if}

    {#if boon.prerequisites}
      <BoonPrerequisites
        prerequisites={boon.prerequisites}
        containerClass={theme.effect}
        labelClass={theme.label}
      />
    {/if}
  </div>
  {/if}
</article>
