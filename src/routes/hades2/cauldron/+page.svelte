<script lang="ts">
  import {
    readStringArray,
    readUnlockFilter,
    watchProgressStorage,
    writeProgress,
    type UnlockFilter,
  } from "#lib/stored-progress.svelte.ts";
  import ConfirmDialog from "#lib/components/ConfirmDialog.svelte";
  import { browser } from "$app/env";
  import { onMount } from "svelte";
  import BoonDescriptionRich from "#lib/components/BoonDescriptionRich.svelte";
  import Container from "#lib/components/Container.svelte";
  import LazyEnhancedImg from "#lib/components/LazyEnhancedImg.svelte";
  import LazyMiscImg from "#lib/components/LazyMiscImg.svelte";
  import { loadAlchemyImage } from "#lib/assets/alchemyImages.ts";
  import { loadIncantationImage } from "#lib/assets/incantationImages.ts";
  import alchemyData from "#lib/data/hades2/alchemy.json";
  import incantationsData from "#lib/data/hades2/incantations.json";
  import type {
    AlchemyRecipe,
    DescriptionPart,
    Incantation,
    ResourceCost,
  } from "#lib/types/hades2.ts";
  import type { Snippet } from "svelte";

  const alchemyRecipes = Object.entries(alchemyData) as [
    string,
    AlchemyRecipe,
  ][];

  const incantations = Object.entries(incantationsData) as [
    string,
    Incantation,
  ][];

  function richPartsSearchText(parts: DescriptionPart[] | null): string {
    if (!parts) return "";

    return parts
      .map((part) => (part.type === "image" ? part.name : part.value))
      .join(" ");
  }

  let searchQuery = $state("");
  let alchemyExpanded = $state(false);

  const visibleAlchemy = $derived(
    alchemyExpanded ? alchemyRecipes : alchemyRecipes.slice(0, 2),
  );

  // --- Incantation tracking state ---
  const INCANTATIONS_STORAGE_KEY = "hades2:unlocked-incantations";
  const FILTER_STORAGE_KEY = "hades2:incantations-filter";

  let unlockedIncantations = $state<string[]>([]);
  let unlockedSet = $derived(new Set(unlockedIncantations));
  let incantationFilter = $state<UnlockFilter>("all");
  let showResetConfirm = $state(false);
  let ready = $state(false);
  let loadedSuccessfully = false;

  function loadProgress() {
    const unlockedRes = readStringArray(INCANTATIONS_STORAGE_KEY);
    if (unlockedRes.ok) unlockedIncantations = unlockedRes.value;
    const filterRes = readUnlockFilter(FILTER_STORAGE_KEY);
    if (filterRes.ok && filterRes.value) incantationFilter = filterRes.value;
    loadedSuccessfully = unlockedRes.ok && filterRes.ok;
    ready = loadedSuccessfully;
  }

  // --- localStorage persistence ---
  onMount(() => {
    loadProgress();
    return watchProgressStorage(
      "hades2",
      [INCANTATIONS_STORAGE_KEY, FILTER_STORAGE_KEY],
      loadProgress,
    );
  });

  $effect(() => {
    if (!browser || !ready || !loadedSuccessfully) return;
    writeProgress(
      INCANTATIONS_STORAGE_KEY,
      JSON.stringify(unlockedIncantations),
    );
  });

  $effect(() => {
    if (!browser || !ready || !loadedSuccessfully) return;
    writeProgress(FILTER_STORAGE_KEY, incantationFilter);
  });

  // --- Toggle logic ---
  function toggleIncantation(name: string) {
    if (unlockedSet.has(name)) {
      unlockedIncantations = unlockedIncantations.filter((n) => n !== name);
    } else {
      unlockedIncantations = [...unlockedIncantations, name];
    }
  }

  function requestReset() {
    showResetConfirm = true;
  }

  function confirmReset() {
    unlockedIncantations = [];
  }

  function handleIncantationKeydown(event: KeyboardEvent, name: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleIncantation(name);
    }
  }

  // --- Derived filter, progress, and preresolvers ---
  const incantationIndex = incantations.map(([id, item]) => ({
    id,
    item,
    searchText: [
      item.name,
      item.description,
      richPartsSearchText(item.prerequisites_rich),
      ...item.unlock_requirements.map((req) => req.title),
    ]
      .join(" ")
      .toLowerCase(),
  }));

  const filteredIncantations = $derived.by(() => {
    const query = searchQuery.toLowerCase().trim();
    return incantationIndex.filter((entry) => {
      // Apply lock filter
      if (
        incantationFilter === "locked" &&
        unlockedSet.has(entry.item.name)
      ) return false;
      if (
        incantationFilter === "unlocked" &&
        !unlockedSet.has(entry.item.name)
      ) return false;
      // Apply search query
      if (query) {
        const words = query.split(/\s+/);
        return words.every((word) => entry.searchText.includes(word));
      }
      return true;
    });
  });

  let unlockedCount = $derived(
    incantations.filter(([, item]) => unlockedSet.has(item.name)).length,
  );
  let totalCount = $derived(incantations.length);
  let progressPercent = $derived(
    totalCount === 0 ? 0 : Math.round((unlockedCount / totalCount) * 100),
  );

  let progressFromColor = $derived(
    `hsl(140 ${50 + progressPercent * 0.4}% ${22 + progressPercent * 0.3}%)`,
  );
  let progressToColor = $derived(
    `hsl(140 ${65 + progressPercent * 0.3}% ${35 + progressPercent * 0.35}%)`,
  );
  let progressGlow = $derived(
    `0 0 ${2 + progressPercent * 0.4}px hsla(140, 90%, 55%, ${progressPercent * 0.006})`,
  );

  const filterButtons: { id: typeof incantationFilter; label: string }[] = [
    { id: "all", label: "Show All" },
    { id: "locked", label: "Show Locked" },
    { id: "unlocked", label: "Show Unlocked" },
  ];
</script>

{#snippet resourceChips(costs: ResourceCost[], align: "start" | "center" = "center")}
  <div
    class="flex flex-wrap gap-1 {align === 'start'
      ? 'justify-start'
      : 'justify-center'}"
  >
    {#each costs as req, i (i)}
      <span
        class="inline-flex items-center gap-1 bg-active px-1.5 py-0.5 lg:px-2 lg:py-1 rounded border border-edge-strong shrink-0"
        title={req.title}
      >
        <span
          class="text-xs lg:text-sm font-bold text-title font-mono leading-none"
        >
          {req.amount}
        </span>
        <LazyMiscImg
          file={req.image_path}
          alt={req.title}
          class="w-4 h-4 lg:w-5 lg:h-5 object-contain"
        />
      </span>
    {/each}
  </div>
{/snippet}

{#snippet itemIcon(
  name: string,
  imagePath: string,
  loadImage: (path: string) => ReturnType<typeof loadAlchemyImage>,
)}
  <div class="flex items-center gap-3 min-w-0">
    <div
      class="relative w-14 h-14 sm:w-16 sm:h-16 lg:w-24 lg:h-24 shrink-0 bg-black rounded-lg border border-edge-muted flex items-center justify-center p-1.5 sm:p-2 shadow-[0_0_15px_rgba(0,0,0,0.8)]"
    >
      <LazyEnhancedImg
        load={() => loadImage(imagePath)}
        alt={name}
        class="w-full h-full object-contain drop-shadow-lg"
        placeholderClass="w-full h-full"
        sizes="96px"
      />
      <div
        class="absolute inset-0 shadow-[inset_0_0_10px_rgba(0,0,0,0.8)] pointer-events-none rounded-lg"
      ></div>
    </div>
    <span
      class="text-title font-serif text-xs sm:text-sm lg:text-base uppercase tracking-wide leading-tight wrap-break-word min-w-0"
    >
      {name}
    </span>
  </div>
{/snippet}

{#snippet mobileCardHeader(
  name: string,
  imagePath: string,
  loadImage: (path: string) => ReturnType<typeof loadAlchemyImage>,
  descriptionRich: DescriptionPart[],
)}
  <div class="flex items-center gap-3">
    <div
      class="relative w-14 h-14 shrink-0 bg-black rounded-lg border border-edge-muted flex items-center justify-center p-1.5 shadow-[0_0_15px_rgba(0,0,0,0.8)]"
    >
      <LazyEnhancedImg
        load={() => loadImage(imagePath)}
        alt={name}
        class="w-full h-full object-contain drop-shadow-lg"
        placeholderClass="w-full h-full"
        sizes="56px"
      />
      <div
        class="absolute inset-0 shadow-[inset_0_0_10px_rgba(0,0,0,0.8)] pointer-events-none rounded-lg"
      ></div>
    </div>
    <div class="flex-1 min-w-0">
      <h3
        class="text-title font-serif text-sm uppercase tracking-wide m-0 leading-tight"
      >
        {name}
      </h3>
      <p class="text-ink font-sans leading-snug mt-1 m-0">
        <BoonDescriptionRich
          parts={descriptionRich}
          imageClass="inline-block h-[1.45em] w-auto object-contain align-middle"
        />
      </p>
    </div>
  </div>
{/snippet}

{#snippet mobileMetaLabel(label: string)}
  <span
    class="text-[0.65rem] uppercase tracking-wider text-muted font-sans block mb-1"
  >
    {label}
  </span>
{/snippet}

{#snippet mobileCardShell(children: Snippet, isUnlocked: boolean)}
  <article
    class="bg-linear-to-r border border-edge border-l-[3px] rounded-md p-2.5 shadow-panel transition-all {isUnlocked
      ? 'from-unlocked-start to-unlocked-end brightness-125 shadow-[0_2px_10px_rgba(0,0,0,0.5),0_0_18px_rgba(70,240,143,0.35)]'
      : 'from-locked-start to-locked-end opacity-85 saturate-75'} cursor-pointer hover:border-edge-hover hover:shadow-[0_2px_14px_rgba(70,240,143,0.1)]"
    style="border-left-color: #46f08f;"
  >
    {@render children()}
  </article>
{/snippet}

{#snippet prerequisitesRich(parts: DescriptionPart[] | null)}
  {#if parts}
    <BoonDescriptionRich
      {parts}
      imageClass="inline-block h-[1.45em] w-auto object-contain align-middle"
    />
  {:else}
    <span class="text-muted">—</span>
  {/if}
{/snippet}

{#snippet timeValue(time: number)}
  <span
    class="inline-flex items-center justify-center gap-1 text-title font-mono text-xs sm:text-sm lg:text-base"
  >
    {time}
    <LazyMiscImg
      file="whiles_time.webp"
      alt="Nights"
      title="Nights"
      class="w-4 h-4 lg:w-5 lg:h-5 object-contain"
    />
  </span>
{/snippet}

<Container>
  <div class="max-w-300 mx-auto text-ink p-2 sm:p-3 font-serif">
    <header class="flex flex-col pb-1.5 border-b border-edge-soft mb-2">
      <h1
        class="text-title font-serif text-2xl sm:text-3xl font-normal uppercase tracking-widest m-0 drop-shadow-[0_0_10px_rgba(204,255,144,0.3)]"
      >
        The Cauldron
      </h1>
      <p
        class="text-[0.7rem] sm:text-xs text-muted font-sans mt-0.5 tracking-wide leading-snug"
      >
        Alchemy recipes and incantations brewed at The Cauldron. See information, costs,
        effects, and unlock requirements.
      </p>
    </header>

    <section class="mb-3">
      <h2
        class="text-title text-base uppercase tracking-widest m-0 mb-2 font-normal"
      >
        Alchemy
      </h2>
      <div
        class="lg:border lg:border-edge lg:border-l-[3px] lg:bg-linear-to-r lg:from-card-start lg:to-card-end lg:rounded-md lg:shadow-panel"
        style="border-left-color: #46f08f;"
      >
        <!-- Collapsible wrapper -->
        <div
          class="relative {alchemyExpanded
            ? ''
            : 'max-h-[280px] lg:max-h-[180px] overflow-hidden'}"
        >
          <!-- Mobile cards -->
          <div
            class="lg:hidden p-1.5 space-y-1.5 text-xs sm:text-sm leading-snug"
          >
            {#each visibleAlchemy as [, recipe] (recipe.name)}
              {@render mobileCardShell(alchemyCard, false)}
              {#snippet alchemyCard()}
                {@render mobileCardHeader(
                  recipe.name,
                  recipe.image_path,
                  loadAlchemyImage,
                  recipe.description_rich,
                )}
                <div class="w-full h-px bg-wash my-2.5"></div>
                <div class="grid grid-cols-[1fr_auto] gap-3 items-end">
                  <div class="min-w-0">
                    {@render mobileMetaLabel("Cost")}
                    {@render resourceChips(recipe.cost, "start")}
                  </div>
                  <div class="shrink-0 text-right">
                    <span
                      class="text-[0.65rem] uppercase tracking-wider text-muted font-sans block mb-1"
                    >
                      Time
                    </span>
                    {@render timeValue(recipe.preparation_time)}
                  </div>
                </div>
              {/snippet}
            {/each}
          </div>

          <!-- Desktop table -->
          <table
            class="hidden lg:table w-full table-fixed text-xs lg:text-sm text-left text-copy font-sans leading-snug"
          >
            <colgroup>
              <col class="w-[40%]" />
              <col class="w-[28%]" />
              <col class="w-[24%]" />
              <col class="w-[8%]" />
            </colgroup>
            <thead>
              <tr
                class="border-b border-hairline text-muted text-[0.7rem] lg:text-xs uppercase tracking-wider"
              >
                <th class="py-2 px-2.5 font-normal">Recipe</th>
                <th class="py-2 px-2.5 font-normal text-center">Effect</th>
                <th class="py-2 px-2.5 font-normal text-center">Cost</th>
                <th class="py-2 px-2.5 font-normal text-center">Time</th>
              </tr>
            </thead>
            <tbody>
              {#each visibleAlchemy as [, recipe] (recipe.name)}
                <tr class="border-b border-hairline last:border-0">
                  <td class="py-2 px-2.5 align-middle min-w-0">
                    {@render itemIcon(
                      recipe.name,
                      recipe.image_path,
                      loadAlchemyImage,
                    )}
                  </td>
                  <td
                    class="py-2 px-2.5 align-middle text-center leading-snug min-w-0 text-ink"
                  >
                    <BoonDescriptionRich
                      parts={recipe.description_rich}
                      imageClass="inline-block h-[1.45em] w-auto object-contain align-middle"
                    />
                  </td>
                  <td class="py-2 px-2.5 align-middle text-center">
                    {@render resourceChips(recipe.cost)}
                  </td>
                  <td
                    class="py-2 px-2.5 align-middle text-center whitespace-nowrap"
                  >
                    {@render timeValue(recipe.preparation_time)}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>

          <!-- Gradient fade when collapsed -->
          {#if !alchemyExpanded}
            <div
              class="absolute bottom-0 left-0 right-0 h-16 lg:h-12 bg-linear-to-t from-card-start lg:from-inset to-transparent pointer-events-none"
            ></div>
          {/if}
        </div>

        <!-- Expand / Collapse button -->
        <div class="flex justify-center py-2 border-t border-hairline">
          <button
            class="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs uppercase tracking-wider text-muted hover:text-link-hover bg-transparent border border-edge-strong hover:border-focus-edge rounded transition-colors cursor-pointer font-sans"
            onclick={() => (alchemyExpanded = !alchemyExpanded)}
          >
            {alchemyExpanded ? "Collapse" : "Expand"}
            <span
              class="text-[0.65rem] leading-none transition-transform {alchemyExpanded
                ? 'rotate-180'
                : ''}"
              aria-hidden="true"
            >
              ▼
            </span>
          </button>
        </div>
      </div>
    </section>

    <section>
      <h2
        class="text-title text-base uppercase tracking-widest m-0 mb-2 font-normal"
      >
        Incantations
      </h2>

      <!-- Filter buttons -->
      <nav
        class="flex gap-1.5 mb-2 flex-wrap justify-center"
        aria-label="Filter incantations"
      >
        <div
          class="flex flex-wrap gap-1.5 justify-center"
          role="group"
          aria-label="Incantation filters"
        >
          {#each filterButtons as filter, i (filter.id)}
            <button
              type="button"
              onclick={() => (incantationFilter = filter.id)}
              aria-pressed={incantationFilter === filter.id ? "true" : "false"}
              class="px-2.5 py-1 rounded border text-[0.7rem] uppercase tracking-widest font-sans transition-all {incantationFilter ===
              filter.id
                ? 'border-edge-accent bg-glow text-title shadow-[0_0_10px_rgba(70,240,143,0.25)]'
                : 'border-edge bg-surface text-muted hover:border-edge-hover hover:text-link-hover'}"
            >
              {filter.label}
            </button>
            {#if i === 0}
              <label
                class="flex items-center gap-2 rounded border border-edge bg-surface px-2.5 py-1 shadow-[inset_0_1px_0_rgba(70,240,143,0.08)] focus-within:border-edge-accent focus-within:ring-1 focus-within:ring-action/60"
              >
                <span
                  class="text-accent text-xs shrink-0"
                  aria-hidden="true"
                  >⌕</span
                >
                <input
                  type="search"
                  bind:value={searchQuery}
                  placeholder="Search incantations…"
                  aria-label="Search incantations"
                  class="min-w-0 w-28 sm:w-44 bg-transparent text-[0.7rem] font-sans text-ink placeholder:text-placeholder focus:outline-none"
                />
              </label>
            {/if}
          {/each}
          <button
            type="button"
            onclick={requestReset}
            class="px-2.5 py-1 rounded border border-danger-edge/40 text-[0.7rem] uppercase tracking-widest font-sans bg-danger-surface text-negative transition-all hover:border-danger-edge hover:text-warning hover:shadow-[0_0_10px_rgba(255,94,126,0.25)]"
          >
            Reset Progress
          </button>
        </div>
      </nav>

      <!-- Progress bar -->
      <div class="flex items-center gap-2.5 mb-2">
        <div
          class="flex-1 h-2 rounded-full bg-surface border border-edge overflow-hidden"
          role="progressbar"
          aria-valuenow={unlockedCount}
          aria-valuemin="0"
          aria-valuemax={totalCount}
          aria-label="Incantation unlock progress"
        >
          <div
            class="h-full transition-all duration-500"
            style="width: {progressPercent}%; background: linear-gradient(to right, {progressFromColor}, {progressToColor}); box-shadow: {progressGlow};"
          ></div>
        </div>
        <span
          class="text-[0.7rem] font-sans text-caption tabular-nums whitespace-nowrap tracking-wide"
        >
          {unlockedCount} / {totalCount} unlocked ({progressPercent}%)
        </span>
      </div>

      <div
        class="lg:border lg:border-edge lg:border-l-[3px] lg:bg-linear-to-r lg:from-card-start lg:to-card-end lg:rounded-md lg:shadow-panel lg:overflow-hidden"
        style="border-left-color: #46f08f;"
      >
        <!-- Mobile cards -->
        <div class="lg:hidden p-1.5 space-y-1.5 text-xs sm:text-sm leading-snug">
          {#each filteredIncantations as { item } (item.name)}
            {const isUnlocked = $derived(unlockedSet.has(item.name))}
            <div
              role="button"
              tabindex="0"
              aria-pressed={isUnlocked ? "true" : "false"}
              aria-label="{item.name} — {isUnlocked
                ? 'unlocked, click to mark locked'
                : 'locked, click to mark unlocked'}"
              onclick={() => toggleIncantation(item.name)}
              onkeydown={(e) => handleIncantationKeydown(e, item.name)}
            >
              {@render mobileCardShell(mobileIncantationCard, isUnlocked)}
              {#snippet mobileIncantationCard()}
                {@render mobileCardHeader(
                  item.name,
                  item.image_path,
                  loadIncantationImage,
                  item.description_rich,
                )}
                <div class="w-full h-px bg-wash my-2.5"></div>
                <div class="space-y-2.5">
                  <div class="min-w-0">
                    {@render mobileMetaLabel("Requirements")}
                    {@render resourceChips(item.unlock_requirements, "start")}
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 mb-1">
                      {@render mobileMetaLabel("Prerequisites")}
                      {#if isUnlocked}
                        <span
                          class="text-accent text-[0.6rem] uppercase tracking-wider font-sans"
                        >
                          ✓ unlocked
                        </span>
                      {/if}
                    </div>
                    <p class="m-0 text-ink font-sans leading-snug">
                      {@render prerequisitesRich(item.prerequisites_rich)}
                    </p>
                  </div>
                </div>
              {/snippet}
            </div>
          {:else}
            <p class="py-6 px-3 text-center text-muted font-sans m-0">
              {#if searchQuery.trim()}
                No incantations match "{searchQuery.trim()}".
              {:else if incantationFilter === "unlocked"}
                No unlocked incantations yet. Click an incantation above to mark it as
                unlocked.
              {:else if incantationFilter === "locked"}
                Every incantation is unlocked. Nice work.
              {:else}
                No incantations to show.
              {/if}
            </p>
          {/each}
        </div>

        <!-- Desktop table -->
        <table
          class="hidden lg:table w-full table-fixed text-xs lg:text-sm text-left text-copy font-sans leading-snug"
        >
          <colgroup>
            <col class="w-[36%]" />
            <col class="w-[22%]" />
            <col class="w-[18%]" />
            <col class="w-[24%]" />
          </colgroup>
          <thead>
            <tr
              class="border-b border-hairline text-muted text-[0.7rem] lg:text-xs uppercase tracking-wider"
            >
              <th class="py-2 px-2.5 font-normal">Incantation</th>
              <th class="py-2 px-2.5 font-normal text-center">Effect</th>
              <th class="py-2 px-2.5 font-normal text-center">Requirements</th>
              <th class="py-2 px-2.5 font-normal text-center">Prerequisites</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredIncantations as { item } (item.name)}
              {const isUnlocked = $derived(unlockedSet.has(item.name))}
              <tr
                role="button"
                tabindex="0"
                aria-pressed={isUnlocked ? "true" : "false"}
                aria-label="{item.name} — {isUnlocked
                  ? 'unlocked, click to mark locked'
                  : 'locked, click to mark unlocked'}"
                onclick={() => toggleIncantation(item.name)}
                onkeydown={(e) => handleIncantationKeydown(e, item.name)}
                class="border-b border-hairline last:border-0 cursor-pointer transition-all {isUnlocked
                  ? 'brightness-110 bg-active/60'
                  : 'opacity-85 saturate-75'} hover:bg-white/2"
              >
                <td class="py-2 px-2.5 align-middle min-w-0">
                  <div class="flex items-center gap-2">
                    {#if isUnlocked}
                      <span class="text-accent text-xs shrink-0" aria-hidden="true">✓</span>
                    {/if}
                    <div class="min-w-0 flex-1">
                      {@render itemIcon(
                        item.name,
                        item.image_path,
                        loadIncantationImage,
                      )}
                    </div>
                  </div>
                </td>
                <td class="py-2 px-2.5 align-middle text-center leading-snug min-w-0 text-ink">
                  <BoonDescriptionRich
                    parts={item.description_rich}
                    imageClass="inline-block h-[1.45em] w-auto object-contain align-middle"
                  />
                </td>
                <td class="py-2 px-2.5 align-middle text-center">
                  {@render resourceChips(item.unlock_requirements)}
                </td>
                <td
                  class="py-2 px-2.5 align-middle text-center min-w-0 text-ink leading-snug"
                >
                  <p class="m-0 font-sans leading-snug">
                    {@render prerequisitesRich(item.prerequisites_rich)}
                  </p>
                </td>
              </tr>
            {:else}
              <tr>
                <td
                  colspan="4"
                  class="py-6 px-3 text-center text-muted font-sans"
                >
                  {#if searchQuery.trim()}
                    No incantations match "{searchQuery.trim()}".
                  {:else if incantationFilter === "unlocked"}
                    No unlocked incantations yet. Click an incantation above to mark it as
                    unlocked.
                  {:else if incantationFilter === "locked"}
                    Every incantation is unlocked. Nice work.
                  {:else}
                    No incantations to show.
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </div>
</Container>

<!-- Reset confirmation dialog -->
<ConfirmDialog
  bind:open={showResetConfirm}
  message="This will clear all unlocked incantations. This cannot be undone."
  onConfirm={confirmReset}
/>
