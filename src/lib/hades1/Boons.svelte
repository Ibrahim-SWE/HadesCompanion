<script lang="ts">
  import { slug, hasBoonGuide } from "#lib/reference.ts";
  import { boonTheme } from "#lib/boon-theme.ts";
  import { rankColor } from "#lib/stat-colors.ts";
  import { browser } from "$app/env";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import { SITE_ORIGIN } from "#lib/seo.ts";
  import BoonImg from "./BoonImg.svelte";
  import BoonHover from "./BoonHover.svelte";
  import ShareMenu from "#lib/components/ShareMenu.svelte";
  import { boons, reverse, type Boon } from "./catalog.ts";
  import { H1_BOON_GODS, H1_BOON_TYPES } from "./boons-filter-registry.ts";
  import {
    serializeH1BoonFiltersToSearchParams,
    buildH1ShareSummary,
    buildH1ShareUrl,
    h1BoonFilterUrlMatchesState,
    parseH1BoonFiltersFromSearchParams,
    type H1BoonFilterState,
  } from "./boons-filter-url.ts";
  import { CORE_SLOTS, boonConflict, encode, type Plan } from "./plan.ts";
  import { isHiddenBoon, isHiddenRef, maskRef } from "./spoilers.ts";

  let {
    plan = $bindable(),
    spoilers,
    preview,
  }: {
    plan: Plan;
    preview: boolean;
    spoilers: boolean;
  } = $props();

  const previewQuery = $derived(preview ? "&build=" + encode(plan) : "");

  let selectedGods: string[] = $state([]);
  // The full registry keeps the bit positions used by shared filter links.
  const typeOptions = H1_BOON_TYPES.filter((type) => CORE_SLOTS.has(type));
  let selectedTypes: string[] = $state([]);
  const selectedType = $derived(
    typeOptions.find((type) => type === selectedTypes[0]) ?? "",
  );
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
    // Map the old Cast toggle to the dropdown when opening shared links.
    const castOnly = state.castFilter === true && !state.selectedTypes.length;
    selectedTypes = castOnly ? ["Cast"] : state.selectedTypes;
    coreFilter = state.coreFilter;
    duoFilter = state.duoFilter;
    legendaryFilter = state.legendaryFilter;
    castFilter = castOnly ? null : state.castFilter;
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
    const params = serializeH1BoonFiltersToSearchParams(state);
    // Changing filters must never switch a shared preview to the local save.
    const build = location.searchParams.get("build");
    if (build) params.set("build", build);
    const search = params.size ? `?${params}` : "";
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
      castFilter = null;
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
      return "border-selected-edge bg-selected text-title shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]";
    }
    if (state === false) {
      return "border-curse-outline bg-curse-badge text-muted line-through opacity-75 hover:border-[#e0489a]";
    }
    return "border-edge-strong bg-surface text-copy hover:border-edge-hover";
  }

  function getLiveShareState(): H1BoonFilterState {
    return getFilterState(searchQuery);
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
          href={resolve(`/hades1/[section]?q=${encodeURIComponent(name)}${previewQuery}`, {
            section: "boons",
          })}
          class="text-accent underline decoration-dotted decoration-accent/55 underline-offset-2 transition-colors hover:text-link-hover hover:decoration-title"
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

<div class="mb-2 flex justify-center">
  <div
    class="inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-md border border-edge border-l-[3px] bg-linear-to-r from-panel-start to-panel-end p-2 shadow-panel"
    style="border-left-color: #ffd15c;"
  >
    <div class="relative">
      <select
        aria-label="God"
        value={selectedGods[0] ?? ""}
        onchange={(e) => setGodFilter(e.currentTarget.value)}
        class="{filterChip} cursor-pointer pr-6 font-sans text-[0.65rem] uppercase tracking-widest focus:border-edge-accent focus:ring-1 focus:ring-edge-accent/60 focus:outline-none sm:text-xs {selectedGods.length >
        0
          ? 'border-selected-edge bg-selected text-title shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]'
          : 'border-edge-strong bg-surface text-label hover:border-edge-hover'}"
      >
        <option value="">All gods</option>
        {#each H1_BOON_GODS as god (god)}
          <option value={god}>{god}</option>
        {/each}
      </select>
    </div>

    <label
      class="inline-flex min-w-28 items-center gap-2 rounded-md border border-edge-strong bg-control px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,190,112,0.08)] focus-within:border-[#ffd15c] focus-within:ring-1 focus-within:ring-edge-accent/60 sm:min-w-40"
    >
      <span class="text-xs text-accent" aria-hidden="true">⌕</span>
      <input
        class="w-full min-w-0 bg-transparent font-sans text-sm text-strong placeholder:text-placeholder focus:outline-none"
        type="search"
        placeholder="Search boons..."
        aria-label="Search boons"
        bind:value={searchQuery}
      />
    </label>

    <div class="relative">
      <select
        aria-label="Type"
        value={selectedType}
        onchange={(e) => setTypeFilter(e.currentTarget.value)}
        class="{filterChip} cursor-pointer pr-6 font-sans text-[0.65rem] uppercase tracking-widest focus:border-edge-accent focus:ring-1 focus:ring-edge-accent/60 focus:outline-none sm:text-xs {selectedTypes.length >
        0
          ? 'border-selected-edge bg-selected text-title shadow-[inset_0_1px_0_rgba(255,190,112,0.15)]'
          : 'border-edge-strong bg-surface text-label hover:border-edge-hover'}"
      >
        <option value="">All types</option>
        {#each typeOptions as type (type)}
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
    {#if spoilers}
      {@render triFilter("Beowulf Flare", flareFilter, (v) => (flareFilter = v))}
    {/if}

    <button
      type="button"
      class="{filterChip} {hasActiveFilters
        ? 'cursor-pointer border-edge-strong bg-transparent text-accent hover:border-edge-hover-soft hover:bg-surface-hover'
        : 'cursor-default border-line bg-transparent text-[#998578] opacity-75'}"
      disabled={!hasActiveFilters}
      onclick={clearFilters}
    >
      <span class="text-[0.65rem] uppercase tracking-widest">Clear</span>
    </button>

    <ShareMenu
      bind:open={shareOpen}
      getShareData={() => {
        const state = getLiveShareState();
        return {
          url: buildH1ShareUrl(state, SITE_ORIGIN),
          summary: buildH1ShareSummary(state, results.length),
        };
      }}
      buttonClass="{filterChip} cursor-pointer border-edge-strong bg-surface text-copy hover:border-edge-hover"
      menuClass="bg-inset"
      itemClass="text-copy hover:bg-surface-hover hover:text-link-hover"
    />
  </div>
</div>

<p
  class="mb-2 text-center font-sans text-[0.65rem] uppercase tracking-widest text-muted"
>
  Showing {results.length} of {visibleBoons.length}
  {#if selectedTypes.length > 1 || (selectedTypes.length && !selectedType)}
    · {selectedTypes.join(", ")}
  {/if}
  {#if castFilter !== null}
    · {castFilter ? "Cast only" : "Excluding Cast"}
  {/if}
</p>

{#if results.length === 0}
  <div
    class="rounded-md border border-edge border-l-[3px] bg-linear-to-r from-panel-start to-panel-end px-4 py-10 text-center shadow-panel"
    style="border-left-color: #ffd15c;"
  >
    <p class="m-0 font-serif text-lg uppercase tracking-wide text-title">
      No boons match
    </p>
    <p class="mt-1.5 font-sans text-sm text-muted">
      {#if flareFilter === true && !spoilers}
        Enable spoilers in
        <a
          href={resolve("/profiles?game=hades1")}
          class="text-accent underline underline-offset-2 hover:text-accent-hover"
        >
          Profiles &amp; settings
        </a>
        to see casts for the hidden shield aspect.
      {:else}
        Try adjusting your search or filters.
      {/if}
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
      {const theme = $derived(boonTheme("hades1", b.kind))}
      {const isCore = $derived(CORE_SLOTS.has(b.kind))}
      <article
        class="group relative flex h-full flex-col gap-2 overflow-hidden rounded-md border border-l-[3px] p-2.5 shadow-panel transition-all {theme.card}"
        style="border-left-color: {theme.accent};"
      >
        <div
          class="absolute top-0 bottom-0 left-0 z-10 w-0.5 bg-linear-to-b {theme.stripe} to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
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
            ? 'cursor-pointer border-edge-accent bg-primary text-title shadow-[0_0_8px_rgba(255,190,112,0.2)] hover:bg-primary-hover'
            : blocked
              ? 'cursor-default border-warm-edge bg-alert-surface text-alert opacity-70'
              : 'cursor-pointer border-edge-strong bg-icon-button text-label hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover'}"
        >
          {added ? "✓" : blocked ? "×" : "+"}
        </button>

        <div class="relative z-10 flex min-w-0 flex-1 items-start gap-2.5">
          <BoonImg id={b.id} name={b.name} />

          <div class="min-w-0 flex-1 pr-8">
            <span
              class="font-god mb-0.5 block text-balance text-xs leading-tight uppercase tracking-wide text-accent"
            >
              {#each b.gods as g, i (g)}
                {#if i}<span class="opacity-60"> · </span>{/if}
                <button
                  type="button"
                  class="cursor-pointer underline-offset-2 transition-colors hover:text-link-hover hover:underline"
                  onclick={() => setGodFilter(g)}
                >
                  {g}
                </button>
              {/each}
            </span>
            <h2
              class="m-0 font-serif text-sm leading-tight uppercase tracking-wide text-title drop-shadow-sm sm:text-base"
            >
              {#if hasBoonGuide(b.kind) && !isHiddenBoon(b)}<a
                  class="hover:underline underline-offset-4 hover:text-link-hover"
                  href={resolve("/[game]/[category]/[slug]", {
                    game: "hades1",
                    category: "boons",
                    slug: slug(b.name),
                  })}
                >
                  {b.name}
                </a>{:else}{b.name}{/if}
            </h2>
            <p class="mt-1 font-sans text-xs leading-snug text-copy">
              {b.effect}
            </p>
          </div>
        </div>

        <div class="relative z-10 flex shrink-0 flex-col gap-1.5 empty:hidden">
          {#if b.kind !== "Other"}
            <div class="flex flex-wrap gap-1">
              <span
                class="rounded-sm border px-1.5 py-0.5 text-[0.6rem] uppercase tracking-widest {theme.badge}"
              >
                {b.kind}
              </span>
              {#if isCore}
                <span
                  class="rounded-sm border px-1.5 py-0.5 text-[0.6rem] uppercase tracking-widest {theme.badge}"
                >
                  Core
                </span>
              {/if}
            </div>
          {/if}

          {#if b.values.length}
            <div class="rounded-md border px-2 py-1.5 {theme.effect}">
              {#if b.stat}
                <div class="flex items-center gap-1.5">
                  <span class="text-[0.65rem] {theme.label}">▶</span>
                  <span
                    class="shrink-0 font-sans text-[0.65rem] font-semibold uppercase tracking-widest {theme.label}"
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
                  {#if i > 0}<span class={theme.divider}>/</span>{/if}
                  <span
                    class="rounded stat-chip bg-black px-1 py-px font-mono text-[0.7rem] leading-tight font-bold {rankColor(i)}"
                    title="{rarityLabel(b.values.length, i)}: {value}"
                    >{value}</span
                  >
                {/each}
              </div>
            </div>
          {/if}

          {#if b.needs.length || b.condition}
            <details class="boon-fold rounded-md border px-2 py-1.5 {theme.effect}">
              <summary
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-accent/50 underline-offset-2 transition-colors hover:text-link-hover hover:decoration-title {theme.label}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Prerequisites</span>
              </summary>
              <div
                class="mt-1 space-y-1 pl-3.5 font-sans text-[0.7rem] leading-snug text-copy"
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
                        class="text-[0.62rem] uppercase tracking-wide text-muted"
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
            <details class="boon-fold rounded-md border px-2 py-1.5 {theme.effect}">
              <summary
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-accent/50 underline-offset-2 transition-colors hover:text-link-hover hover:decoration-title {theme.label}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Helps unlock</span>
              </summary>
              <div
                class="mt-1 flex flex-wrap items-center gap-y-0.5 pl-3.5 font-sans text-[0.7rem] leading-snug text-copy"
              >
                {@render links(unlocks)}
              </div>
            </details>
          {/if}

          {#if b.excludes.length}
            <details class="boon-fold rounded-md border px-2 py-1.5 {theme.effect}">
              <summary
                class="flex cursor-pointer items-center gap-1.5 text-left font-sans text-[0.65rem] font-semibold uppercase tracking-widest underline decoration-accent/50 underline-offset-2 transition-colors hover:text-link-hover hover:decoration-title {theme.label}"
              >
                <span class="fold-arrow inline-block w-2.5 text-[0.65rem]"
                  >▶</span
                >
                <span>Incompatible with</span>
              </summary>
              <div
                class="mt-1 flex flex-wrap items-center gap-y-0.5 pl-3.5 font-sans text-[0.7rem] leading-snug text-copy"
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
    background-color: var(--color-inset);
    color: var(--color-strong);
  }
</style>
