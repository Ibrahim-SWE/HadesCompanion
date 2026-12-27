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
      return "border-[#ffbe70]/70 bg-[#421f18] text-[#ffdf96] shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]";
    }
    if (state === false) {
      return "border-[#6e223b] bg-[#240d15] text-[#c8af9a] line-through opacity-75 hover:border-[#9e3555]";
    }
    return "border-[#6b4934] bg-[#211917] text-[#d4bfac] hover:border-[#ffbe70]/50";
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
        "text-[#70aaff]",
        "text-[#c988ff]",
        "text-[#ff6b78]",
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
    duo: "#d6bc7b",
    legendary: "#ff9c54",
    blessing: "#e6d5c4",
    curse: "#a83b5b",
    default: "#c96f4a",
  };

  const typeCardStyles: Record<string, string> = {
    duo: "bg-linear-to-r from-[#261e10] to-[#141008] border-[#b89140]/60 hover:border-[#d6bc7b]",
    legendary:
      "bg-linear-to-r from-[#2b180c] to-[#140b06] border-[#d27a34]/60 hover:border-[#ff9c54]",
    blessing:
      "bg-linear-to-r from-[#3f3733] to-[#322b27] border-[#e6d5c4]/40 hover:border-[#e6d5c4]/60",
    curse:
      "bg-linear-to-r from-[#240d15] to-[#12070a] border-[#6e223b]/70 hover:border-[#9e3555]",
    default:
      "bg-linear-to-r from-[#1d1311] to-[#120c0b] border-[#4f3026] hover:border-[#8a513a]",
  };

  const typeHoverShadows: Record<string, string> = {
    duo: "hover:shadow-[0_2px_14px_rgba(214,188,123,0.16)]",
    legendary: "hover:shadow-[0_2px_14px_rgba(255,156,84,0.16)]",
    blessing: "hover:shadow-[0_2px_14px_rgba(230,213,196,0.12)]",
    curse: "hover:shadow-[0_2px_14px_rgba(168,59,91,0.3)]",
    default: "hover:shadow-[0_2px_12px_rgba(0,0,0,0.65)]",
  };

  const typeHoverAccents: Record<string, string> = {
    duo: "from-[#ffdf96]/80",
    legendary: "from-[#ff9c54]/80",
    blessing: "from-[#e6d5c4]/55",
    curse: "from-[#a83b5b]/75",
    default: "from-[#ffbe70]/45",
  };

  const effectContainerStyles: Record<string, string> = {
    duo: "bg-[#1f190d] border-[#614e25] shadow-[inset_0_1px_0_rgba(255,223,150,0.12)]",
    legendary:
      "bg-[#21140a] border-[#6e421f] shadow-[inset_0_1px_0_rgba(255,156,84,0.12)]",
    blessing:
      "bg-[#2b2421] border-[#72645d] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]",
    curse:
      "bg-[#17090e] border-[#4d182a] shadow-[inset_0_1px_0_rgba(168,59,91,0.15)]",
    default:
      "bg-[#170f0e] border-[#4a2e24] shadow-[inset_0_1px_0_rgba(255,190,112,0.08)]",
  };

  const effectLabelColors: Record<string, string> = {
    duo: "text-[#ffdf96]",
    legendary: "text-[#ffb26b]",
    blessing: "text-[#f2e6da]",
    curse: "text-[#d96f8d]",
    default: "text-[#ffbe70]",
  };

  const effectDividerColors: Record<string, string> = {
    duo: "text-[#614e25]",
    legendary: "text-[#6e421f]",
    blessing: "text-[#72645d]",
    curse: "text-[#4d182a]",
    default: "text-[#58352b]",
  };

  const typeBadgeStyles: Record<string, string> = {
    duo: "border-[#614e25] text-[#ffdf96] bg-[#1f190d]",
    legendary: "border-[#6e421f] text-[#ffb26b] bg-[#21140a]",
    blessing: "border-[#7d6d66] text-[#f2e6da] bg-[#2b2421]",
    curse: "border-[#5c1e33] text-[#de7e98] bg-[#17090e]",
    default: "border-[#58352b] text-[#eed8ac] bg-[#1c1311]",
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
    {#if i}<span class="mx-1 text-[#705548]">·</span>{/if}
    {#if (spoilers || !isHiddenRef(name)) && boons.some((x) => x.name === name)}
      <BoonHover {name} {spoilers}>
        <a
          href={resolve(`/hades1/[section]?q=${encodeURIComponent(name)}`, {
            section: "boons",
          })}
          class="text-[#f3bb75] underline decoration-dotted decoration-[#ffbe70]/55 underline-offset-2 transition-colors hover:text-[#ffdf96] hover:decoration-[#ffdf96]"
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
    class="rounded-md px-2 py-1.5 text-left text-sm text-[#d4bfac] transition-colors hover:bg-[#421f18] hover:text-[#ffdf96]"
    {onclick}
  >
    {label}
  </button>
{/snippet}

<div class="mb-2 flex justify-center">
  <div
    class="inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-md border border-[#4f3026] border-l-[3px] bg-linear-to-r from-[#170f0e] to-[#211917] p-2 shadow-[0_2px_10px_rgba(0,0,0,0.5)]"
    style="border-left-color: #ffbe70;"
  >
    <div class="relative">
      <select
        aria-label="God"
        value={selectedGods[0] ?? ""}
        onchange={(e) => setGodFilter(e.currentTarget.value)}
        class="{filterChip} cursor-pointer pr-6 font-sans text-[0.65rem] uppercase tracking-widest focus:border-[#ffbe70] focus:ring-1 focus:ring-[#ffbe70]/60 focus:outline-none sm:text-xs {selectedGods.length >
        0
          ? 'border-[#ffbe70]/70 bg-[#421f18] text-[#ffdf96] shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]'
          : 'border-[#6b4934] bg-[#211917] text-[#eed8ac] hover:border-[#ffbe70]/50'}"
      >
        <option value="">All gods</option>
        {#each H1_BOON_GODS as god (god)}
          <option value={god}>{god}</option>
        {/each}
      </select>
    </div>

    <label
      class="inline-flex min-w-28 items-center gap-2 rounded-md border border-[#6b4934] bg-[#2b1a16] px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,190,112,0.08)] focus-within:border-[#ffbe70] focus-within:ring-1 focus-within:ring-[#ffbe70]/60 sm:min-w-40"
    >
      <span class="text-xs text-[#ffbe70]" aria-hidden="true">⌕</span>
      <input
        class="w-full min-w-0 bg-transparent font-sans text-sm text-[#f3e7db] placeholder:text-[#b59c87] focus:outline-none"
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
        class="{filterChip} cursor-pointer pr-6 font-sans text-[0.65rem] uppercase tracking-widest focus:border-[#ffbe70] focus:ring-1 focus:ring-[#ffbe70]/60 focus:outline-none sm:text-xs {selectedTypes.length >
        0
          ? 'border-[#ffbe70]/70 bg-[#421f18] text-[#ffdf96] shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]'
          : 'border-[#6b4934] bg-[#211917] text-[#eed8ac] hover:border-[#ffbe70]/50'}"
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
        ? 'cursor-pointer border-[#6b4934] bg-transparent text-[#ffbe70] hover:border-[#ffbe70]/60 hover:bg-[#421f18]'
        : 'cursor-default border-[#3d261f] bg-transparent text-[#9e8673] opacity-75'}"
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
        class="{filterChip} cursor-pointer border-[#6b4934] bg-[#211917] text-[#d4bfac] hover:border-[#ffbe70]/50"
      >
        <span class="text-[0.65rem] uppercase tracking-widest text-[#ffbe70]">
          {linkCopied ? "Copied!" : copyError ? "Copy failed" : "Share"}
        </span>
        <span class="text-[0.55rem] opacity-60">
          {shareOpen ? "▲" : "▼"}
        </span>
      </button>

      {#if shareOpen}
        <div
          class="absolute right-0 z-30 mt-1.5 flex w-44 flex-col rounded-md border border-[#6b4934] bg-[#170f0e] p-1.5 shadow-[0_4px_24px_rgba(0,0,0,0.75)]"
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
  class="mb-2 text-center font-sans text-[0.65rem] uppercase tracking-widest text-[#c8af9a]"
>
  Showing {results.length} of {visibleBoons.length}
</p>

{#if results.length === 0}
  <div
    class="rounded-md border border-[#4f3026] border-l-[3px] bg-linear-to-r from-[#170f0e] to-[#211917] px-4 py-10 text-center shadow-[0_2px_10px_rgba(0,0,0,0.5)]"
    style="border-left-color: #ffbe70;"
  >
    <p class="m-0 font-serif text-lg uppercase tracking-wide text-[#ffdf96]">
      No boons match
    </p>
    <p class="mt-1.5 font-sans text-sm text-[#c8af9a]">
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
            ? 'cursor-pointer border-[#ffbe70] bg-[#52241c] text-[#ffdf96] shadow-[0_0_8px_rgba(255,190,112,0.2)] hover:bg-[#662c22]'
            : blocked
              ? 'cursor-default border-[#4a242b] bg-[#1a0d10] text-[#b88d94] opacity-70'
              : 'cursor-pointer border-[#6b4934] bg-[#211917]/90 text-[#eed8ac] hover:border-[#ffbe70] hover:bg-[#421f18] hover:text-[#ffdf96]'}"
        >
          {added ? "✓" : blocked ? "×" : "+"}
        </button>

        <div class="relative z-10 flex min-w-0 flex-1 items-start gap-2.5">
          <BoonImg id={b.id} name={b.name} />

          <div class="min-w-0 flex-1 pr-8">
            <span
              class="mb-0.5 block truncate text-[0.65rem] leading-tight uppercase tracking-widest text-[#ffbe70]"
            >
              {#each b.gods as g, i (g)}
                {#if i}<span class="opacity-60"> · </span>{/if}
                <button
                  type="button"
                  class="cursor-pointer underline-offset-2 transition-colors hover:text-[#ffdf96] hover:underline"
                  onclick={() => setGodFilter(g)}
                >
                  {g}
                </button>
              {/each}
            </span>
            <h2
              class="m-0 font-serif text-sm leading-tight uppercase tracking-wide text-[#ffdf96] drop-shadow-sm sm:text-base"
            >
              {b.name}
            </h2>
            <p class="mt-1 font-sans text-xs leading-snug text-[#d4bfac]">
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
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-[#ffbe70]/50 underline-offset-2 transition-colors hover:text-[#ffdf96] hover:decoration-[#ffdf96] {effectLabel}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Prerequisites</span>
              </summary>
              <div
                class="mt-1 space-y-1 pl-3.5 font-sans text-[0.7rem] leading-snug text-[#d4bfac]"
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
                      class="rounded border border-[#58352b]/80 px-1.5 py-1"
                    >
                      <span
                        class="text-[0.62rem] uppercase tracking-wide text-[#c8af9a]"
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
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-[#ffbe70]/50 underline-offset-2 transition-colors hover:text-[#ffdf96] hover:decoration-[#ffdf96] {effectLabel}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Helps unlock</span>
              </summary>
              <div
                class="mt-1 flex flex-wrap items-center gap-y-0.5 pl-3.5 font-sans text-[0.7rem] leading-snug text-[#d4bfac]"
              >
                {@render links(unlocks)}
              </div>
            </details>
          {/if}

          {#if b.excludes.length}
            <details class="boon-fold rounded-md border px-2 py-1.5 {effectBox}">
              <summary
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-[#ffbe70]/50 underline-offset-2 transition-colors hover:text-[#ffdf96] hover:decoration-[#ffdf96] {effectLabel}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Incompatible with</span>
              </summary>
              <div
                class="mt-1 flex flex-wrap items-center gap-y-0.5 pl-3.5 font-sans text-[0.7rem] leading-snug text-[#d4bfac]"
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
    background-color: #170f0e;
    color: #f3e7db;
  }
</style>
