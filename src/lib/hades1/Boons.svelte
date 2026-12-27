<script lang="ts">
  import { browser } from "$app/env";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import { SITE_ORIGIN } from "#lib/seo.ts";
  import BoonImg from "./BoonImg.svelte";
  import BoonHover from "./BoonHover.svelte";
  import { boons, reverse, type Boon } from "./catalog.ts";
  import { H1_BOON_GODS, H1_BOON_TYPES } from "./boons-filter-registry.ts";
  import {
    buildH1BoonFilterReplaceHref,
    buildH1ShareSummary,
    buildH1ShareUrl,
    h1BoonFilterUrlMatchesState,
    parseH1BoonFiltersFromSearchParams,
    type H1BoonFilterState,
  } from "./boons-filter-url.ts";
  import { CORE_SLOTS, boonConflict, type Plan } from "./plan.ts";
  import { isHiddenBoon, isHiddenRef, maskRef } from "./spoilers.ts";

  let {
    plan = $bindable(),
    spoilers,
  }: {
    plan: Plan;
    spoilers: boolean;
  } = $props();

  let selectedGods: string[] = $state([]);
  let selectedTypes: string[] = $state([]);
  let coreFilter: boolean | null = $state(null);
  let duoFilter: boolean | null = $state(null);
  let legendaryFilter: boolean | null = $state(null);
  let castFilter: boolean | null = $state(null);
  let flareFilter: boolean | null = $state(null);
  let searchQuery = $state("");
  let urlSyncSearchQuery = $state("");
  let syncingFromUrl = false;
  let syncingToUrl = false;
  let searchDebounceTimer: ReturnType<typeof setTimeout> | undefined;

  let shareOpen = $state(false);
  let linkCopied = $state(false);
  let copyError = $state(false);

  const visibleBoons = $derived(
    boons.filter((b) => spoilers || !isHiddenBoon(b)),
  );

  function getFilterState(search = urlSyncSearchQuery): H1BoonFilterState {
    return {
      selectedGods,
      selectedTypes,
      coreFilter,
      duoFilter,
      legendaryFilter,
      castFilter,
      flareFilter,
      searchQuery: search,
    };
  }

  function applyFilterState(state: H1BoonFilterState) {
    selectedGods = state.selectedGods;
    selectedTypes = state.selectedTypes;
    coreFilter = state.coreFilter;
    duoFilter = state.duoFilter;
    legendaryFilter = state.legendaryFilter;
    castFilter = state.castFilter;
    flareFilter = state.flareFilter;
    searchQuery = state.searchQuery;
    urlSyncSearchQuery = state.searchQuery;
  }

  function isBoonsPath(pathname: string): boolean {
    return pathname === "/hades1/boons" || pathname.endsWith("/hades1/boons");
  }

  function hydrateFromPageUrl() {
    if (!browser || syncingToUrl) return;
    const location = new URL(window.location.href);
    if (!isBoonsPath(location.pathname)) return;

    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = undefined;
    }

    syncingFromUrl = true;
    applyFilterState(parseH1BoonFiltersFromSearchParams(location.searchParams));
    syncingFromUrl = false;
  }

  $effect(() => {
    if (!browser || syncingToUrl) return;
    void page.url.pathname;
    void page.url.search;
    hydrateFromPageUrl();
  });

  onMount(() => {
    hydrateFromPageUrl();

    const onPopState = () => {
      queueMicrotask(() => {
        if (isBoonsPath(window.location.pathname)) {
          hydrateFromPageUrl();
        }
      });
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  });

  function pushFiltersToUrl() {
    if (!browser || syncingFromUrl || syncingToUrl) return;
    const state = getFilterState();
    const location = new URL(window.location.href);
    if (!isBoonsPath(location.pathname)) return;
    if (h1BoonFilterUrlMatchesState(state, location)) return;

    syncingToUrl = true;
    const href = buildH1BoonFilterReplaceHref(state, "/hades1/boons");
    const search = href.includes("?") ? href.slice(href.indexOf("?")) : "";
    replaceState(
      resolve(
        search
          ? `/hades1/[section]${search as `?${string}`}`
          : "/hades1/[section]",
        { section: "boons" },
      ),
      {},
    );
    syncingToUrl = false;
  }

  function syncSearchNow() {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = undefined;
    }
    urlSyncSearchQuery = searchQuery;
  }

  $effect(() => {
    if (!browser) return;

    const query = searchQuery;
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      urlSyncSearchQuery = query;
      searchDebounceTimer = undefined;
      if (!syncingFromUrl) pushFiltersToUrl();
    }, 300);

    return () => {
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = undefined;
      }
    };
  });

  function commitFilterChange(mutate: () => void) {
    syncSearchNow();
    mutate();
    pushFiltersToUrl();
  }

  function cycleTriState(
    current: boolean | null,
    set: (value: boolean | null) => void,
  ) {
    commitFilterChange(() =>
      set(current === null ? true : current === true ? false : null),
    );
  }

  function setGodFilter(god: string) {
    commitFilterChange(() => {
      selectedGods = god ? [god] : [];
    });
  }

  function setTypeFilter(type: string) {
    commitFilterChange(() => {
      selectedTypes = type ? [type] : [];
    });
  }

  function clearFilters() {
    commitFilterChange(() => {
      selectedGods = [];
      selectedTypes = [];
      coreFilter = null;
      duoFilter = null;
      legendaryFilter = null;
      castFilter = null;
      flareFilter = null;
      searchQuery = "";
    });
    shareOpen = false;
  }

  function getToggleStyles(state: boolean | null): string {
    if (state === true) {
      return "border-[#ffd15c]/70 bg-[#4a0e1b] text-[#ffe184] shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]";
    }
    if (state === false) {
      return "border-[#b82d6f] bg-[#220715] text-[#c4b3a3] line-through opacity-75 hover:border-[#e0489a]";
    }
    return "border-[#7d2536] bg-[#120b0f] text-[#dcd0bf] hover:border-[#ffd15c]/50";
  }

  function clickOutside(handler: () => void) {
    return (node: HTMLElement) => {
      const handleClick = (event: MouseEvent) => {
        if (!node.contains(event.target as Node)) handler();
      };
      document.addEventListener("click", handleClick, true);
      return () => document.removeEventListener("click", handleClick, true);
    };
  }

  function getLiveShareState(): H1BoonFilterState {
    return getFilterState(searchQuery);
  }

  async function copyShareLink() {
    copyError = false;
    try {
      await navigator.clipboard.writeText(
        buildH1ShareUrl(getLiveShareState(), SITE_ORIGIN),
      );
      linkCopied = true;
      shareOpen = false;
      setTimeout(() => {
        linkCopied = false;
      }, 2000);
    } catch {
      copyError = true;
      setTimeout(() => {
        copyError = false;
      }, 3000);
    }
  }

  function shareOn(target: "reddit" | "x") {
    const state = getLiveShareState();
    const url = buildH1ShareUrl(state, SITE_ORIGIN);
    const text = buildH1ShareSummary(state, results.length);
    const shareUrl =
      target === "reddit"
        ? `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text)}`
        : `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${text} ${url}`)}`;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
    shareOpen = false;
  }

  const results = $derived.by(() => {
    const godsSet = selectedGods.length > 0 ? new Set(selectedGods) : null;
    const typesSet = selectedTypes.length > 0 ? new Set(selectedTypes) : null;
    const needle = searchQuery.trim().toLowerCase();
    const searchWords = needle ? needle.split(/\s+/) : null;

    return visibleBoons.filter((b) => {
      const isFlare = b.needs.some((group) =>
        group.options.includes("Aspect of Beowulf"),
      );
      if (godsSet && !b.gods.some((g) => godsSet.has(g))) return false;
      if (typesSet && !typesSet.has(b.kind)) return false;
      if (duoFilter !== null && (b.kind === "Duo") !== duoFilter) return false;
      if (
        legendaryFilter !== null &&
        (b.kind === "Legendary") !== legendaryFilter
      ) {
        return false;
      }
      if (coreFilter !== null && CORE_SLOTS.has(b.kind) !== coreFilter) {
        return false;
      }
      if (castFilter !== null && (b.kind === "Cast") !== castFilter) {
        return false;
      }
      if (flareFilter !== null && isFlare !== flareFilter) {
        return false;
      }
      if (searchWords) {
        const text =
          `${b.name} ${b.gods.join(" ")} ${b.kind} ${b.effect} ${b.stat}`.toLowerCase();
        if (!searchWords.every((word) => text.includes(word))) return false;
      }
      return true;
    });
  });

  const hasActiveFilters = $derived(
    selectedGods.length > 0 ||
      selectedTypes.length > 0 ||
      coreFilter !== null ||
      duoFilter !== null ||
      legendaryFilter !== null ||
      castFilter !== null ||
      flareFilter !== null ||
      searchQuery.trim().length > 0,
  );

  function conflict(b: Boon & { id: string }): string | null {
    return boonConflict(b, plan);
  }

  function toggle(id: string) {
    plan.boons = plan.boons.includes(id)
      ? plan.boons.filter((key) => key !== id)
      : [...plan.boons, id];
  }

  function rarityLabel(valuesLength: number, index: number): string {
    if (valuesLength === 1) return "Base";
    return ["Common", "Rare", "Epic", "Heroic"][index] ?? `Rank ${index + 1}`;
  }

  function rarityColorClass(valuesLength: number, index: number): string {
    if (valuesLength === 1) return "text-[#d6d1c2]";
    return (
      [
        "text-[#d6d1c2]",
        "text-[#4da6ff]",
        "text-[#c76dff]",
        "text-[#ff4757]",
      ][index] ?? "text-[#d6d1c2]"
    );
  }

  function getStyleType(b: Boon): string {
    const k = b.kind.toLowerCase();
    if (k === "duo" || k === "legendary" || k === "blessing" || k === "curse") {
      return k;
    }
    return "default";
  }

  const typeAccents: Record<string, string> = {
    duo: "#2ecc71",
    legendary: "#f2b705",
    blessing: "#f0e6d2",
    curse: "#d63384",
    default: "#e63946",
  };

  const typeCardStyles: Record<string, string> = {
    duo: "bg-linear-to-r from-[#091c12] to-[#040c08] border-[#2ecc71]/60 hover:border-[#e6b84d]",
    legendary:
      "bg-linear-to-r from-[#261a05] to-[#0e0902] border-[#f2b705]/60 hover:border-[#ff4d5e]",
    blessing:
      "bg-linear-to-r from-[#2d2830] to-[#1a171c] border-[#f0e6d2]/40 hover:border-[#f0e6d2]/60",
    curse:
      "bg-linear-to-r from-[#220715] to-[#0c0308] border-[#b82d6f]/70 hover:border-[#e0489a]",
    default:
      "bg-linear-to-r from-[#11090d] to-[#060406] border-[#4a1723] hover:border-[#d1293b]",
  };

  const typeHoverShadows: Record<string, string> = {
    duo: "hover:shadow-[0_2px_16px_rgba(46,204,113,0.24)]",
    legendary: "hover:shadow-[0_2px_16px_rgba(242,183,5,0.24)]",
    blessing: "hover:shadow-[0_2px_16px_rgba(240,230,210,0.18)]",
    curse: "hover:shadow-[0_2px_16px_rgba(214,51,132,0.34)]",
    default: "hover:shadow-[0_2px_14px_rgba(230,57,70,0.24)]",
  };

  const typeHoverAccents: Record<string, string> = {
    duo: "from-[#52f09a]/90",
    legendary: "from-[#ffe184]/90",
    blessing: "from-[#ffffff]/70",
    curse: "from-[#ff7ab8]/85",
    default: "from-[#ff4d5e]/75",
  };

  const effectContainerStyles: Record<string, string> = {
    duo: "bg-[#08170f] border-[#1e7a46] shadow-[inset_0_1px_0_rgba(255,223,150,0.12)]",
    legendary:
      "bg-[#1a1204] border-[#8f6514] shadow-[inset_0_1px_0_rgba(255,156,84,0.12)]",
    blessing:
      "bg-[#1c191f] border-[#85798a] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]",
    curse:
      "bg-[#14040c] border-[#6e1b44] shadow-[inset_0_1px_0_rgba(168,59,91,0.15)]",
    default:
      "bg-[#0a0709] border-[#3d141f] shadow-[inset_0_1px_0_rgba(255,190,112,0.08)]",
  };

  const effectLabelColors: Record<string, string> = {
    duo: "text-[#52f09a]",
    legendary: "text-[#ffe184]",
    blessing: "text-[#ffffff]",
    curse: "text-[#ff7ab8]",
    default: "text-[#ffd15c]",
  };

  const effectDividerColors: Record<string, string> = {
    duo: "text-[#1e7a46]",
    legendary: "text-[#8f6514]",
    blessing: "text-[#85798a]",
    curse: "text-[#6e1b44]",
    default: "text-[#591d2a]",
  };

  const typeBadgeStyles: Record<string, string> = {
    duo: "border-[#2ecc71]/70 text-[#52f09a] bg-[#08170f]",
    legendary: "border-[#f2b705]/70 text-[#ffe184] bg-[#1a1204]",
    blessing: "border-[#968a9c] text-[#ffffff] bg-[#1c191f]",
    curse: "border-[#b82d6f] text-[#ff8ec4] bg-[#14040c]",
    default: "border-[#7d2536] text-[#f5e6c8] bg-[#14090d]",
  };

  const filterChip =
    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs sm:text-sm font-sans transition-all";
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === "Escape" && shareOpen) shareOpen = false;
  }}
/>

{#snippet links(names: string[])}
  {#each names as name, i (name)}
    {#if i}<span class="mx-1 text-[#783140]">·</span>{/if}
    {#if (spoilers || !isHiddenRef(name)) && boons.some((x) => x.name === name)}
      <BoonHover {name} {spoilers}>
        <a
          href={resolve(`/hades1/[section]?q=${encodeURIComponent(name)}`, {
            section: "boons",
          })}
          class="text-[#ffd15c] underline decoration-dotted decoration-[#ffd15c]/55 underline-offset-2 transition-colors hover:text-[#ffe184] hover:decoration-[#ffe184]"
        >
          {maskRef(name, spoilers)}
        </a>
      </BoonHover>
    {:else}
      <span>{maskRef(name, spoilers)}</span>
    {/if}
  {/each}
{/snippet}

{#snippet triFilter(
  label: string,
  value: boolean | null,
  set: (value: boolean | null) => void,
)}
  <button
    type="button"
    aria-pressed={value === true ? "true" : value === false ? "mixed" : "false"}
    aria-label="{label}: {value === true
      ? 'included'
      : value === false
        ? 'excluded'
        : 'any'}"
    class="{filterChip} cursor-pointer {getToggleStyles(value)}"
    onclick={() => cycleTriState(value, set)}
  >
    <span class="text-[0.65rem] uppercase tracking-widest">{label}</span>
  </button>
{/snippet}

{#snippet shareItem(label: string, onclick: () => void)}
  <button
    type="button"
    class="rounded-md px-2 py-1.5 text-left text-sm text-[#dcd0bf] transition-colors hover:bg-[#4a0e1b] hover:text-[#ffe184]"
    {onclick}
  >
    {label}
  </button>
{/snippet}

<div class="mb-2 flex justify-center">
  <div
    class="inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-r from-[#0a0709] to-[#120b0f] p-2 shadow-[0_2px_10px_rgba(0,0,0,0.5)]"
    style="border-left-color: #ffd15c;"
  >
    <div class="relative">
      <select
        aria-label="God"
        value={selectedGods[0] ?? ""}
        onchange={(e) => setGodFilter(e.currentTarget.value)}
        class="{filterChip} cursor-pointer pr-6 font-sans text-[0.65rem] uppercase tracking-widest focus:border-[#ffd15c] focus:ring-1 focus:ring-[#ffd15c]/60 focus:outline-none sm:text-xs {selectedGods.length >
        0
          ? 'border-[#ffd15c]/70 bg-[#4a0e1b] text-[#ffe184] shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]'
          : 'border-[#7d2536] bg-[#120b0f] text-[#f5e6c8] hover:border-[#ffd15c]/50'}"
      >
        <option value="">All gods</option>
        {#each H1_BOON_GODS as god (god)}
          <option value={god}>{god}</option>
        {/each}
      </select>
    </div>

    <label
      class="inline-flex min-w-28 items-center gap-2 rounded-md border border-[#7d2536] bg-[#14090d] px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,190,112,0.08)] focus-within:border-[#ffd15c] focus-within:ring-1 focus-within:ring-[#ffd15c]/60 sm:min-w-40"
    >
      <span class="text-xs text-[#ffd15c]" aria-hidden="true">⌕</span>
      <input
        class="w-full min-w-0 bg-transparent font-sans text-sm text-[#faf3e6] placeholder:text-[#ab988a] focus:outline-none"
        type="search"
        placeholder="Search boons..."
        aria-label="Search boons"
        bind:value={searchQuery}
      />
    </label>

    <div class="relative">
      <select
        aria-label="Type"
        value={selectedTypes[0] ?? ""}
        onchange={(e) => setTypeFilter(e.currentTarget.value)}
        class="{filterChip} cursor-pointer pr-6 font-sans text-[0.65rem] uppercase tracking-widest focus:border-[#ffd15c] focus:ring-1 focus:ring-[#ffd15c]/60 focus:outline-none sm:text-xs {selectedTypes.length >
        0
          ? 'border-[#ffd15c]/70 bg-[#4a0e1b] text-[#ffe184] shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]'
          : 'border-[#7d2536] bg-[#120b0f] text-[#f5e6c8] hover:border-[#ffd15c]/50'}"
      >
        <option value="">All types</option>
        {#each H1_BOON_TYPES as type (type)}
          <option value={type}>{type}</option>
        {/each}
      </select>
    </div>

    {@render triFilter("Duo", duoFilter, (v) => (duoFilter = v))}
    {@render triFilter(
      "Legendary",
      legendaryFilter,
      (v) => (legendaryFilter = v),
    )}
    {@render triFilter("Core", coreFilter, (v) => (coreFilter = v))}
    {@render triFilter("Cast", castFilter, (v) => (castFilter = v))}
    {#if spoilers}
      {@render triFilter("Beowulf Flare", flareFilter, (v) => (flareFilter = v))}
    {/if}

    <button
      type="button"
      class="{filterChip} {hasActiveFilters
        ? 'cursor-pointer border-[#7d2536] bg-transparent text-[#ffd15c] hover:border-[#ffd15c]/60 hover:bg-[#4a0e1b]'
        : 'cursor-default border-[#2e1018] bg-transparent text-[#998578] opacity-75'}"
      disabled={!hasActiveFilters}
      onclick={clearFilters}
    >
      <span class="text-[0.65rem] uppercase tracking-widest">Clear</span>
    </button>

    <div
      class="relative"
      {@attach clickOutside(() => {
        shareOpen = false;
      })}
    >
      <button
        type="button"
        aria-expanded={shareOpen}
        aria-haspopup="true"
        onclick={() => {
          shareOpen = !shareOpen;
        }}
        class="{filterChip} cursor-pointer border-[#7d2536] bg-[#120b0f] text-[#dcd0bf] hover:border-[#ffd15c]/50"
      >
        <span class="text-[0.65rem] uppercase tracking-widest text-[#ffd15c]">
          {linkCopied ? "Copied!" : copyError ? "Copy failed" : "Share"}
        </span>
        <span class="text-[0.55rem] opacity-60">
          {shareOpen ? "▲" : "▼"}
        </span>
      </button>

      {#if shareOpen}
        <div
          class="absolute right-0 z-30 mt-1.5 flex w-44 flex-col rounded-md border border-[#7d2536] bg-[#0a0709] p-1.5 shadow-[0_4px_24px_rgba(0,0,0,0.75)]"
        >
          {@render shareItem("Copy link", copyShareLink)}
          {@render shareItem("Share on Reddit", () => shareOn("reddit"))}
          {@render shareItem("Share on X", () => shareOn("x"))}
        </div>
      {/if}
    </div>
  </div>
</div>

<p
  class="mb-2 text-center font-sans text-[0.65rem] uppercase tracking-widest text-[#c4b3a3]"
>
  Showing {results.length} of {visibleBoons.length}
</p>

{#if results.length === 0}
  <div
    class="rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-r from-[#0a0709] to-[#120b0f] px-4 py-10 text-center shadow-[0_2px_10px_rgba(0,0,0,0.5)]"
    style="border-left-color: #ffd15c;"
  >
    <p class="m-0 font-serif text-lg uppercase tracking-wide text-[#ffe184]">
      No boons match
    </p>
    <p class="mt-1.5 font-sans text-sm text-[#c4b3a3]">
      {flareFilter === true && !spoilers
        ? "Show spoilers to see casts for the hidden shield aspect."
        : "Try adjusting your search or filters."}
    </p>
  </div>
{:else}
  <div
    class="grid grid-cols-1 items-stretch gap-1.5 min-[450px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
  >
    {#each results as b (b.id)}
      {const blocked = $derived(conflict(b))}
      {const added = $derived(plan.boons.includes(b.id))}
      {const unlocks = $derived(
        (reverse.get(b.name) ?? []).filter(
          (name) => spoilers || !isHiddenRef(name),
        ),
      )}
      {const styleType = $derived(getStyleType(b))}
      {const accentColor = $derived(typeAccents[styleType])}
      {const cardStyle = $derived(typeCardStyles[styleType])}
      {const hoverShadow = $derived(typeHoverShadows[styleType])}
      {const hoverAccent = $derived(typeHoverAccents[styleType])}
      {const effectBox = $derived(effectContainerStyles[styleType])}
      {const effectLabel = $derived(effectLabelColors[styleType])}
      {const effectDivider = $derived(effectDividerColors[styleType])}
      {const badgeStyle = $derived(typeBadgeStyles[styleType])}
      {const isCore = $derived(CORE_SLOTS.has(b.kind))}
      <article
        class="group relative flex h-full flex-col gap-2 overflow-hidden rounded-md border border-l-[3px] p-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.5)] transition-all {cardStyle} {hoverShadow}"
        style="border-left-color: {accentColor};"
      >
        <div
          class="absolute top-0 bottom-0 left-0 z-10 w-0.5 bg-linear-to-b {hoverAccent} to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        ></div>

        <button
          type="button"
          aria-pressed={added}
          disabled={!!blocked && !added}
          aria-label={added
            ? `Remove ${b.name} from build`
            : blocked
              ? `Conflicts with ${maskRef(blocked, spoilers)}`
              : `Add ${b.name} to build`}
          title={added
            ? "Remove from build"
            : blocked
              ? `Conflicts with ${maskRef(blocked, spoilers)}`
              : "Add to build"}
          onclick={() => toggle(b.id)}
          class="absolute top-2 right-2 z-20 flex h-7 w-7 items-center justify-center rounded-md border font-mono text-sm leading-none font-bold transition-all {added
            ? 'cursor-pointer border-[#ffd15c] bg-[#611122] text-[#ffe184] shadow-[0_0_8px_rgba(255,190,112,0.2)] hover:bg-[#78152a]'
            : blocked
              ? 'cursor-default border-[#4a242b] bg-[#1a0d10] text-[#b88d94] opacity-70'
              : 'cursor-pointer border-[#7d2536] bg-[#120b0f]/90 text-[#f5e6c8] hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]'}"
        >
          {added ? "✓" : blocked ? "×" : "+"}
        </button>

        <div class="relative z-10 flex min-w-0 flex-1 items-start gap-2.5">
          <BoonImg id={b.id} name={b.name} />

          <div class="min-w-0 flex-1 pr-8">
            <span
              class="mb-0.5 block truncate text-[0.65rem] leading-tight uppercase tracking-widest text-[#ffd15c]"
            >
              {#each b.gods as g, i (g)}
                {#if i}<span class="opacity-60"> · </span>{/if}
                <button
                  type="button"
                  class="cursor-pointer underline-offset-2 transition-colors hover:text-[#ffe184] hover:underline"
                  onclick={() => setGodFilter(g)}
                >
                  {g}
                </button>
              {/each}
            </span>
            <h2
              class="m-0 font-serif text-sm leading-tight uppercase tracking-wide text-[#ffe184] drop-shadow-sm sm:text-base"
            >
              {b.name}
            </h2>
            <p class="mt-1 font-sans text-xs leading-snug text-[#dcd0bf]">
              {b.effect}
            </p>
          </div>
        </div>

        <div class="relative z-10 flex shrink-0 flex-col gap-1.5">
          <div class="flex flex-wrap gap-1">
            <span
              class="rounded-sm border px-1.5 py-0.5 text-[0.6rem] uppercase tracking-widest {badgeStyle}"
            >
              {b.kind}
            </span>
            {#if isCore}
              <span
                class="rounded-sm border px-1.5 py-0.5 text-[0.6rem] uppercase tracking-widest {badgeStyle}"
              >
                Core
              </span>
            {/if}
          </div>

          {#if b.values.length}
            <div class="rounded-md border px-2 py-1.5 {effectBox}">
              {#if b.stat}
                <div class="flex items-center gap-1.5">
                  <span class="text-[0.65rem] {effectLabel}">▶</span>
                  <span
                    class="shrink-0 font-sans text-[0.65rem] font-semibold uppercase tracking-widest {effectLabel}"
                    >{b.stat}</span
                  >
                </div>
              {/if}
              <div
                class="flex flex-wrap items-center gap-x-1 gap-y-0.5 {b.stat
                  ? 'mt-1 pl-3.5'
                  : ''}"
              >
                {#each b.values as value, i (i)}
                  {#if i > 0}<span class={effectDivider}>/</span>{/if}
                  <span
                    class="rounded bg-black px-1 py-px font-mono text-[0.7rem] leading-tight font-bold {rarityColorClass(
                      b.values.length,
                      i,
                    )}"
                    title="{rarityLabel(b.values.length, i)}: {value}"
                    >{value}</span
                  >
                {/each}
              </div>
            </div>
          {/if}

          {#if b.needs.length || b.condition}
            <details class="boon-fold rounded-md border px-2 py-1.5 {effectBox}">
              <summary
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-[#ffd15c]/50 underline-offset-2 transition-colors hover:text-[#ffe184] hover:decoration-[#ffe184] {effectLabel}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Prerequisites</span>
              </summary>
              <div
                class="mt-1 space-y-1 pl-3.5 font-sans text-[0.7rem] leading-snug text-[#dcd0bf]"
              >
                {#if b.condition}
                  <p class="m-0">{b.condition}</p>
                {/if}
                {#each b.needs as group, index (index)}
                  {const options = $derived(
                    spoilers
                      ? group.options
                      : group.options.filter((opt) => !isHiddenRef(opt)),
                  )}
                  {#if options.length}
                    <div
                      class="rounded border border-[#591d2a]/80 px-1.5 py-1"
                    >
                      <span
                        class="text-[0.62rem] uppercase tracking-wide text-[#c4b3a3]"
                      >
                        {index ? "And " : ""}{group.count} of:
                      </span>
                      <div class="mt-0.5 flex flex-wrap items-center gap-y-0.5">
                        {@render links(options)}
                      </div>
                    </div>
                  {/if}
                {/each}
              </div>
            </details>
          {/if}

          {#if unlocks.length}
            <details class="boon-fold rounded-md border px-2 py-1.5 {effectBox}">
              <summary
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-[#ffd15c]/50 underline-offset-2 transition-colors hover:text-[#ffe184] hover:decoration-[#ffe184] {effectLabel}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Helps unlock</span>
              </summary>
              <div
                class="mt-1 flex flex-wrap items-center gap-y-0.5 pl-3.5 font-sans text-[0.7rem] leading-snug text-[#dcd0bf]"
              >
                {@render links(unlocks)}
              </div>
            </details>
          {/if}

          {#if b.excludes.length}
            <details class="boon-fold rounded-md border px-2 py-1.5 {effectBox}">
              <summary
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-[#ffd15c]/50 underline-offset-2 transition-colors hover:text-[#ffe184] hover:decoration-[#ffe184] {effectLabel}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Incompatible with</span>
              </summary>
              <div
                class="mt-1 flex flex-wrap items-center gap-y-0.5 pl-3.5 font-sans text-[0.7rem] leading-snug text-[#dcd0bf]"
              >
                {@render links(b.excludes)}
              </div>
            </details>
          {/if}
        </div>
      </article>
    {/each}
  </div>
{/if}

<style>
  .boon-fold summary {
    list-style: none;
  }
  .boon-fold summary::-webkit-details-marker {
    display: none;
  }
  .boon-fold .fold-arrow {
    transition: transform 0.2s ease;
  }
  .boon-fold[open] .fold-arrow {
    transform: rotate(90deg);
  }
  select option {
    background-color: #0a0709;
    color: #faf3e6;
  }
</style>
