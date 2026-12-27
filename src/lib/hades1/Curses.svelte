<script lang="ts">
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

  type CurseTheme = {
    accent: string;
    text: string;
    soft: string;
    glow: string;
    borderHover: string;
    badgeBg: string;
    pillBorder: string;
    tagline: string;
  };

  const CURSE_THEMES: Record<string, CurseTheme> = {
    Weak: {
      accent: "light-dark(#b01c68, #e0489a)",
      text: "light-dark(#9a1358, #ff85c0)",
      soft: "light-dark(#7c1048, #ffc2e0)",
      glow: "light-dark(rgba(176,28,104,0.14), rgba(224,72,154,0.18))",
      borderHover: "hover:border-[#ff85c0]/70",
      badgeBg: "bg-[#220715]",
      pillBorder: "border-[#6e1b44]",
      tagline: "Enemy damage reduction",
    },
    Doom: {
      accent: "light-dark(#a81827, #e63946)",
      text: "light-dark(#941220, #ff6b78)",
      soft: "light-dark(#750e19, #ffc2c8)",
      glow: "light-dark(rgba(168,24,39,0.14), rgba(230,57,70,0.2))",
      borderHover: "hover:border-[#ff6b78]/70",
      badgeBg: "bg-[#24080b]",
      pillBorder: "border-[#6e1c24]",
      tagline: "Delayed burst damage",
    },
    Marked: {
      accent: "light-dark(#157a42, #2ecc71)",
      text: "light-dark(#0e6334, #5cf09d)",
      soft: "light-dark(#0c522b, #b8f7d3)",
      glow: "light-dark(rgba(21,122,66,0.14), rgba(46,204,113,0.16))",
      borderHover: "hover:border-[#5cf09d]/70",
      badgeBg: "bg-[#071c10]",
      pillBorder: "border-[#1b5e38]",
      tagline: "Critical hit setup",
    },
    Exposed: {
      accent: "light-dark(#9c6b00, #f2b705)",
      text: "light-dark(#7d5400, #ffe184)",
      soft: "light-dark(#664400, #fff0bf)",
      glow: "light-dark(rgba(156,107,0,0.14), rgba(242,183,5,0.17))",
      borderHover: "hover:border-[#ffe184]/70",
      badgeBg: "bg-[#211703]",
      pillBorder: "border-[#73550d]",
      tagline: "Backstab amplification",
    },
    Chill: {
      accent: "light-dark(#0b6fa4, #38bdf8)",
      text: "light-dark(#085985, #7dd3fc)",
      soft: "light-dark(#07496e, #cceeff)",
      glow: "light-dark(rgba(11,111,164,0.14), rgba(56,189,248,0.18))",
      borderHover: "hover:border-[#7dd3fc]/70",
      badgeBg: "bg-[#061824]",
      pillBorder: "border-[#165273]",
      tagline: "Stacking slow & shatter",
    },
    Hangover: {
      accent: "light-dark(#6b21a8, #a855f7)",
      text: "light-dark(#581c87, #d09bff)",
      soft: "light-dark(#481670, #ebd6ff)",
      glow: "light-dark(rgba(107,33,168,0.14), rgba(168,85,247,0.18))",
      borderHover: "hover:border-[#d09bff]/70",
      badgeBg: "bg-[#160726]",
      pillBorder: "border-[#4d2078]",
      tagline: "Stacking damage over time",
    },
    Ruptured: {
      accent: "light-dark(#0f766e, #14b8a6)",
      text: "light-dark(#0d5c56, #5eead4)",
      soft: "light-dark(#0a4d48, #bef7ee)",
      glow: "light-dark(rgba(15,118,110,0.14), rgba(20,184,166,0.17))",
      borderHover: "hover:border-[#5eead4]/70",
      badgeBg: "bg-[#061c1a]",
      pillBorder: "border-[#165c54]",
      tagline: "Knockback movement hazard",
    },
    Jolted: {
      accent: "light-dark(#8a6100, #eab308)",
      text: "light-dark(#735000, #fde047)",
      soft: "light-dark(#5f4200, #fef3a8)",
      glow: "light-dark(rgba(138,97,0,0.14), rgba(234,179,8,0.18))",
      borderHover: "hover:border-[#fde047]/70",
      badgeBg: "bg-[#211a03]",
      pillBorder: "border-[#6e560d]",
      tagline: "Attack retaliation burst",
    },
  };

  const DEFAULT_THEME: CurseTheme = {
    accent: "light-dark(#a81827, #e63946)",
    text: "light-dark(#941220, #ff6b78)",
    soft: "light-dark(#750e19, #ffc2c8)",
    glow: "light-dark(rgba(168,24,39,0.14), rgba(230,57,70,0.18))",
    borderHover: "hover:border-[#ff6b78]/70",
    badgeBg: "bg-[#1f090e]",
    pillBorder: "border-[#591d2a]",
    tagline: "Olympian status curse",
  };

  const SLOT_ORDER = ["Attack", "Special", "Cast", "Dash", "Call"];

  const privilegedStatus = mirror.find((m) => m.id === "privileged-status");

  let scope = $state<CurseScope>("all");

  const activeCurse = $derived(
    browser ? decodeURIComponent(page.url.hash).replace(/^#curse-/, "") : "",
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
        const theme = CURSE_THEMES[curseName] ?? DEFAULT_THEME;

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

  function rarityColorClass(valuesLength: number, index: number): string {
    if (valuesLength === 1) return "text-[#f5ede0]";
    return (
      [
        "text-[#f5ede0]",
        "text-[#4da6ff]",
        "text-[#c76dff]",
        "text-[#ff4757]",
      ][index] ?? "text-[#f5ede0]"
    );
  }

  function pillClass(boon: BoonEntry, fallbackBorder: string): string {
    if (boon.kind === "Duo") {
      return "border-[#2ecc71]/60 bg-[#081a10] text-[#7df7b4] hover:border-[#5cf09d] hover:bg-[#0d2919]";
    }
    if (boon.kind === "Legendary") {
      return "border-[#f2b705]/65 bg-[#1e1504] text-[#ffe184] hover:border-[#ffe184] hover:bg-[#2d2006]";
    }
    return `${fallbackBorder} bg-[#0b0709] text-[#f5ede0] hover:border-[#ffd15c]/60 hover:bg-[#1a1014]`;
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
          ? 'border-[#ffd15c]/80 bg-[#4a0e1b] text-[#ffe184] shadow-[inset_0_1px_0_rgba(255,209,92,0.18)]'
          : 'border-[#591d2a] bg-[#0c070a] text-[#dcd0bf] hover:border-[#ffd15c]/50 hover:text-[#ffe184]'}"
      >
        {label}
      </button>
    {/each}
  </div>

  {#if privilegedStatus}
    <a
      href={resolve("/hades1/[section]", { section: "mirror" })}
      class="group inline-flex min-w-0 items-center gap-2 rounded-md border border-[#591d2a] bg-[#0b0709] px-2.5 py-1.5 font-sans text-xs transition-colors hover:border-[#ffd15c]/60 hover:bg-[#1c0b12]"
    >
      <span
        class="shrink-0 rounded-sm border border-[#ffd15c]/45 bg-[#2a0c16] px-1.5 py-0.5 text-[0.58rem] font-semibold uppercase tracking-widest text-[#ffe184]"
      >
        Mirror
      </span>
      <span class="leading-snug text-[#dcd0bf]">
        <strong class="font-semibold text-[#ffe184]">{privilegedStatus.name}:</strong>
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
      class="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-[#3d141f] border-l-4 bg-linear-to-br from-[#130b0f] via-[#0b0709] to-[#060406] p-3.5 shadow-[0_4px_18px_rgba(0,0,0,0.65)] transition-all sm:p-4 {theme.borderHover} {highlighted
        ? 'curse-highlighted z-10 scale-[1.01]'
        : ''}"
      style="border-left-color: {theme.accent}; --curse-glow: {theme.glow}; --curse-accent: {theme.accent};"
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
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-black/85 shadow-[inset_0_0_12px_rgba(0,0,0,0.9),0_0_14px_var(--curse-glow)] sm:h-13 sm:w-13"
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
              class="m-0 font-serif text-[1.4rem] leading-none font-normal uppercase tracking-wide sm:text-[2.15rem] sm:tracking-wider"
              style="color: {theme.text}; text-shadow: 0 0 18px {theme.glow};"
            >
              {curseName}
            </h2>
          </div>
        </div>

        <a
          href={resolve(`/hades1/[section]?god=${encodeURIComponent(god.name)}`, {
            section: "gods",
          })}
          class="relative z-10 inline-flex shrink-0 items-center gap-1 rounded-full border border-[#4a1723] bg-black/75 py-0.5 pr-2 pl-0.5 font-sans text-[0.64rem] font-medium text-[#f5ede0] transition-colors hover:border-[#ffd15c]/65 hover:text-[#ffe184] sm:gap-1.5 sm:py-1 sm:pr-2.5 sm:pl-1 sm:text-[0.68rem]"
          title="View {god.name} on Gods page"
        >
          <div
            class="h-5 w-5 shrink-0 overflow-hidden rounded-full border border-[#3d141f] bg-[#120b0f] sm:h-6 sm:w-6"
          >
            <LazyEnhancedImg
              load={() => loadHades1Asset("gods", god.id)}
              alt={god.name}
              class="h-full w-full object-cover object-top"
              placeholderClass="h-full w-full bg-[#120b0f]"
              sizes="24px"
            />
          </div>
          <span>{god.name}</span>
        </a>
      </div>

      <!-- Effect statement -->
      <p
        class="relative z-10 mt-3 mb-0 font-sans text-[0.95rem] leading-relaxed text-[#f5ede0]"
      >
        {god.effect}
      </p>

      <!-- Core-slot chips OR Secondary trigger boon spotlight -->
      <div class="relative z-10 mt-3 flex flex-1 flex-col gap-2.5">
        {#if isCore}
          {#if activeSlots.length}
            <div class="flex flex-wrap items-center gap-1.5 font-sans">
              <span
                class="mr-0.5 text-[0.58rem] font-semibold uppercase tracking-widest text-[#b5a395]"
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

          <div class="space-y-2 border-t border-white/8 pt-2.5">
            {#if coreBoons.length}
              <div>
                <p
                  class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-[#b5a395]"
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
                          class="text-[0.56rem] uppercase tracking-wider text-[#b5a395]"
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
                  class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-[#b5a395]"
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
          <div class="border-t border-white/8 pt-2.5">
            <p
              class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-[#b5a395]"
            >
              Triggered by
            </p>
            <BoonHover boon={primaryBoon} {spoilers} class="block">
              <a
                href={resolve(
                  `/hades1/[section]?q=${encodeURIComponent(primaryBoon.name)}`,
                  { section: "boons" },
                )}
                class="flex items-start gap-2.5 rounded-md border bg-black/55 p-2.5 transition-colors hover:border-[#ffd15c]/65 hover:bg-[#140d11] {theme.pillBorder}"
              >
                <BoonImg id={primaryBoon.id} name={primaryBoon.name} />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span
                      class="font-serif text-sm uppercase tracking-wide text-[#ffe184]"
                    >
                      {primaryBoon.name}
                    </span>
                    <span
                      class="rounded-sm border border-[#4a1723] bg-[#140b0e] px-1 py-px font-sans text-[0.55rem] uppercase tracking-widest text-[#dcd0bf]"
                    >
                      {primaryBoon.kind}
                    </span>
                  </div>
                  <p
                    class="mt-0.5 mb-0 font-sans text-xs leading-snug text-[#dcd0bf]"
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
                          class="rounded bg-black px-1 py-px font-mono text-[0.68rem] font-bold {rarityColorClass(
                            primaryBoon.values.length,
                            i,
                          )}"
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
                class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-[#b5a395]"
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
                        <span class="font-mono text-[0.65rem] text-[#f5ede0]">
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
        class="relative z-10 mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 font-sans"
      >
        <span class="text-[0.65rem] uppercase tracking-widest text-[#b5a395]">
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
