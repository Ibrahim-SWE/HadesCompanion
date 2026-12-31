<script lang="ts">
  import { slug } from "#lib/reference.ts";
  import { effectValueColors } from "#lib/stat-colors.ts";
  import ArcanaCardTile from "#lib/components/ArcanaCardTile.svelte";
  import BoonHover from "#lib/components/BoonHover.svelte";
  import Container from "#lib/components/Container.svelte";
  import LazyMiscImg from "#lib/components/LazyMiscImg.svelte";
  import { buildArcanaGrid } from "#lib/arcana-grid.ts";
  import {
    computeActiveCards,
    isAwakeningCard,
    sumGraspCost,
  } from "#lib/arcana-awakening.ts";
  import {
    buildCardBuildReplaceHref,
    buildCardBuildShareSummary,
    cardBuildUrlMatchesState,
    cardBuildStatesEqual,
    DEFAULT_GRASP_BUDGET,
    EMPTY_CARD_BUILD_STATE,
    isCardsPath,
    MAX_GRASP_BUDGET,
    MIN_GRASP_BUDGET,
    parseCardBuildFromSearchParams,
    type CardBuildState,
  } from "#lib/cards-url.ts";
  import cardsData from "#lib/data/hades2/arcana_cards.json";
  import { SITE_ORIGIN } from "#lib/seo.ts";
  import { browser } from "$app/env";
  import { afterNavigate, replaceState } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import type { DescriptionRich } from "#lib/types/hades2.ts";
  import { copyToClipboard, openShareTarget } from "#lib/share.ts";
  import { onMount, tick } from "svelte";

  type UpgradeCostItems = { [resourceName: string]: number };
  type CardDescriptionRich = Exclude<
    DescriptionRich,
    { type: "effect_values" }
  >;
  type CardDetails = {
    name: string;
    image_file: string;
    description_rich: CardDescriptionRich[];
    effect_values: string[];
    graspCost: string;
    upgradeCosts: UpgradeCostItems[][];
    note: string;
  };

  const cards = Object.entries(cardsData) as [string, CardDetails][];
  // Card keys are permanent URL identifiers. The localized title can change.
  function cardTitle(key: string) {
    return cardsData[key as keyof typeof cardsData].name;
  }
  const grid = buildArcanaGrid(
    cardsData as Record<
      string,
      { image_file: string; graspCost: string; note: string; name: string }
    >,
  );

  let manualCards: string[] = $state([]);
  let graspBudget = $state(DEFAULT_GRASP_BUDGET);
  let detailCard = $state<string | null>(null);
  let linkCopied = $state(false);
  let syncingFromUrl = false;
  let syncingToUrl = false;
  let shouldScrollToBuild = false;

  const dockBtn =
    "inline-flex items-center justify-center gap-1 rounded border px-2 py-1 text-[0.65rem] font-sans transition-colors duration-150";

  let buildSnapshot = $derived.by(() =>
    computeActiveCards(manualCards, grid),
  );

  let awakenedSet = $derived(new Set(buildSnapshot.awakened));
  let manualSet = $derived(new Set(buildSnapshot.manual));

  let graspUsed = $derived(sumGraspCost(buildSnapshot.active, grid));
  let overBudget = $derived(graspUsed > graspBudget);
  let overBy = $derived(Math.max(0, graspUsed - graspBudget));
  let graspFillPercent = $derived(
    Math.min(100, (graspUsed / Math.max(graspBudget, 1)) * 100),
  );

  let hasBuild = $derived(
    buildSnapshot.manual.length > 0 || buildSnapshot.awakened.length > 0,
  );

  function getBuildState(): CardBuildState {
    return { manualCards, graspBudget };
  }

  function applyBuildState(state: CardBuildState) {
    const next = {
      manualCards: state.manualCards,
      graspBudget: state.graspBudget,
    };
    if (cardBuildStatesEqual(getBuildState(), next, grid.nameToNumber)) return;
    manualCards = next.manualCards;
    graspBudget = next.graspBudget;
  }

  function getShareUrl(): string {
    const state = getBuildState();
    const path = buildCardBuildReplaceHref(
      state,
      page.url.pathname,
      grid.nameToNumber,
    );
    const origin = browser ? window.location.origin : SITE_ORIGIN;
    return `${origin}${path}`;
  }

  function hydrateFromPageUrl() {
    if (!browser || syncingToUrl) return;

    const location = new URL(window.location.href);
    if (!isCardsPath(location.pathname)) return;

    syncingFromUrl = true;
    const prevManual = manualCards;
    applyBuildState(
      parseCardBuildFromSearchParams(
        location.searchParams,
        grid.numberToName,
        grid.nameToNumber,
      ),
    );
    syncingFromUrl = false;

    if (
      manualCards.length > 0 &&
      manualCards.join(",") !== prevManual.join(",")
    ) {
      shouldScrollToBuild = true;
    }
  }

  $effect(() => {
    if (!browser || syncingToUrl) return;
    void page.url.pathname;
    void page.url.search;
    hydrateFromPageUrl();
  });

  $effect(() => {
    if (!browser || !shouldScrollToBuild) return;
    shouldScrollToBuild = false;
    void (async () => {
      await tick();
      const first = manualCards[0];
      if (!first) return;
      const cardNumber = grid.nameToNumber.get(first);
      if (cardNumber === undefined) return;
      document
        .getElementById(`card-${cardNumber}`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    })();
  });

  function resetBuild() {
    applyBuildState(EMPTY_CARD_BUILD_STATE);
    detailCard = null;
    replaceBuildUrl(EMPTY_CARD_BUILD_STATE);
  }

  afterNavigate(({ to }) => {
    if (!browser || !to || !isCardsPath(to.url.pathname) || !page.state?.arcanaCardsReset)
      return;
    queueMicrotask(resetBuild);
  });

  onMount(() => {
    const onPopState = () => {
      queueMicrotask(() => {
        if (isCardsPath(window.location.pathname)) hydrateFromPageUrl();
      });
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  });

  function writeBuildToUrl(
    state: CardBuildState = getBuildState(),
    { skipIfUnchanged = true }: { skipIfUnchanged?: boolean } = {},
  ) {
    if (!browser || syncingFromUrl) return;

    const location = new URL(window.location.href);
    if (!isCardsPath(location.pathname)) return;
    if (
      skipIfUnchanged &&
      cardBuildUrlMatchesState(state, location, grid.numberToName, grid.nameToNumber)
    ) {
      return;
    }

    syncingToUrl = true;
    const href = buildCardBuildReplaceHref(
      state,
      "/hades2/cards",
      grid.nameToNumber,
    );
    const search = href.includes("?") ? href.slice(href.indexOf("?")) : "";
    replaceState(
      resolve(
        search ? `/hades2/cards${search as `?${string}`}` : "/hades2/cards",
      ),
      {},
    );
    queueMicrotask(() => {
      syncingToUrl = false;
    });
  }

  function pushBuildToUrl() {
    if (syncingToUrl) return;
    writeBuildToUrl();
  }

  function replaceBuildUrl(state: CardBuildState) {
    writeBuildToUrl(state, { skipIfUnchanged: false });
  }

  function updateManualCards(next: string[]) {
    manualCards = next;
    pushBuildToUrl();
  }

  function toggleManualCard(card: string) {
    if (isAwakeningCard(card)) return;
    updateManualCards(
      manualSet.has(card)
        ? manualCards.filter((name) => name !== card)
        : [...manualCards, card],
    );
  }

  function removeManualCard(card: string) {
    if (isAwakeningCard(card)) return;
    updateManualCards(manualCards.filter((name) => name !== card));
  }

  function handleCardClick(card: string) {
    if (isAwakeningCard(card)) {
      detailCard = card;
      return;
    }
    if (window.matchMedia("(max-width: 1023px)").matches) {
      detailCard = card;
      return;
    }
    toggleManualCard(card);
  }

  function addToBuild(card: string) {
    if (isAwakeningCard(card) || manualSet.has(card)) return;
    updateManualCards([...manualCards, card]);
  }

  async function copyShareLink() {
    linkCopied = await copyToClipboard(getShareUrl());
    if (linkCopied) {
      setTimeout(() => {
        linkCopied = false;
      }, 2000);
    }
  }

  function shareBuild(platform: "reddit" | "x") {
    const url = getShareUrl();
    const title = buildCardBuildShareSummary(getBuildState(), { graspUsed });
    openShareTarget(platform, url, title);
  }

  function onGraspBudgetInput(event: Event) {
    const target = event.target as HTMLInputElement;
    graspBudget = parseInt(target.value, 10);
    pushBuildToUrl();
  }

  function toSnakeCase(str: string) {
    return str.toLowerCase().replace(/\s+/g, "_");
  }

  const tierColors = effectValueColors.slice(0, 3);
</script>

{#snippet cardImageOverlays(details: CardDetails)}
  {#if details.upgradeCosts && details.upgradeCosts.length > 0}
    <div
      class="absolute top-1 right-1 flex max-w-[58%] flex-col items-end gap-1 sm:top-1.5 sm:right-1.5"
      aria-label="Upgrade costs"
    >
      {#each details.upgradeCosts as tier, tierIndex (tierIndex)}
        <div
          class="flex max-w-full flex-nowrap items-center justify-end gap-1 rounded-sm border border-[#2d5a3c]/90 art-badge bg-black/85 px-1 py-0.5 shadow-[0_0_10px_rgba(70,240,143,0.35)] backdrop-blur-sm sm:gap-1.5 sm:px-1.5 sm:py-1"
        >
          {#each tier as costObject, costIndex (costIndex)}
            {#each Object.entries(costObject) as [item, amount] (item)}
              <span class="inline-flex shrink-0 items-center gap-0.5 sm:gap-1" title={item}>
                <span
                  class="font-mono text-[0.6rem] leading-none font-bold sm:text-[0.7rem] md:text-xs {tierColors[
                    tierIndex
                  ] ?? 'text-strong'}"
                >
                  {amount}
                </span>
                <LazyMiscImg
                  file="{toSnakeCase(item)}.webp"
                  alt={item}
                  class="h-3 w-3 shrink-0 object-contain sm:h-3.5 sm:w-3.5 md:h-4 md:w-4"
                />
              </span>
            {/each}
          {/each}
        </div>
      {/each}
    </div>
  {/if}

  {#if details.effect_values && details.effect_values.length > 0}
    <div
      class="absolute bottom-1 left-1/2 w-[94%] max-w-full -translate-x-1/2 sm:bottom-1.5"
      aria-label="Effect per rank"
    >
      <div
        class="mx-auto flex justify-center rounded-sm border border-[#2d5a3c]/90 art-badge bg-black/85 px-1 py-0.5 shadow-[0_0_10px_rgba(70,240,143,0.35)] backdrop-blur-sm sm:px-1.5 sm:py-1"
      >
        <div
          class="grid w-full gap-0.5 sm:gap-1"
          style="grid-template-columns: repeat({details.effect_values
            .length}, minmax(0, 1fr))"
        >
          {#each details.effect_values as effect, index (index)}
            <span
              class="min-w-0 px-0.5 text-center font-mono text-[0.6rem] leading-none font-bold sm:text-[0.7rem] md:text-xs {effectValueColors[
                index
              ] ?? 'text-copy'}"
            >
              {effect}
            </span>
          {/each}
        </div>
      </div>
    </div>
  {/if}
{/snippet}

{#snippet cardDetails(card: string, details: CardDetails, showMobileStats = false)}
  <div class="flex min-h-0 flex-1 flex-col gap-2 text-center">
    <header class="border-b border-divider pb-1.5">
      <h2
        class="m-0 font-serif text-sm leading-tight tracking-wide text-title uppercase xl:text-base"
      >
        {details.name}
      </h2>
    </header>

    <p class="m-0 font-sans text-xs leading-relaxed text-copy xl:text-sm">
      {#each details.description_rich as part, i (i)}
        {#if part.type === "text_normal"}
          <span>{part.value}</span>
        {:else if part.type === "text_bold"}
          <span class="font-semibold text-ink">{part.value}</span>
        {:else if part.type === "image"}
          <LazyMiscImg
            file={part.image_file}
            alt={part.image_file.replace("_icon.webp", "").replace(/_/g, " ")}
            class="mx-0.5 inline-block h-[1.35em] w-auto align-middle object-contain"
          />
        {/if}
      {/each}
    </p>

    {#if details.note}
      <p
        class="m-0 font-sans text-[0.7rem] leading-snug text-subtle italic xl:text-xs"
      >
        {details.note}
      </p>
    {/if}

    {#if showMobileStats &&
      ((details.effect_values?.length ?? 0) > 0 ||
        (details.upgradeCosts?.length ?? 0) > 0)}
      <div class="mt-auto flex flex-col gap-1.5 border-t border-divider pt-1.5 lg:hidden">
        {#if details.effect_values?.length}
          <div
            class="grid gap-0.5"
            style="grid-template-columns: repeat({details.effect_values
              .length}, minmax(0, 1fr))"
            aria-label="Effect per rank"
          >
            {#each details.effect_values as effect, index (index)}
              <span
                class="min-w-0 rounded art-badge bg-black/60 px-0.5 py-0.5 text-center font-mono text-[0.7rem] leading-tight xl:text-xs {effectValueColors[
                  index
                ] ?? 'text-copy'}"
              >
                {effect}
              </span>
            {/each}
          </div>
        {/if}

        {#if details.upgradeCosts?.length}
          <div class="grid grid-cols-3 gap-1" aria-label="Upgrade costs">
            {#each details.upgradeCosts as tier, tierIndex (tierIndex)}
              <div
                class="flex min-h-11 flex-col items-center justify-center gap-1 rounded border border-edge-strong bg-selected px-1 py-1.5"
              >
                {#each tier as costObject, costIndex (costIndex)}
                  {#each Object.entries(costObject) as [item, amount] (item)}
                    <span class="flex items-center gap-1" title={item}>
                      <span
                        class="font-mono text-sm leading-none font-bold {tierColors[
                          tierIndex
                        ] ?? 'text-strong'}"
                      >
                        {amount}
                      </span>
                      <LazyMiscImg
                        file="{toSnakeCase(item)}.webp"
                        alt={item}
                        class="h-4 w-4 object-contain xl:h-5 xl:w-5"
                      />
                    </span>
                  {/each}
                {/each}
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}

    {#if isAwakeningCard(card) && awakenedSet.has(card)}
      <p
        class="m-0 border-t border-magic/20 pt-1.5 text-center font-sans text-xs leading-snug text-awakened-ink xl:text-sm"
      >
        ✦ Awakened
      </p>
    {/if}
  </div>
{/snippet}

<Container>
  <div class="max-w-300 mx-auto text-ink p-2 sm:p-3">
    <header class="flex flex-col pb-1.5 border-b border-edge-soft mb-3">
      <h1
        class="text-title font-serif text-2xl sm:text-3xl font-normal uppercase tracking-widest m-0 drop-shadow-[0_0_10px_rgba(204,255,144,0.3)]"
      >
        Arcana Cards
      </h1>
      <p
        class="text-[0.7rem] sm:text-xs text-muted font-sans mt-0.5 tracking-wide leading-snug"
      >
        Set your Grasp budget, choose Arcana Cards and see which cards awaken.
        Share a link to your build.
        <span class="lg:hidden">Tap a card for details.</span>
        <span class="hidden lg:inline">
          Click cards to add or remove from your build.
        </span>
        Max upgraded rank is achievable by Circe's boon
        <BoonHover
          name="Lapis Lazuli Insight"
          class="font-semibold text-caption"
        >
          Lapis Lazuli Insight
        </BoonHover>.
      </p>
    </header>

    <section
      class="mb-3 rounded-md border border-edge-strong bg-linear-to-r from-card-start to-card-end p-2 shadow-[0_2px_12px_rgba(0,0,0,0.45)] sm:p-2.5"
      aria-label="Arcana build planner"
    >
      <div class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span
            class="inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums {overBudget
              ? 'border-danger-edge/50 bg-danger-surface text-danger'
              : 'border-edge-accent/40 bg-tint text-title'}"
          >
            <LazyMiscImg
              file="grasp.webp"
              alt="Grasp"
              title="Grasp"
              class="h-3.5 w-3.5 object-contain"
            />
            {graspUsed}/{graspBudget}
          </span>

          <div
            class="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full border border-edge-strong bg-surface"
            role="meter"
            aria-valuenow={graspUsed}
            aria-valuemin={0}
            aria-valuemax={graspBudget}
            aria-label="Grasp used"
          >
            <div
              class="h-full rounded-full transition-all duration-300 {overBudget
                ? 'bg-meter'
                : 'bg-action'}"
              style="width: {graspFillPercent}%"
            ></div>
          </div>

          <label
            class="inline-flex shrink-0 items-center gap-1.5 font-sans text-[0.6rem] tracking-wide text-muted uppercase"
          >
            <span>Budget</span>
            <input
              type="range"
              min={MIN_GRASP_BUDGET}
              max={MAX_GRASP_BUDGET}
              step="1"
              value={graspBudget}
              oninput={onGraspBudgetInput}
              class="h-1 w-16 cursor-pointer accent-action sm:w-20"
              aria-label="Grasp budget"
            />
            <span class="font-mono text-[0.65rem] font-bold text-title tabular-nums"
              >{graspBudget}</span
            >
          </label>

          {#if buildSnapshot.awakened.length > 0}
            <span
              class="hidden shrink-0 items-center gap-0.5 font-sans text-[0.6rem] text-magic uppercase sm:inline-flex"
            >
              <span>✦</span>+{buildSnapshot.awakened.length}
            </span>
          {/if}

          <div class="ml-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              class="{dockBtn} border-edge-strong bg-inset text-accent hover:border-edge-hover hover:bg-surface-hover"
              onclick={copyShareLink}
            >
              {linkCopied ? "Copied!" : "Copy Link"}
            </button>

            <button
              type="button"
              class="{dockBtn} border-edge-strong bg-inset text-accent hover:border-edge-hover hover:bg-surface-hover"
              onclick={() => shareBuild("x")}
            >
              X
            </button>

            <button
              type="button"
              class="{dockBtn} border-edge-strong bg-inset text-accent hover:border-edge-hover hover:bg-surface-hover"
              onclick={() => shareBuild("reddit")}
            >
              Reddit
            </button>

            <button
              type="button"
              class="{dockBtn} {manualCards.length > 0
                ? 'border-excluded-edge/50 text-danger hover:border-danger-edge/50 hover:bg-excluded'
                : 'cursor-default border-edge text-[#4a5a4e] opacity-40'}"
              disabled={manualCards.length === 0}
              onclick={resetBuild}
            >
              Clear
            </button>
          </div>
        </div>

        {#if overBudget}
          <p class="m-0 font-sans text-[0.65rem] text-danger">
            Over budget by {overBy} Grasp
          </p>
        {/if}

        {#if buildSnapshot.awakened.length > 0}
          <p class="m-0 font-sans text-[0.65rem] text-magic sm:hidden">
            ✦ +{buildSnapshot.awakened.length} awakened
          </p>
        {/if}
      </div>

      {#if hasBuild}
        <div
          class="mt-2 flex flex-col gap-1.5 border-t border-hairline pt-2"
        >
          {#if buildSnapshot.manual.length > 0}
            <div class="flex flex-wrap items-center gap-1">
              <span
                class="shrink-0 font-sans text-[0.55rem] tracking-widest text-muted uppercase"
                >Selected</span
              >
              {#each buildSnapshot.manual as card (card)}
                <button
                  type="button"
                  class="inline-flex items-center gap-0.5 rounded border border-edge-accent/45 bg-tint px-1.5 py-px font-sans text-[0.65rem] text-title hover:border-focus-edge"
                  onclick={() => removeManualCard(card)}
                  title="Remove from build"
                >
                  {cardTitle(card)}
                  <span class="text-muted hover:text-danger">×</span>
                </button>
              {/each}
            </div>
          {/if}

          {#if buildSnapshot.awakened.length > 0}
            <div class="flex flex-wrap items-center gap-1">
              <span
                class="shrink-0 font-sans text-[0.55rem] tracking-widest text-magic uppercase"
                >Awakened</span
              >
              {#each buildSnapshot.awakened as card (card)}
                <span
                  class="inline-flex items-center gap-0.5 rounded border border-magic/35 bg-infusion-surface px-1.5 py-px font-sans text-[0.65rem] text-awakened-ink"
                  title="Auto-activated"
                >
                  <span class="text-magic">✦</span>
                  {cardTitle(card)}
                </span>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    </section>

    <div class="grid grid-cols-5 items-stretch gap-1.5 sm:gap-2">
      {#each cards as [card, details] (card)}
        {const cardNumber = $derived(grid.nameToNumber.get(card)!)}
        {const isManual = $derived(manualSet.has(card))}
        {const isAwakened = $derived(awakenedSet.has(card))}
        {const isAwakening = $derived(isAwakeningCard(card))}
        <ArcanaCardTile
          card={details.name}
          {cardNumber}
          imageFile={details.image_file}
          graspCost={details.graspCost}
          {isManual}
          {isAwakened}
          {isAwakening}
          showOverBudget={isManual && overBudget}
          onclick={() => handleCardClick(card)}
        >
          {#snippet overlays()}
            {@render cardImageOverlays(details)}
          {/snippet}
          {@render cardDetails(card, details)}
        </ArcanaCardTile>
      {/each}
    </div>

    <details class="mt-4 rounded-md border border-edge bg-surface p-3">
      <summary class="cursor-pointer text-title font-serif">
        Arcana effects, Awakening &amp; upgrade costs
      </summary>
      <div class="mt-2 grid grid-cols-2 gap-x-3 sm:grid-cols-3 lg:grid-cols-5">
        {#each cards as [key, c] (key)}
          <a
            class="py-2 text-sm text-accent hover:underline underline-offset-4"
            href={resolve("/[game]/[category]/[slug]", {
              game: "hades2",
              category: "cards",
              slug: slug(c.name),
            })}
          >
            {c.name}
          </a>
        {/each}
      </div>
    </details>
    {#if detailCard}
      {const details = $derived(
        cardsData[detailCard as keyof typeof cardsData] as CardDetails,
      )}
      {const isDetailAwakening = $derived(isAwakeningCard(detailCard))}
      {const isDetailManual = $derived(manualSet.has(detailCard))}
      <div
        class="lg:hidden sticky bottom-2 z-30 mt-3 flex flex-col gap-2 rounded-lg border border-l-4 bg-linear-to-r from-card-start to-card-end p-3 shadow-[0_0_20px_rgba(70,240,143,0.25),0_4px_15px_rgba(0,0,0,0.8)]
          {isDetailAwakening && awakenedSet.has(detailCard)
          ? 'border-magic-edge'
          : 'border-edge-accent'}"
      >
        <div class="absolute top-1.5 right-1.5 flex items-center gap-1">
          <button
            type="button"
            onclick={copyShareLink}
            class="w-7 h-7 flex items-center justify-center rounded text-muted hover:text-link-hover hover:bg-white/5 transition-colors cursor-pointer text-xs"
            aria-label="Copy build link"
            title="Copy build link"
          >
            ⧉
          </button>
          <button
            type="button"
            onclick={() => (detailCard = null)}
            class="w-7 h-7 flex items-center justify-center rounded text-muted hover:text-link-hover hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Close card details"
          >
            ✕
          </button>
        </div>

        {@render cardDetails(detailCard, details, true)}

        {#if !isDetailAwakening}
          <div class="flex gap-2 pt-1">
            {#if isDetailManual}
              <button
                type="button"
                class="flex-1 rounded-md border border-excluded-edge bg-excluded px-3 py-2 text-xs font-sans uppercase tracking-widest text-danger hover:border-danger-edge/50 transition-colors"
                onclick={() => {
                  removeManualCard(detailCard!);
                }}
              >
                Remove from build
              </button>
            {:else}
              <button
                type="button"
                class="flex-1 rounded-md border border-highlight-edge bg-selected px-3 py-2 text-xs font-sans uppercase tracking-widest text-title hover:border-focus-edge transition-colors"
                onclick={() => {
                  addToBuild(detailCard!);
                }}
              >
                Add to build
              </button>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</Container>
