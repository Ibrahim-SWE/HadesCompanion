<script lang="ts">
  import { slug } from "#lib/reference.ts";
  import { effectValueColors } from "#lib/stat-colors.ts";
  import { parseFragment } from "#lib/selection-url.ts";
  import {
    readStringArray,
    readUnlockFilter,
    watchProgressStorage,
    writeProgress,
    type UnlockFilter,
  } from "#lib/stored-progress.svelte.ts";
  import ConfirmDialog from "#lib/components/ConfirmDialog.svelte";
  import type { DescriptionRich } from "#lib/types/hades2.ts";
  import { browser } from "$app/env";
  import { onMount } from "svelte";
  import Container from "#lib/components/Container.svelte";
  import LazyEnhancedImg from "#lib/components/LazyEnhancedImg.svelte";
  import LazyMiscImg from "#lib/components/LazyMiscImg.svelte";
  import BoonHover from "#lib/components/BoonHover.svelte";
  import { loadKeepsakeImage } from "#lib/assets/keepsakeImages.ts";
  import keepsakesData from "#lib/data/hades2/keepsakes.json";
  import godsData from "#lib/data/gods.json";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";

  const UNLOCKED_STORAGE_KEY = "hades2:unlocked-keepsakes";
  const FILTER_STORAGE_KEY = "hades2:keepsakes-filter";

  let unlockedKeepsakes = $state<string[]>([]);
  let unlockedSet = $derived(new Set(unlockedKeepsakes));
  let keepsakeFilter = $state<UnlockFilter>("all");
  let searchQuery = $state("");
  let ready = $state(false);
  let loadedSuccessfully = false;

  function loadProgress() {
    const unlockedRes = readStringArray(UNLOCKED_STORAGE_KEY);
    if (unlockedRes.ok) unlockedKeepsakes = unlockedRes.value;
    const filterRes = readUnlockFilter(FILTER_STORAGE_KEY);
    if (filterRes.ok && filterRes.value) keepsakeFilter = filterRes.value;
    loadedSuccessfully = unlockedRes.ok && filterRes.ok;
    ready = loadedSuccessfully;
  }

  onMount(() => {
    loadProgress();
    return watchProgressStorage(
      "hades2",
      [UNLOCKED_STORAGE_KEY, FILTER_STORAGE_KEY],
      loadProgress,
    );
  });

  $effect(() => {
    if (!browser || !ready || !loadedSuccessfully) return;
    writeProgress(UNLOCKED_STORAGE_KEY, JSON.stringify(unlockedKeepsakes));
  });

  $effect(() => {
    if (!browser || !ready || !loadedSuccessfully) return;
    writeProgress(FILTER_STORAGE_KEY, keepsakeFilter);
  });

  function toggleKeepsake(name: string) {
    if (unlockedSet.has(name)) {
      unlockedKeepsakes = unlockedKeepsakes.filter((n) => n !== name);
    } else {
      unlockedKeepsakes = [...unlockedKeepsakes, name];
    }
  }

  let showResetConfirm = $state(false);

  function requestReset() {
    showResetConfirm = true;
  }

  function confirmReset() {
    unlockedKeepsakes = [];
  }

  let activeKeepsake = $derived(parseFragment(page.url.hash, "#keepsake-"));

  $effect(() => {
    if (activeKeepsake) {
      const element = document.getElementById(`keepsake-${activeKeepsake}`);
      if (element) {
        const reduceMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        setTimeout(() => {
          element.scrollIntoView({
            behavior: reduceMotion ? "auto" : "smooth",
            block: "center",
          });
        }, 50);
      }
    }
  });

  type KeepsakeDetails = {
    name: string;
    image_file: string;
    provider: string;
    effect_values: string[];
    description_rich: DescriptionRich[];
  };

  const gods = Object.keys(godsData);
  const keepsakes = Object.entries(keepsakesData) as [
    string,
    KeepsakeDetails,
  ][];

  // A link from a god's page should work even when a saved filter hides the gift.
  let showLinkedGift = $derived(
    keepsakes.some(([, gift]) => gift.name === activeKeepsake),
  );
  const visibleFilter = $derived(showLinkedGift ? "all" : keepsakeFilter);

  function selectFilter(filter: UnlockFilter) {
    showLinkedGift = false;
    keepsakeFilter = filter;
  }

  let visibleKeepsakes = $derived(
    keepsakes.filter(([, details]) => {
      if (visibleFilter === "locked" && unlockedSet.has(details.name))
        return false;
      if (visibleFilter === "unlocked" && !unlockedSet.has(details.name))
        return false;
      const query = searchQuery.trim().toLowerCase();
      if (query) {
        const effectText = details.description_rich
          .map((part) =>
            part.type === "text_normal" || part.type === "text_bold"
              ? part.value
              : "",
          )
          .join(" ");
        const haystack =
          `${details.name} ${details.provider} ${effectText}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    }),
  );

  let unlockedCount = $derived(
    keepsakes.filter(([, item]) => unlockedSet.has(item.name)).length,
  );
  let totalCount = $derived(keepsakes.length);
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

  function isGodProvider(provider: string): boolean {
    return gods.includes(provider);
  }

  const filterButtons: { id: UnlockFilter; label: string }[] = [
    { id: "all", label: "Show All" },
    { id: "locked", label: "Show Locked" },
    { id: "unlocked", label: "Show Unlocked" },
  ];
</script>

{#snippet descriptionRich(parts: DescriptionRich[], effectValues: string[])}
  {#each parts as part, i (`${part.type}-${i}`)}
    {#if part.type === "text_normal"}
      <span>{part.value}</span>
    {:else if part.type === "text_bold"}
      <span class="font-semibold text-ink">{part.value}</span>
    {:else if part.type === "effect_values"}
      <span
        class="inline-flex flex-wrap gap-0.5 align-middle mx-0.5"
        aria-label="Keepsake ranks"
      >
        {#each effectValues as effect, index (index)}
          <span
            class="stat-chip bg-black px-1 py-px rounded font-mono text-[0.7rem] leading-tight {effectValueColors[
              index
            ] ?? 'text-copy'}"
          >
            {effect}
          </span>
        {/each}
      </span>
    {:else if part.type === "image"}
      <LazyMiscImg
        file={part.image_file}
        alt={part.image_file.replace("_icon.webp", "").replace(/_/g, " ")}
        class="inline-block h-[1.65em] w-auto object-contain align-middle mx-0.5"
      />
    {/if}
  {/each}
{/snippet}

<Container>
  <div class="max-w-300 mx-auto text-ink p-2 sm:p-3">
    <header class="flex flex-col pb-1.5 border-b border-edge-soft mb-2">
      <h1
        class="text-title font-serif text-2xl sm:text-3xl font-normal uppercase tracking-widest m-0 drop-shadow-[0_0_10px_rgba(204,255,144,0.3)]"
      >
        Keepsakes
      </h1>
      <p
        class="text-[0.7rem] sm:text-xs text-muted font-sans mt-0.5 tracking-wide leading-snug"
      >
        Gifts from allies that grow stronger as you complete runs. Rank 2
        unlocks after 25 encounters, Rank 3 after 50. The Quickening of
        Sentimental Value Incantation halves these requirements. Heroic rank
        requires the
        <BoonHover name="Cherished Heirloom">Cherished Heirloom</BoonHover> duo boon
        from Demeter and Hera.
      </p>
      <p
        class="text-[0.7rem] sm:text-xs text-caption font-sans mt-0.5 tracking-wide leading-snug"
      >
        Click a keepsake if you already unlocked it.
      </p>
    </header>

    <nav
      class="flex gap-1.5 mb-2 flex-wrap justify-center"
      aria-label="Filter keepsakes"
    >
      <div
        class="flex flex-wrap gap-1.5 mt-2 justify-center"
        role="group"
        aria-label="Keepsake filters"
      >
        {#each filterButtons as filter, i (filter.id)}
          <button
            type="button"
            onclick={() => selectFilter(filter.id)}
            aria-pressed={visibleFilter === filter.id ? "true" : "false"}
            class="px-2.5 py-1 rounded border text-[0.7rem] uppercase tracking-widest font-sans transition-all {visibleFilter ===
            filter.id
              ? 'border-edge-accent bg-glow text-title shadow-[0_0_10px_rgba(70,240,143,0.25)]'
              : 'border-edge bg-surface text-muted hover:border-edge-hover hover:text-link-hover'}"
          >
            {filter.label}
          </button>
          {#if i === 0}
            <input
              type="search"
              value={searchQuery}
              oninput={(e) => (searchQuery = e.currentTarget.value)}
              placeholder="Search keepsakes…"
              aria-label="Search keepsakes by name or provider"
              class="px-2.5 py-1 rounded border border-edge bg-surface text-[0.7rem] font-sans text-ink placeholder:text-placeholder focus:outline-none focus:border-edge-accent focus:shadow-[0_0_10px_rgba(70,240,143,0.25)] transition-all w-40 sm:w-52"
            />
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

    <div class="flex items-center gap-2.5 mb-2">
      <div class="mt-2 flex w-full items-center gap-2.5">
        <div
          class="flex-1 h-2 rounded-full bg-surface border border-edge overflow-hidden"
          role="progressbar"
          aria-valuenow={unlockedCount}
          aria-valuemin="0"
          aria-valuemax={totalCount}
          aria-label="Keepsake unlock progress"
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
    </div>

    <div class="keepsakesContainer">
      {#if visibleKeepsakes.length === 0}
        <p
          class="text-center text-muted font-sans text-sm py-8 tracking-wide"
        >
          {#if searchQuery.trim()}
            No keepsakes match "{searchQuery.trim()}".
          {:else if visibleFilter === "unlocked"}
            No unlocked keepsakes yet. Click a keepsake above to mark it as
            unlocked.
          {:else if visibleFilter === "locked"}
            Every keepsake is unlocked. Nice work.
          {:else}
            No keepsakes to show.
          {/if}
        </p>
      {:else}
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
          {#each visibleKeepsakes as [, details] (details.name)}
            {const highlighted = $derived(details.name === activeKeepsake)}
            {const isUnlocked = $derived(unlockedSet.has(details.name))}

            <article
              id="keepsake-{details.name}"
              aria-current={highlighted ? "true" : undefined}
              class="flex flex-col items-center bg-linear-to-r border border-edge border-l-[3px] rounded-md p-1.5 shadow-panel relative overflow-hidden transition-all hover:border-edge-hover hover:shadow-[0_2px_14px_rgba(70,240,143,0.1)] group {isUnlocked
                ? 'from-unlocked-start to-unlocked-end brightness-125 shadow-[0_2px_10px_rgba(0,0,0,0.5),0_0_18px_rgba(70,240,143,0.35)]'
                : 'from-locked-start to-locked-end opacity-85 saturate-75'} {highlighted
                ? 'highlighted-card border-edge-accent border-l-4 bg-action-soft shadow-[0_0_0_2px_rgba(70,240,143,0.7),0_0_28px_rgba(70,240,143,0.45)] scale-[1.04] z-20'
                : ''}"
              style="border-left-color: #46f08f;"
            >
              <button
                type="button"
                aria-pressed={isUnlocked ? "true" : "false"}
                aria-label="{details.name} keepsake — {isUnlocked
                  ? 'unlocked, click to mark as locked'
                  : 'locked, click to mark as unlocked'}"
                onclick={() => toggleKeepsake(details.name)}
                class="absolute inset-0 z-10 cursor-pointer rounded-md bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action"
              ></button>
              <div
                class="absolute left-0 top-0 bottom-0 w-0.5 bg-linear-to-b from-bar to-transparent transition-opacity duration-300 z-10 pointer-events-none {highlighted
                  ? 'opacity-100 w-1'
                  : 'opacity-0 group-hover:opacity-100'}"
              ></div>

              <div
                class="relative w-14 h-14 shrink-0 bg-black rounded border flex items-center justify-center p-1 z-10 pointer-events-none transition-shadow {highlighted
                  ? 'border-edge-accent shadow-[0_0_14px_rgba(70,240,143,0.55)]'
                  : 'border-edge-muted shadow-[0_0_8px_rgba(0,0,0,0.8)]'}"
              >
                <LazyEnhancedImg
                  load={() => loadKeepsakeImage(details.image_file)}
                  alt={details.name}
                  class="w-full h-full object-contain drop-shadow-lg"
                  placeholderClass="w-full h-full"
                  sizes="56px"
                />
                <div
                  class="absolute inset-0 shadow-[inset_0_0_6px_rgba(0,0,0,0.8)] pointer-events-none rounded"
                ></div>
              </div>

              <div
                class="flex flex-col gap-0.5 min-w-0 w-full z-10 pointer-events-none relative text-center mt-1"
              >
                <span
                  class="text-[0.65rem] uppercase tracking-widest text-accent block leading-tight truncate"
                >
                  {#if isGodProvider(details.provider)}
                    <a
                      href={resolve("/hades2/gods/[god]", {
                        god: details.provider,
                      })}
                      class="relative z-20 pointer-events-auto hover:text-link-hover transition-colors focus-visible:outline-2 focus-visible:outline-action rounded"
                    >
                      {details.provider}
                    </a>
                  {:else}
                    {details.provider}
                  {/if}
                </span>
                <h2
                  class="text-sm font-serif uppercase tracking-wide m-0 leading-tight {highlighted
                    ? 'text-strong drop-shadow-[0_0_10px_rgba(204,255,144,0.7)]'
                    : 'text-title drop-shadow-sm'}"
                >
                  <a
                    class="relative z-20 pointer-events-auto hover:underline underline-offset-4"
                    href={resolve("/[game]/[category]/[slug]", {
                      game: "hades2",
                      category: "keepsakes",
                      slug: slug(details.name),
                    })}
                  >
                    {details.name}
                  </a>
                </h2>
                <p class="text-xs text-caption font-sans leading-snug">
                  {@render descriptionRich(
                    details.description_rich,
                    details.effect_values,
                  )}
                </p>
              </div>
            </article>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</Container>

<ConfirmDialog
  bind:open={showResetConfirm}
  message="This will clear all unlocked keepsakes. This cannot be undone."
  onConfirm={confirmReset}
/>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .highlighted-card {
      animation: keepsake-highlight-pulse 2s ease-in-out infinite;
    }
  }

  @keyframes keepsake-highlight-pulse {
    0%,
    100% {
      box-shadow:
        0 0 0 2px rgba(70, 240, 143, 0.65),
        0 0 24px rgba(70, 240, 143, 0.35);
    }
    50% {
      box-shadow:
        0 0 0 3px rgba(70, 240, 143, 0.95),
        0 0 36px rgba(70, 240, 143, 0.55);
    }
  }
</style>
