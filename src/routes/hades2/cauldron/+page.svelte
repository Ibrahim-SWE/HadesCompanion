<script lang="ts">
  import {progress} from "#lib/profiles.ts";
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
  let incantationFilter = $state<"all" | "locked" | "unlocked">("all");
  let showResetConfirm = $state(false);
  let resetTrigger = $state<HTMLButtonElement | undefined>();
  let cancelButton = $state<HTMLButtonElement | undefined>();
  let ready = $state(false);
  let loadedSuccessfully = false;

  function loadProgress() {
    let ok = true;
    try {
      const raw = progress.getItem(INCANTATIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          unlockedIncantations = parsed.filter(
            (v): v is string => typeof v === "string",
          );
        } else {
          ok = false;
        }
      } else {
        unlockedIncantations = [];
      }
    } catch {
      ok = false;
    }
    try {
      const filterRaw = progress.getItem(FILTER_STORAGE_KEY);
      if (
        filterRaw === "all" ||
        filterRaw === "locked" ||
        filterRaw === "unlocked"
      ) {
        incantationFilter = filterRaw;
      } else if (!filterRaw) {
        incantationFilter = "all";
      }
    } catch {
      ok = false;
    }
    loadedSuccessfully = ok;
    ready = ok;
  }

  // --- localStorage persistence ---
  onMount(() => {
    loadProgress();
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === "hades2:active" ||
        e.key.endsWith(INCANTATIONS_STORAGE_KEY) ||
        e.key.endsWith(FILTER_STORAGE_KEY)
      ) {
        loadProgress();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  });

  $effect(() => {
    if (!browser || !ready || !loadedSuccessfully) return;
    try {
      progress.setItem(
        INCANTATIONS_STORAGE_KEY,
        JSON.stringify(unlockedIncantations),
      );
    } catch {
      /* Storage unavailable */
    }
  });

  $effect(() => {
    if (!browser || !ready || !loadedSuccessfully) return;
    try {
      progress.setItem(FILTER_STORAGE_KEY, incantationFilter);
    } catch {
      /* Storage unavailable */
    }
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
    queueMicrotask(() => cancelButton?.focus());
  }

  function confirmReset() {
    unlockedIncantations = [];
    showResetConfirm = false;
    resetTrigger?.focus();
  }

  function cancelReset() {
    showResetConfirm = false;
    resetTrigger?.focus();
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

  let unlockedCount = $derived(unlockedIncantations.length);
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
        class="inline-flex items-center gap-1 bg-[#1a3a25] px-1.5 py-0.5 lg:px-2 lg:py-1 rounded border border-[#2d5a3c] shrink-0"
        title={req.title}
      >
        <span
          class="text-xs lg:text-sm font-bold text-[#ccff90] font-mono leading-none"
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
      class="relative w-14 h-14 sm:w-16 sm:h-16 lg:w-24 lg:h-24 shrink-0 bg-black rounded-lg border border-[#1a3a25] flex items-center justify-center p-1.5 sm:p-2 shadow-[0_0_15px_rgba(0,0,0,0.8)]"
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
      class="text-[#ccff90] font-serif text-xs sm:text-sm lg:text-base uppercase tracking-wide leading-tight wrap-break-word min-w-0"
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
      class="relative w-14 h-14 shrink-0 bg-black rounded-lg border border-[#1a3a25] flex items-center justify-center p-1.5 shadow-[0_0_15px_rgba(0,0,0,0.8)]"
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
        class="text-[#ccff90] font-serif text-sm uppercase tracking-wide m-0 leading-tight"
      >
        {name}
      </h3>
      <p class="text-[#e5f4e7] font-sans leading-snug mt-1 m-0">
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
    class="text-[0.65rem] uppercase tracking-wider text-[#8da693] font-sans block mb-1"
  >
    {label}
  </span>
{/snippet}

{#snippet mobileCardShell(children: Snippet, isUnlocked: boolean)}
  <article
    class="bg-linear-to-r border border-[#1c3623] border-l-[3px] rounded-md p-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.5)] transition-all {isUnlocked
      ? 'from-[#1e4a30] to-[#2d6a45] brightness-125 shadow-[0_2px_10px_rgba(0,0,0,0.5),0_0_18px_rgba(70,240,143,0.35)]'
      : 'from-[#0c100d] to-[#0f140f] opacity-85 saturate-75'} cursor-pointer hover:border-[#46f08f]/50 hover:shadow-[0_2px_14px_rgba(70,240,143,0.1)]"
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
    <span class="text-[#8da693]">—</span>
  {/if}
{/snippet}

{#snippet timeValue(time: number)}
  <span
    class="inline-flex items-center justify-center gap-1 text-[#ccff90] font-mono text-xs sm:text-sm lg:text-base"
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
  <div class="max-w-300 mx-auto text-[#e5f4e7] p-2 sm:p-3 font-serif">
    <header class="flex flex-col pb-1.5 border-b border-[#58ffa5]/25 mb-2">
      <h1
        class="text-[#ccff90] font-serif text-2xl sm:text-3xl font-normal uppercase tracking-widest m-0 drop-shadow-[0_0_10px_rgba(204,255,144,0.3)]"
      >
        The Cauldron
      </h1>
      <p
        class="text-[0.7rem] sm:text-xs text-[#8da693] font-sans mt-0.5 tracking-wide leading-snug"
      >
        Alchemy recipes and incantations brewed at The Cauldron. See information, costs,
        effects, and unlock requirements.
      </p>
    </header>

    <section class="mb-3">
      <h2
        class="text-[#ccff90] text-base uppercase tracking-widest m-0 mb-2 font-normal"
      >
        Alchemy
      </h2>
      <div
        class="lg:border lg:border-[#1c3623] lg:border-l-[3px] lg:bg-linear-to-r lg:from-[#0a140d] lg:to-[#0d1c13] lg:rounded-md lg:shadow-[0_2px_10px_rgba(0,0,0,0.5)]"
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
                <div class="w-full h-px bg-white/5 my-2.5"></div>
                <div class="grid grid-cols-[1fr_auto] gap-3 items-end">
                  <div class="min-w-0">
                    {@render mobileMetaLabel("Cost")}
                    {@render resourceChips(recipe.cost, "start")}
                  </div>
                  <div class="shrink-0 text-right">
                    <span
                      class="text-[0.65rem] uppercase tracking-wider text-[#8da693] font-sans block mb-1"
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
            class="hidden lg:table w-full table-fixed text-xs lg:text-sm text-left text-[#b3c2b7] font-sans leading-snug"
          >
            <colgroup>
              <col class="w-[40%]" />
              <col class="w-[28%]" />
              <col class="w-[24%]" />
              <col class="w-[8%]" />
            </colgroup>
            <thead>
              <tr
                class="border-b border-white/5 text-[#8da693] text-[0.7rem] lg:text-xs uppercase tracking-wider"
              >
                <th class="py-2 px-2.5 font-normal">Recipe</th>
                <th class="py-2 px-2.5 font-normal text-center">Effect</th>
                <th class="py-2 px-2.5 font-normal text-center">Cost</th>
                <th class="py-2 px-2.5 font-normal text-center">Time</th>
              </tr>
            </thead>
            <tbody>
              {#each visibleAlchemy as [, recipe] (recipe.name)}
                <tr class="border-b border-white/5 last:border-0">
                  <td class="py-2 px-2.5 align-middle min-w-0">
                    {@render itemIcon(
                      recipe.name,
                      recipe.image_path,
                      loadAlchemyImage,
                    )}
                  </td>
                  <td
                    class="py-2 px-2.5 align-middle text-center leading-snug min-w-0 text-[#e5f4e7]"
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
              class="absolute bottom-0 left-0 right-0 h-16 lg:h-12 bg-linear-to-t from-[#0a140d] lg:from-[#0d1c13] to-transparent pointer-events-none"
            ></div>
          {/if}
        </div>

        <!-- Expand / Collapse button -->
        <div class="flex justify-center py-2 border-t border-white/5">
          <button
            class="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs uppercase tracking-wider text-[#8da693] hover:text-[#ccff90] bg-transparent border border-[#2d5a3c] hover:border-[#46f08f] rounded transition-colors cursor-pointer font-sans"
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
        class="text-[#ccff90] text-base uppercase tracking-widest m-0 mb-2 font-normal"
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
                ? 'border-[#46f08f] bg-[#46f08f]/15 text-[#ccff90] shadow-[0_0_10px_rgba(70,240,143,0.25)]'
                : 'border-[#1c3623] bg-[#0a140d] text-[#8da693] hover:border-[#46f08f]/50 hover:text-[#ccff90]'}"
            >
              {filter.label}
            </button>
            {#if i === 0}
              <label
                class="flex items-center gap-2 rounded border border-[#1c3623] bg-[#0a140d] px-2.5 py-1 shadow-[inset_0_1px_0_rgba(70,240,143,0.08)] focus-within:border-[#46f08f] focus-within:ring-1 focus-within:ring-[#46f08f]/60"
              >
                <span
                  class="text-[#46f08f] text-xs shrink-0"
                  aria-hidden="true"
                  >⌕</span
                >
                <input
                  type="search"
                  bind:value={searchQuery}
                  placeholder="Search incantations…"
                  aria-label="Search incantations"
                  class="min-w-0 w-28 sm:w-44 bg-transparent text-[0.7rem] font-sans text-[#e5f4e7] placeholder:text-[#8da693] focus:outline-none"
                />
              </label>
            {/if}
          {/each}
          <button
            bind:this={resetTrigger}
            type="button"
            onclick={requestReset}
            class="px-2.5 py-1 rounded border border-[#ff5e7e]/40 text-[0.7rem] uppercase tracking-widest font-sans bg-[#2a0d12] text-[#ff8aa0] transition-all hover:border-[#ff5e7e] hover:text-[#ffadb8] hover:shadow-[0_0_10px_rgba(255,94,126,0.25)]"
          >
            Reset Progress
          </button>
        </div>
      </nav>

      <!-- Progress bar -->
      <div class="flex items-center gap-2.5 mb-2">
        <div
          class="flex-1 h-2 rounded-full bg-[#0a140d] border border-[#1c3623] overflow-hidden"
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
          class="text-[0.7rem] font-sans text-[#a4bea9] tabular-nums whitespace-nowrap tracking-wide"
        >
          {unlockedCount} / {totalCount} unlocked ({progressPercent}%)
        </span>
      </div>

      <div
        class="lg:border lg:border-[#1c3623] lg:border-l-[3px] lg:bg-linear-to-r lg:from-[#0a140d] lg:to-[#0d1c13] lg:rounded-md lg:shadow-[0_2px_10px_rgba(0,0,0,0.5)] lg:overflow-hidden"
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
                <div class="w-full h-px bg-white/5 my-2.5"></div>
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
                          class="text-[#46f08f] text-[0.6rem] uppercase tracking-wider font-sans"
                        >
                          ✓ unlocked
                        </span>
                      {/if}
                    </div>
                    <p class="m-0 text-[#e5f4e7] font-sans leading-snug">
                      {@render prerequisitesRich(item.prerequisites_rich)}
                    </p>
                  </div>
                </div>
              {/snippet}
            </div>
          {:else}
            <p class="py-6 px-3 text-center text-[#8da693] font-sans m-0">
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
          class="hidden lg:table w-full table-fixed text-xs lg:text-sm text-left text-[#b3c2b7] font-sans leading-snug"
        >
          <colgroup>
            <col class="w-[36%]" />
            <col class="w-[22%]" />
            <col class="w-[18%]" />
            <col class="w-[24%]" />
          </colgroup>
          <thead>
            <tr
              class="border-b border-white/5 text-[#8da693] text-[0.7rem] lg:text-xs uppercase tracking-wider"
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
                class="border-b border-white/5 last:border-0 cursor-pointer transition-all {isUnlocked
                  ? 'brightness-110 bg-[#1a3a25]/60'
                  : 'opacity-85 saturate-75'} hover:bg-white/2"
              >
                <td class="py-2 px-2.5 align-middle min-w-0">
                  <div class="flex items-center gap-2">
                    {#if isUnlocked}
                      <span class="text-[#46f08f] text-xs shrink-0" aria-hidden="true">✓</span>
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
                <td class="py-2 px-2.5 align-middle text-center leading-snug min-w-0 text-[#e5f4e7]">
                  <BoonDescriptionRich
                    parts={item.description_rich}
                    imageClass="inline-block h-[1.45em] w-auto object-contain align-middle"
                  />
                </td>
                <td class="py-2 px-2.5 align-middle text-center">
                  {@render resourceChips(item.unlock_requirements)}
                </td>
                <td
                  class="py-2 px-2.5 align-middle text-center min-w-0 text-[#e5f4e7] leading-snug"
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
                  class="py-6 px-3 text-center text-[#8da693] font-sans"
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
<svelte:window
  onkeydown={(e) => {
    if (showResetConfirm && e.key === "Escape") cancelReset();
  }}
/>

{#if showResetConfirm}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-[fade-in_0.15s_ease-out]"
    role="presentation"
    onclick={cancelReset}
    onkeydown={(e) => {
      if (e.key === "Escape") cancelReset();
    }}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-confirm-title"
      aria-describedby="reset-confirm-body"
      tabindex="-1"
      class="bg-linear-to-b from-[#0a140d] to-[#0d1c13] border border-[#ff5e7e]/40 rounded-lg p-4 sm:p-5 max-w-sm w-full shadow-[0_0_30px_rgba(255,94,126,0.25),0_8px_30px_rgba(0,0,0,0.6)] animate-[pop-in_0.18s_ease-out] focus:outline-none"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => {
        if (e.key === "Escape") cancelReset();
      }}
    >
      <div class="flex items-start gap-3 mb-3">
        <div
          class="w-9 h-9 shrink-0 rounded-full border border-[#ff5e7e]/50 bg-[#2a0d12] flex items-center justify-center text-[#ff8aa0] text-lg font-serif"
          aria-hidden="true"
        >
          !
        </div>
        <div class="min-w-0">
          <h2
            id="reset-confirm-title"
            class="text-[#ffadb8] font-serif text-base sm:text-lg uppercase tracking-widest m-0 leading-tight"
          >
            Are you sure?
          </h2>
          <p
            id="reset-confirm-body"
            class="text-[#a4bea9] font-sans text-xs sm:text-sm leading-snug m-0 mt-1"
          >
            This will clear all unlocked incantations. This cannot be undone.
          </p>
        </div>
      </div>
      <div class="flex justify-end gap-2 mt-4">
        <button
          bind:this={cancelButton}
          type="button"
          onclick={cancelReset}
          class="px-3 py-1.5 rounded border border-[#1c3623] text-[0.7rem] uppercase tracking-widest font-sans bg-[#0a140d] text-[#8da693] cursor-pointer transition-all hover:border-[#46f08f]/50 hover:text-[#ccff90]"
        >
          Cancel
        </button>
        <button
          type="button"
          onclick={confirmReset}
          class="px-3 py-1.5 rounded border border-[#ff5e7e] text-[0.7rem] uppercase tracking-widest font-sans bg-[#2a0d12] text-[#ffadb8] cursor-pointer transition-all hover:bg-[#3a1018] hover:shadow-[0_0_12px_rgba(255,94,126,0.4)]"
        >
          Reset
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  @keyframes fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
  @keyframes pop-in {
    from {
      opacity: 0;
      transform: scale(0.94);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
</style>
