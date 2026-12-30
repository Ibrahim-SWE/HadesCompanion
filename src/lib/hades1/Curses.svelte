<script lang="ts">
  import { rankColor } from "#lib/stat-colors.ts";
  import { curseTheme } from "./curse-theme.ts";
  import { parseFragment } from "#lib/selection-url.ts";
  import { browser } from "$app/env";
  import { page } from "$app/state";
  import { resolve } from "$app/paths";
  import { boons, gods, mirror, type Boon } from "./catalog.ts";
  import { CORE_SLOTS } from "./plan.ts";
  import { isHiddenBoon } from "./spoilers.ts";
  import {
    EMPTY_H1_BOON_FILTER_STATE,
    serializeH1BoonFiltersToSearchParams,
  } from "./boons-filter-url.ts";
  import { loadHades1Asset } from "#lib/assets/hades1Assets.ts";
  import LazyEnhancedImg from "#lib/components/LazyEnhancedImg.svelte";
  import BoonHover from "./BoonHover.svelte";
  import BoonImg from "./BoonImg.svelte";

  let { spoilers }: { spoilers: boolean } = $props();

  type BoonEntry = Boon & { id: string };
  type CurseScope = "all" | "core" | "secondary";

  const SLOT_ORDER = ["Attack", "Special", "Cast", "Dash", "Call"];

  const privilegedStatus = mirror.find((m) => m.id === "privileged-status");

  let scope = $state<CurseScope>("all");

  const activeCurse = $derived(
    browser ? parseFragment(page.url.hash, "#curse-") : "",
  );

  $effect(() => {
    if (!browser || !activeCurse) return;
    const element = document.getElementById(`curse-${activeCurse}`);
    if (element) {
      setTimeout(() => {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
    }
  });

  const visibleBoons = $derived(
    boons.filter((b) => spoilers || !isHiddenBoon(b)),
  );

  const curseEntries = $derived.by(() => {
    return gods
      .filter((g) => Boolean(g.curse))
      .map((g) => {
        const curseName = g.curse;
        const needle = curseName.toLowerCase();
        const related = visibleBoons.filter(
          (b) =>
            b.gods.includes(g.name) &&
            `${b.name} ${b.effect} ${b.stat}`.toLowerCase().includes(needle),
        );
        const coreBoons = related
          .filter((b) => CORE_SLOTS.has(b.kind))
          .sort(
            (a, b) => SLOT_ORDER.indexOf(a.kind) - SLOT_ORDER.indexOf(b.kind),
          );
        const supportBoons = related.filter((b) => b.kind === "Other");
        const synergyBoons = related
          .filter((b) => b.kind === "Duo" || b.kind === "Legendary")
          .sort((a, b) => (a.kind === "Legendary" ? -1 : b.kind === "Legendary" ? 1 : 0));
        const activeSlots = SLOT_ORDER.filter((slot) =>
          coreBoons.some((b) => b.kind === slot),
        );
        const isCore = coreBoons.length > 0;
        const theme = curseTheme(curseName);

        return {
          god: g,
          curseName,
          theme,
          related,
          coreBoons,
          supportBoons,
          synergyBoons,
          activeSlots,
          isCore,
          primaryBoon: !isCore ? (supportBoons[0] ?? related[0] ?? null) : null,
        };
      });
  });

  const coreCount = $derived(curseEntries.filter((c) => c.isCore).length);
  const secondaryCount = $derived(curseEntries.filter((c) => !c.isCore).length);

  const filteredCurses = $derived(
    curseEntries.filter((c) => {
      if (scope === "core") return c.isCore;
      if (scope === "secondary") return !c.isCore;
      return true;
    }),
  );

  function curseBoonsQuery(godName: string, search: string): string {
    return serializeH1BoonFiltersToSearchParams({
      ...EMPTY_H1_BOON_FILTER_STATE,
      selectedGods: [godName],
      searchQuery: search,
    }).toString();
  }

  function pillClass(boon: BoonEntry, fallbackBorder: string): string {
    if (boon.kind === "Duo") {
      return "border-duo-edge bg-duo-badge text-duo-ink hover:border-[#5cf09d] hover:bg-duo-hover";
    }
    if (boon.kind === "Legendary") {
      return "border-legendary-outline bg-legendary-badge text-title hover:border-highlight-outline hover:bg-legendary-hover";
    }
    return `${fallbackBorder} bg-well-dark text-ink hover:border-edge-hover-soft hover:bg-chip-hover`;
  }

  function kindShort(boon: BoonEntry): string {
    if (boon.kind === "Duo") return "Duo";
    if (boon.kind === "Legendary") return "Leg";
    return boon.kind;
  }
</script>

<div class="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
  <div
    class="inline-flex flex-wrap items-center gap-1 font-sans"
    role="group"
    aria-label="Filter curses by boon tier"
  >
    {#each [
      ["all", `All (${curseEntries.length})`],
      ["core", `Core-slot (${coreCount})`],
      ["secondary", `Secondary (${secondaryCount})`],
    ] as [value, label] (value)}
      <button
        type="button"
        aria-pressed={scope === value}
        onclick={() => (scope = value as CurseScope)}
        class="cursor-pointer rounded-md border px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-widest transition-colors {scope ===
        value
          ? 'border-highlight-edge bg-selected text-title shadow-[inset_0_1px_0_rgba(255,209,92,0.18)]'
          : 'border-frame bg-well text-copy hover:border-edge-hover hover:text-link-hover'}"
      >
        {label}
      </button>
    {/each}
  </div>

  {#if privilegedStatus}
    <a
      href={resolve("/hades1/[section]", { section: "mirror" })}
      class="group inline-flex min-w-0 items-center gap-2 rounded-md border border-frame bg-well-dark px-2.5 py-1.5 font-sans text-xs transition-colors hover:border-edge-hover-soft hover:bg-inset-hover"
    >
      <span
        class="shrink-0 rounded-sm border border-selection-ring bg-notice-surface px-1.5 py-0.5 text-[0.58rem] font-semibold uppercase tracking-widest text-title"
      >
        Mirror
      </span>
      <span class="leading-snug text-copy">
        <strong class="font-semibold text-title">{privilegedStatus.name}:</strong>
        {privilegedStatus.effect}
      </span>
    </a>
  {/if}
</div>

<div class="grid w-full grid-cols-1 gap-2.5 md:grid-cols-2">
  {#each filteredCurses as entry (entry.curseName)}
    {const god = $derived(entry.god)}
    {const curseName = $derived(entry.curseName)}
    {const theme = $derived(entry.theme)}
    {const related = $derived(entry.related)}
    {const coreBoons = $derived(entry.coreBoons)}
    {const supportBoons = $derived(entry.supportBoons)}
    {const synergyBoons = $derived(entry.synergyBoons)}
    {const activeSlots = $derived(entry.activeSlots)}
    {const isCore = $derived(entry.isCore)}
    {const primaryBoon = $derived(entry.primaryBoon)}
    {const highlighted = $derived(curseName.toLowerCase() === activeCurse.toLowerCase())}
    <article
      id="curse-{curseName}"
      aria-current={highlighted ? "true" : undefined}
      class="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-edge-muted border-l-4 bg-linear-to-br from-well-start via-well-middle to-card-end p-3.5 shadow-[0_4px_18px_rgba(0,0,0,0.65)] transition-all sm:p-4 hover:border-(--curse-hover) {highlighted
        ? 'curse-highlighted z-10 scale-[1.01]'
        : ''}"
      style="border-left-color: {theme.accent}; --curse-glow: {theme.glow}; --curse-accent: {theme.accent}; --curse-hover: color-mix(in srgb, {theme.text} 70%, transparent);"
    >
      <div
        class="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full opacity-80 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
        style="background: radial-gradient(circle, {theme.glow} 0%, transparent 70%);"
        aria-hidden="true"
      ></div>

      <!-- Top row: Curse sigil + huge Curse title + compact God attribution pill -->
      <div class="relative z-10 flex items-start justify-between gap-2 sm:gap-3">
        <div class="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-overlay-deep shadow-[inset_0_0_12px_rgba(0,0,0,0.9),0_0_14px_var(--curse-glow)] sm:h-13 sm:w-13"
            style="border-color: {theme.accent}; color: {theme.text};"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              class="h-6 w-6 sm:h-8 sm:w-8"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              {#if curseName === "Weak"}
                <!-- Broken heart -->
                <path
                  d="M12 20.5 4.6 13.1a4.9 4.9 0 0 1 6.9-6.9L12 6.7l.5-.5a4.9 4.9 0 0 1 6.9 6.9Z"
                />
                <path d="M12 6.8 10.2 11l3 1.4-2 4.6" />
              {:else if curseName === "Doom"}
                <!-- Falling blade / impact -->
                <path d="M12 2.5v11.5" />
                <path d="M8.5 6.5h7" />
                <path d="M9.5 11.5 12 15l2.5-3.5" />
                <path d="M5 18.5c2-1.8 4.4-2.6 7-2.6s5 .8 7 2.6" />
                <circle cx="12" cy="19.5" r="1.4" fill="currentColor" stroke="none" />
              {:else if curseName === "Marked"}
                <!-- Hunter reticle -->
                <circle cx="12" cy="12" r="6.5" />
                <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" />
                <path d="M12 9.4 14.6 12 12 14.6 9.4 12Z" fill="currentColor" stroke="none" />
              {:else if curseName === "Exposed"}
                <!-- Radiant eye -->
                <path d="M2.5 12s3.8-6 9.5-6 9.5 6 9.5 6-3.8 6-9.5 6-9.5-6-9.5-6Z" />
                <circle cx="12" cy="12" r="2.7" />
                <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
              {:else if curseName === "Chill"}
                <!-- Frost crystal -->
                <path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8" />
                <path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />
                <path d="M5.4 10.6 7.9 9.5l-.4-2.8M18.6 13.4l-2.5 1.1.4 2.8" />
              {:else if curseName === "Hangover"}
                <!-- Overflowing goblet & droplet -->
                <path d="M7 5.5h10v3.5a5 5 0 0 1-10 0Z" />
                <path d="M12 14v5M8.5 19h7" />
                <circle cx="10.2" cy="3" r="0.9" fill="currentColor" stroke="none" />
                <circle cx="14.5" cy="2.6" r="1.2" fill="currentColor" stroke="none" />
                <path d="M16.8 9.2c1.4 1.6 1.7 3 .4 3.6" />
              {:else if curseName === "Ruptured"}
                <!-- Jagged sea-thorn wave -->
                <path d="M3 16.5c2-4 4-4 6 0s4 4 6 0 4-4 6 0" />
                <path d="M6.5 12.5 9 4.5l2.5 6.5L14 5.5l2 6" />
              {:else}
                <!-- Lightning bolt -->
                <path
                  d="M13.5 2.5 5.5 13h5.5l-1 8.5L18.5 11H13l.5-8.5Z"
                  fill="currentColor"
                  fill-opacity="0.18"
                />
              {/if}
            </svg>
          </div>

          <div class="min-w-0">
            <span
              class="mb-1 block font-sans text-[0.6rem] font-semibold uppercase tracking-[0.14em] sm:text-[0.62rem] sm:tracking-[0.16em]"
              style="color: {theme.soft};"
            >
              {isCore ? "Core-slot curse" : "Secondary curse"}<span class="hidden sm:inline"> · {theme.tagline}</span>
            </span>
            <h2
              class="curse-title m-0 font-serif text-[1.4rem] leading-none font-normal uppercase tracking-wide sm:text-[2.15rem] sm:tracking-wider"
              style="color: {theme.text};"
            >
              {curseName}
            </h2>
          </div>
        </div>

        <a
          href={resolve(`/hades1/[section]?god=${encodeURIComponent(god.name)}`, {
            section: "gods",
          })}
          class="relative z-10 inline-flex shrink-0 items-center gap-1 rounded-full border border-edge bg-overlay-strong py-0.5 pr-2 pl-0.5 font-sans text-[0.64rem] font-medium text-ink transition-colors hover:border-edge-hover-bold hover:text-link-hover sm:gap-1.5 sm:py-1 sm:pr-2.5 sm:pl-1 sm:text-[0.68rem]"
          title="View {god.name} on Gods page"
        >
          <div
            class="h-5 w-5 shrink-0 overflow-hidden rounded-full border border-edge-muted bg-surface sm:h-6 sm:w-6"
          >
            <LazyEnhancedImg
              load={() => loadHades1Asset("gods", god.id)}
              alt={god.name}
              class="h-full w-full object-cover object-top"
              placeholderClass="h-full w-full bg-surface"
              sizes="24px"
            />
          </div>
          <span class="font-god text-xs font-normal">{god.name}</span>
        </a>
      </div>

      <!-- Effect statement -->
      <p
        class="relative z-10 mt-3 mb-0 font-sans text-[0.95rem] leading-relaxed text-ink"
      >
        {god.effect}
      </p>

      <!-- Core-slot chips OR Secondary trigger boon spotlight -->
      <div class="relative z-10 mt-3 flex flex-1 flex-col gap-2.5">
        {#if isCore}
          {#if activeSlots.length}
            <div class="flex flex-wrap items-center gap-1.5 font-sans">
              <span
                class="mr-0.5 text-[0.58rem] font-semibold uppercase tracking-widest text-caption"
              >
                Slots
              </span>
              {#each activeSlots as slot (slot)}
                <span
                  class="curse-slot-pill rounded-sm border px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-widest"
                  style="border-color: color-mix(in oklab, {theme.accent} 45%, transparent); background: color-mix(in oklab, {theme.accent} 12%, transparent); color: {theme.soft};"
                >
                  {slot}
                </span>
              {/each}
            </div>
          {/if}

          <div class="space-y-2 border-t border-hairline pt-2.5">
            {#if coreBoons.length}
              <div>
                <p
                  class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-caption"
                >
                  Inflicted by
                </p>
                <div class="flex flex-wrap gap-1.5">
                  {#each coreBoons as boon (boon.id)}
                    <BoonHover {boon} {spoilers}>
                      <a
                        href={resolve(
                          `/hades1/[section]?q=${encodeURIComponent(boon.name)}`,
                          { section: "boons" },
                        )}
                        class="inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-sans text-xs transition-colors {pillClass(
                          boon,
                          theme.pillBorder,
                        )}"
                      >
                        <span class="font-medium">{boon.name}</span>
                        <span
                          class="text-[0.56rem] uppercase tracking-wider text-caption"
                        >
                          {kindShort(boon)}
                        </span>
                      </a>
                    </BoonHover>
                  {/each}
                </div>
              </div>
            {/if}

            {#if supportBoons.length || synergyBoons.length}
              <div>
                <p
                  class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-caption"
                >
                  Enhancers & synergies
                </p>
                <div class="flex flex-wrap gap-1.5">
                  {#each [...supportBoons, ...synergyBoons] as boon (boon.id)}
                    <BoonHover {boon} {spoilers}>
                      <a
                        href={resolve(
                          `/hades1/[section]?q=${encodeURIComponent(boon.name)}`,
                          { section: "boons" },
                        )}
                        class="inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-sans text-xs transition-colors {pillClass(
                          boon,
                          theme.pillBorder,
                        )}"
                      >
                        <span class="font-medium">{boon.name}</span>
                        {#if boon.kind === "Duo" || boon.kind === "Legendary"}
                          <span
                            class="text-[0.56rem] font-semibold uppercase tracking-wider opacity-85"
                          >
                            {kindShort(boon)}
                          </span>
                        {/if}
                      </a>
                    </BoonHover>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        {:else if primaryBoon}
          <!-- Single/secondary trigger spotlight card -->
          <div class="border-t border-hairline pt-2.5">
            <p
              class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-caption"
            >
              Triggered by
            </p>
            <BoonHover boon={primaryBoon} {spoilers} class="block">
              <a
                href={resolve(
                  `/hades1/[section]?q=${encodeURIComponent(primaryBoon.name)}`,
                  { section: "boons" },
                )}
                class="flex items-start gap-2.5 rounded-md border bg-overlay-soft p-2.5 transition-colors hover:border-edge-hover-bold hover:bg-row-hover {theme.pillBorder}"
              >
                <BoonImg id={primaryBoon.id} name={primaryBoon.name} />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span
                      class="font-serif text-sm uppercase tracking-wide text-title"
                    >
                      {primaryBoon.name}
                    </span>
                    {#if primaryBoon.kind !== "Other"}
                      <span
                        class="rounded-sm border border-edge bg-option px-1 py-px font-sans text-[0.55rem] uppercase tracking-widest text-copy"
                      >
                        {primaryBoon.kind}
                      </span>
                    {/if}
                  </div>
                  <p
                    class="mt-0.5 mb-0 font-sans text-xs leading-snug text-copy"
                  >
                    {primaryBoon.effect}
                  </p>
                  {#if primaryBoon.values.length}
                    <div
                      class="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5"
                    >
                      {#if primaryBoon.stat}
                        <span
                          class="mr-0.5 font-sans text-[0.58rem] font-semibold uppercase tracking-wider"
                          style="color: {theme.soft};"
                        >
                          {primaryBoon.stat}:
                        </span>
                      {/if}
                      {#each primaryBoon.values as value, i (i)}
                        {#if i > 0}
                          <span class="text-[0.65rem] text-[#591d2a]">/</span>
                        {/if}
                        <span
                          class="rounded stat-chip bg-black px-1 py-px font-mono text-[0.68rem] font-bold {rankColor(i, 'text-ink')}"
                        >
                          {value}
                        </span>
                      {/each}
                    </div>
                  {/if}
                </div>
              </a>
            </BoonHover>
          </div>

          {#if synergyBoons.length}
            <div>
              <p
                class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-caption"
              >
                Synergy boons
              </p>
              <div class="flex flex-wrap gap-1.5">
                {#each synergyBoons as boon (boon.id)}
                  <BoonHover {boon} {spoilers}>
                    <a
                      href={resolve(
                        `/hades1/[section]?q=${encodeURIComponent(boon.name)}`,
                        { section: "boons" },
                      )}
                      class="inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-sans text-xs transition-colors {pillClass(
                        boon,
                        theme.pillBorder,
                      )}"
                    >
                      <span class="font-medium">{boon.name}</span>
                      <span
                        class="text-[0.56rem] font-semibold uppercase tracking-wider opacity-85"
                      >
                        {kindShort(boon)}
                      </span>
                      {#if boon.values.length === 1}
                        <span class="font-mono text-[0.65rem] text-ink">
                          {boon.values[0]}
                        </span>
                      {/if}
                    </a>
                  </BoonHover>
                {/each}
              </div>
            </div>
          {/if}
        {/if}
      </div>

      <!-- Footer CTA -->
      <div
        class="relative z-10 mt-3.5 flex items-center justify-between gap-2 border-t border-divider pt-2.5 font-sans"
      >
        <span class="text-[0.65rem] uppercase tracking-widest text-caption">
          {related.length}
          {related.length === 1 ? "boon" : "boons"}
          {#if synergyBoons.length}
            · {synergyBoons.length}
            {synergyBoons.length === 1 ? "synergy" : "synergies"}
          {/if}
        </span>
        <a
          href={resolve(
            `/hades1/[section]?${curseBoonsQuery(god.name, curseName)}`,
            { section: "boons" },
          )}
          class="curse-cta inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-widest transition-colors"
          style="border-color: color-mix(in oklab, {theme.accent} 60%, transparent); background: color-mix(in oklab, {theme.accent} 14%, transparent); color: {theme.soft};"
        >
          <span class="hidden sm:inline">Browse </span>{curseName} boons →
        </a>
      </div>
    </article>
  {/each}
</div>

<style>
  .curse-title {
    text-shadow: 0 0 18px var(--curse-glow);
  }
  .curse-highlighted {
    animation: h1-curse-pulse 2s ease-in-out infinite;
  }

  @keyframes h1-curse-pulse {
    0%,
    100% {
      box-shadow:
        0 0 0 2px var(--curse-accent),
        0 0 24px var(--curse-glow);
    }
    50% {
      box-shadow:
        0 0 0 3px var(--curse-accent),
        0 0 34px var(--curse-glow);
    }
  }
</style>
