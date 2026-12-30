<script lang="ts">
  import Boon from "#lib/components/Boon.svelte";
  import Container from "#lib/components/Container.svelte";
  import FilterCheckbox from "#lib/components/FilterCheckbox.svelte";
  import ShareMenu from "#lib/components/ShareMenu.svelte";
  import { clickOutside } from "#lib/actions/click-outside.ts";
  import {
    boonFilterUrlMatchesState,
    buildBoonFilterReplaceHref,
    buildShareSummary,
    buildShareUrl,
    parseBoonFiltersFromSearchParams,
    type BoonFilterState,
  } from "#lib/boons-filter-url.ts";
  import {
    BOON_ELEMENTS,
    BOON_GODS,
    BOON_TYPES,
  } from "#lib/boons-filter-registry.ts";
  import boonsData from "#lib/data/hades2/boons.json";
  import { SITE_ORIGIN } from "#lib/seo.ts";
  import { browser } from "$app/env";
  import { replaceState } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import type { BoonData } from "#lib/types/hades2.ts";
  import { onMount } from "svelte";

  type BoonIndexEntry = {
    id: string;
    boon: BoonData;
    searchText: string;
  };

  const boonIndex: BoonIndexEntry[] = Object.entries(boonsData).map(
    ([id, boon]) => ({
      id,
      boon: boon as BoonData,
      searchText:
        `${boon.name} ${boon.description} ${boon.effect ?? ""}`.toLowerCase(),
    }),
  );

  type MenuKey = "gods" | "type" | "elements" | "share";
  let openMenu = $state<MenuKey | null>(null);

  let selectedGods: string[] = $state([]);
  let selectedTypes: string[] = $state([]);
  let selectedElements: (string | null)[] = $state([]);
  let coreFilter: boolean | null = $state(null);
  let olympDmgFilter: boolean | null = $state(null);
  let duoFilter: boolean | null = $state(null);
  let legendaryFilter: boolean | null = $state(null);
  let infusionFilter: boolean | null = $state(null);
  let searchQuery = $state("");
  let urlSyncSearchQuery = $state("");
  let syncingFromUrl = false;
  let syncingToUrl = false;
  let searchDebounceTimer: ReturnType<typeof setTimeout> | undefined;

  function getFilterState(search = urlSyncSearchQuery): BoonFilterState {
    return {
      selectedGods,
      selectedTypes,
      selectedElements,
      coreFilter,
      olympDmgFilter,
      duoFilter,
      legendaryFilter,
      infusionFilter,
      searchQuery: search,
    };
  }

  function applyFilterState(state: BoonFilterState) {
    selectedGods = state.selectedGods;
    selectedTypes = state.selectedTypes;
    selectedElements = state.selectedElements;
    coreFilter = state.coreFilter;
    olympDmgFilter = state.olympDmgFilter;
    duoFilter = state.duoFilter;
    legendaryFilter = state.legendaryFilter;
    infusionFilter = state.infusionFilter;
    searchQuery = state.searchQuery;
    urlSyncSearchQuery = state.searchQuery;
  }

  function isBoonsPath(pathname: string): boolean {
    return pathname === "/hades2/boons" || pathname.endsWith("/hades2/boons");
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
    applyFilterState(parseBoonFiltersFromSearchParams(location.searchParams));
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
    if (boonFilterUrlMatchesState(state, location)) return;

    syncingToUrl = true;
    const href = buildBoonFilterReplaceHref(state, "/hades2/boons");
    const search = href.includes("?") ? href.slice(href.indexOf("?")) : "";
    replaceState(
      resolve(
        search ? `/hades2/boons${search as `?${string}`}` : "/hades2/boons",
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

  function closeMenus() {
    openMenu = null;
  }

  function closeMenu(menu: MenuKey) {
    if (openMenu === menu) openMenu = null;
  }

  function toggleMenu(menu: MenuKey) {
    openMenu = openMenu === menu ? null : menu;
  }

  function getLiveShareState(): BoonFilterState {
    return getFilterState(searchQuery);
  }

  function getToggleStyles(state: boolean | null): string {
    if (state === true)
      return "bg-selected border-edge-accent/70 text-title shadow-[inset_0_1px_0_rgba(70,240,143,0.15)]";
    if (state === false)
      return "bg-excluded border-excluded-edge text-muted line-through opacity-70";
    return "bg-inset border-edge-strong text-copy hover:border-edge-accent/40";
  }

  const filterChip =
    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs sm:text-sm font-sans transition-all";

  let filteredBoons = $derived.by(() => {
    const godsSet = selectedGods.length > 0 ? new Set(selectedGods) : null;
    const typesSet = selectedTypes.length > 0 ? new Set(selectedTypes) : null;
    const elementsSet =
      selectedElements.length > 0 ? new Set(selectedElements) : null;

    const searchLower = searchQuery.toLowerCase().trim();
    const searchWords =
      searchLower.length > 0 ? searchLower.split(/\s+/) : null;

    return boonIndex.filter(({ boon, searchText }) => {
      if (godsSet && !boon.gods.some((god) => godsSet.has(god))) return false;
      if (typesSet && !typesSet.has(boon.type as string)) return false;
      if (elementsSet && !elementsSet.has(boon.element ?? null)) return false;
      if (coreFilter !== null && boon.is_core !== coreFilter) return false;
      if (
        olympDmgFilter !== null &&
        boon.deals_olympian_damage !== olympDmgFilter
      )
        return false;
      if (duoFilter !== null && (boon.type === "Duo") !== duoFilter)
        return false;
      if (
        legendaryFilter !== null &&
        (boon.type === "Legendary") !== legendaryFilter
      )
        return false;
      if (
        infusionFilter !== null &&
        (boon.type === "Infusion") !== infusionFilter
      )
        return false;
      if (
        searchWords &&
        !searchWords.every((word) => searchText.includes(word))
      )
        return false;
      return true;
    });
  });

  let hasActiveFilters = $derived(
    selectedGods.length > 0 ||
      selectedTypes.length > 0 ||
      selectedElements.length > 0 ||
      coreFilter !== null ||
      olympDmgFilter !== null ||
      duoFilter !== null ||
      legendaryFilter !== null ||
      infusionFilter !== null ||
      searchQuery.trim().length > 0,
  );

  function commitFilterChange(mutate: () => void) {
    syncSearchNow();
    mutate();
    pushFiltersToUrl();
  }

  function toggleInList<T>(list: T[], value: T): T[] {
    return list.includes(value)
      ? list.filter((item) => item !== value)
      : [...list, value];
  }

  function cycleTriState(
    current: boolean | null,
    set: (value: boolean | null) => void,
  ) {
    commitFilterChange(() =>
      set(current === null ? true : current === true ? false : null),
    );
  }

  function clearFilters() {
    commitFilterChange(() => {
      selectedGods = [];
      selectedTypes = [];
      selectedElements = [];
      coreFilter = null;
      olympDmgFilter = null;
      duoFilter = null;
      legendaryFilter = null;
      infusionFilter = null;
      searchQuery = "";
    });
    closeMenus();
  }

  function addGodFilter(god: string) {
    if (selectedGods.includes(god)) return;
    commitFilterChange(() => (selectedGods = [...selectedGods, god]));
  }

  function toggleGodFilter(god: string) {
    commitFilterChange(() => (selectedGods = toggleInList(selectedGods, god)));
  }

  function toggleTypeFilter(type: string) {
    commitFilterChange(
      () => (selectedTypes = toggleInList(selectedTypes, type)),
    );
  }

  function toggleElementFilter(element: string | null) {
    commitFilterChange(
      () => (selectedElements = toggleInList(selectedElements, element)),
    );
  }

  let godOptions = $derived(
    BOON_GODS.map((god) => ({
      label: god,
      checked: selectedGods.includes(god),
      onToggle: () => toggleGodFilter(god),
    })),
  );
  let typeOptions = $derived(
    BOON_TYPES.map((type) => ({
      label: type,
      checked: selectedTypes.includes(type),
      onToggle: () => toggleTypeFilter(type),
    })),
  );
  let elementOptions = $derived(
    BOON_ELEMENTS.map((element) => {
      const value = element === "None" ? null : element;
      return {
        label: element,
        checked: selectedElements.includes(value),
        onToggle: () => toggleElementFilter(value),
      };
    }),
  );
</script>

{#snippet filterMenu(
  key: MenuKey,
  label: string,
  widthClass: string,
  options: { label: string; checked: boolean; onToggle: () => void }[],
)}
  {const count = $derived(options.filter((option) => option.checked).length)}
  <div class="relative" {@attach clickOutside(() => closeMenu(key))}>
    <button
      type="button"
      aria-expanded={openMenu === key}
      aria-haspopup="true"
      onclick={() => toggleMenu(key)}
      class="{filterChip} {count > 0
        ? 'bg-selected border-edge-accent/60 text-title'
        : 'bg-inset border-edge-strong text-copy hover:border-edge-accent/40'}"
    >
      <span class="text-[0.65rem] uppercase tracking-widest text-accent">
        {label}
      </span>
      {#if count > 0}
        <span class="text-title">({count})</span>
      {/if}
      <span class="text-[0.55rem] opacity-60">
        {openMenu === key ? "▲" : "▼"}
      </span>
    </button>

    {#if openMenu === key}
      <div
        class="absolute left-1/2 z-30 mt-1.5 flex max-h-56 {widthClass} -translate-x-1/2 flex-col overflow-y-auto rounded-md border border-edge-strong bg-surface p-1.5 shadow-[0_4px_24px_rgba(0,0,0,0.7)]"
      >
        {#each options as option (option.label)}
          <FilterCheckbox
            label={option.label}
            checked={option.checked}
            onToggle={option.onToggle}
          />
        {/each}
      </div>
    {/if}
  </div>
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
    class="{filterChip} {getToggleStyles(value)}"
    onclick={() => cycleTriState(value, set)}
  >
    <span class="text-[0.65rem] uppercase tracking-widest">{label}</span>
  </button>
{/snippet}

<svelte:window
  onkeydown={(e) => {
    if (e.key === "Escape" && openMenu) closeMenus();
  }}
/>
<Container>
  <div class="w-full max-w-300 mx-auto text-ink p-2 sm:p-3 font-serif">
    <header class="flex flex-col pb-1.5 border-b border-edge-soft mb-2">
      <h1
        class="text-title font-serif text-2xl sm:text-3xl font-normal uppercase tracking-widest m-0 drop-shadow-[0_0_10px_rgba(204,255,144,0.3)]"
      >
        Boons
      </h1>
      <p
        class="text-[0.7rem] sm:text-xs text-muted font-sans mt-0.5 tracking-wide leading-snug"
      >
        Browse and filter all boons in Hades 2. Use search or filters to narrow
        results.
      </p>
    </header>

    <div class="mb-2 flex justify-center">
      <div
        class="inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-md border border-edge border-l-[3px] bg-linear-to-r from-card-start to-card-end p-2 shadow-panel"
        style="border-left-color: #46f08f;"
      >
        {@render filterMenu("gods", "Gods & Characters", "w-44", godOptions)}

        <label
          class="inline-flex min-w-28 items-center gap-2 rounded-md border border-edge-strong bg-selected px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(70,240,143,0.08)] focus-within:border-edge-accent focus-within:ring-1 focus-within:ring-action/60 sm:min-w-40"
        >
          <span class="text-accent text-xs" aria-hidden="true">⌕</span>
          <input
            class="min-w-0 w-full bg-transparent text-sm text-ink placeholder:text-placeholder focus:outline-none font-sans"
            type="search"
            bind:value={searchQuery}
            placeholder="Search boons..."
          />
        </label>

        {@render filterMenu("type", "Type", "w-40", typeOptions)}
        {@render filterMenu("elements", "Element", "w-36", elementOptions)}

        {@render triFilter("Duo", duoFilter, (v) => (duoFilter = v))}
        {@render triFilter(
          "Legendary",
          legendaryFilter,
          (v) => (legendaryFilter = v),
        )}
        {@render triFilter(
          "Infusion",
          infusionFilter,
          (v) => (infusionFilter = v),
        )}
        {@render triFilter("Core", coreFilter, (v) => (coreFilter = v))}
        {@render triFilter(
          "Olympian DMG",
          olympDmgFilter,
          (v) => (olympDmgFilter = v),
        )}

        <button
          type="button"
          class="{filterChip} {hasActiveFilters
            ? 'border-edge-strong bg-transparent text-accent hover:bg-surface-hover hover:border-edge-hover'
            : 'border-edge bg-transparent text-muted opacity-75 cursor-default'}"
          disabled={!hasActiveFilters}
          onclick={clearFilters}
        >
          <span class="text-[0.65rem] uppercase tracking-widest">Clear</span>
        </button>

        <ShareMenu
          open={openMenu === "share"}
          onToggle={() => toggleMenu("share")}
          onClose={() => closeMenu("share")}
          getShareData={() => {
            const state = getLiveShareState();
            return {
              url: buildShareUrl(state, SITE_ORIGIN),
              summary: buildShareSummary(state, filteredBoons.length),
            };
          }}
          buttonClass="{filterChip} bg-inset border-edge-strong text-copy hover:border-edge-accent/40"
          menuClass="bg-surface"
          itemClass="text-copy hover:bg-surface-hover hover:text-ink"
        />
      </div>
    </div>

    <p
      class="mb-2 text-center text-[0.65rem] uppercase tracking-widest text-muted font-sans"
    >
      Showing {filteredBoons.length} of {boonIndex.length}
    </p>

    {#if filteredBoons.length === 0}
      <div
        class="rounded-md border border-edge border-l-[3px] bg-linear-to-r from-card-start to-card-end px-4 py-10 text-center shadow-panel"
        style="border-left-color: #46f08f;"
      >
        <p
          class="text-title font-serif text-lg uppercase tracking-wide m-0"
        >
          No boons match
        </p>
        <p class="mt-1.5 text-sm text-muted font-sans">
          Try adjusting your search or filters.
        </p>
      </div>
    {:else}
      <div
        class="grid grid-cols-1 min-[450px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-1.5 items-stretch"
      >
        {#each filteredBoons as { id, boon } (id)}
          <Boon {boon} onGodFilter={addGodFilter} />
        {/each}
      </div>
    {/if}
  </div>
</Container>
