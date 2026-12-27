<script lang="ts">
  import { progress } from "#lib/profiles.ts";
  import { browser } from "$app/env";
  import { onMount, untrack } from "svelte";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { sections } from "#lib/games.ts";
  import { gods, gifts, boons, reverse } from "#lib/hades1/catalog.ts";
  import { loadHades1Asset } from "#lib/assets/hades1Assets.ts";
  import LazyEnhancedImg from "#lib/components/LazyEnhancedImg.svelte";
  import {
    fresh,
    decode,
    encode,
    equipmentConflict,
  } from "#lib/hades1/plan.ts";
  import { isHiddenBoon, isHiddenRef, maskRef } from "#lib/hades1/spoilers.ts";
  import Boons from "#lib/hades1/Boons.svelte";
  import BoonHover from "#lib/hades1/BoonHover.svelte";
  import Curses from "#lib/hades1/Curses.svelte";
  import ArtImg from "#lib/hades1/ArtImg.svelte";
  import Planner from "#lib/hades1/Planner.svelte";
  import Arms from "#lib/hades1/Arms.svelte";
  import Build from "#lib/hades1/Build.svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const section = $derived(data.section);
  const god = $derived(
    (browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams()
    ).get("god"),
  );
  const incoming = $derived(
    (browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams()
    ).get("build"),
  );
  const sharedPlan = $derived(
    incoming ? decode(incoming, { allowLegacyConflicts: true }) : null,
  );
  let ready = $state(false);
  let invalidPlan = $state(false);
  let invalidUnlocks = $state(false);
  let savedPlan = "";
  let savedUnlocks = "";
  let plan = $state(fresh());
  let unlocked = $state<string[]>([]);
  let spoilers = $state(false);
  let prevSpoilers = false;
  let revealed = $state<string[]>([]);
  let giftSearch = $state("");
  let giftFilter = $state<"all" | "locked" | "unlocked">("all");
  let confirmingGiftReset = $state(false);
  let message = $state("");
  let reset = $state(false);

  function restore() {
    const rawPlan = progress.getItem("hades1:plan");
    const parsed = rawPlan
      ? decode(rawPlan, { allowLegacyConflicts: true })
      : fresh();
    invalidPlan = !parsed;
    plan = parsed ?? fresh();
    savedPlan = untrack(() => encode(plan));
    const rawUnlocked = progress.getItem("hades1:unlocked");
    unlocked = [];
    invalidUnlocks = false;
    try {
      const saved: unknown = JSON.parse(rawUnlocked ?? "[]");
      if (Array.isArray(saved) && saved.every((x) => typeof x === "string"))
        unlocked = saved;
      else invalidUnlocks = true;
    } catch {
      invalidUnlocks = true;
    }
    savedUnlocks = untrack(() => JSON.stringify(unlocked));
  }

  onMount(() => {
    try {
      spoilers = localStorage.getItem("spoilers") === "show";
      prevSpoilers = spoilers;
    } catch {
      /* Optional preference */
    }
    ready = true;
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === "hades1:active" ||
        e.key.endsWith("hades1:plan") ||
        e.key.endsWith("hades1:unlocked")
      ) {
        if (!incoming) load();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  });

  function load() {
    message = "";
    try {
      restore();
    } catch {
      invalidPlan = invalidUnlocks = true;
      message = "Storage unavailable. Copy your build link before leaving.";
    }
    if (incoming) {
      if (sharedPlan) plan = sharedPlan;
      else message = "Invalid build link. Your saved build is unchanged.";
    }
  }

  $effect(() => {
    if (ready) load();
  });

  $effect(() => {
    if (!ready) return;
    if (prevSpoilers && !spoilers) {
      revealed = [];
    }
    prevSpoilers = spoilers;
    try {
      localStorage.setItem("spoilers", spoilers ? "show" : "hide");
    } catch {
      /* Optional preference */
    }
  });

  $effect(() => {
    if (!ready || incoming) return;
    const token = encode(plan);
    try {
      if (!invalidPlan && token !== savedPlan) {
        progress.setItem("hades1:plan", token);
        savedPlan = token;
      }
      const ids = JSON.stringify(unlocked);
      if (!invalidUnlocks && ids !== savedUnlocks) {
        progress.setItem("hades1:unlocked", ids);
        savedUnlocks = ids;
      }
    } catch {
      message = "Unable to save locally. Copy your build link before leaving.";
    }
  });

  function closePreview(save: boolean) {
    const url = new URL((page.shallow?.url ?? page.url).href);
    url.searchParams.delete("build");
    message = "";
    if (save) {
      try {
        progress.setItem("hades1:plan", encode(plan));
        invalidPlan = false;
      } catch {
        message = "Unable to save build locally.";
        return;
      }
    }
    void goto(
      resolve(
        url.search
          ? `/hades1/[section]${url.search as `?${string}`}`
          : "/hades1/[section]",
        { section },
      ),
      {
        replace: true,
        shallow: true,
        reset: false,
      },
    );
  }

  const sectionGifts = $derived(
    gifts.filter((x) => {
      if (x.companion !== (section === "companions")) return false;
      const isUnlocked = unlocked.includes(x.id);
      if (giftFilter === "locked" && isUnlocked) return false;
      if (giftFilter === "unlocked" && !isUnlocked) return false;
      const needle = giftSearch.trim().toLowerCase();
      if (!needle) return true;
      if (x.hidden && !spoilers && !revealed.includes(x.id)) return false;
      return `${x.name} ${x.giver} ${x.effect}`.toLowerCase().includes(needle);
    }),
  );

  function resetBuild() {
    if (!incoming && invalidPlan) {
      try {
        progress.setItem("hades1:plan", encode(fresh()));
        invalidPlan = false;
      } catch {
        message = "Unable to reset build locally.";
        return;
      }
    }
    plan = fresh();
    reset = false;
  }

  function resetSectionGifts() {
    const ids = new Set(
      gifts
        .filter((x) => x.companion === (section === "companions"))
        .map((x) => x.id),
    );
    unlocked = unlocked.filter((id) => !ids.has(id));
    confirmingGiftReset = false;
  }

  function toggleUnlocked(id: string) {
    if (incoming || invalidUnlocks) return;
    unlocked = unlocked.includes(id)
      ? unlocked.filter((x) => x !== id)
      : [...unlocked, id];
  }

  function isInteractiveTarget(target: EventTarget | null): boolean {
    return (
      target instanceof Element &&
      Boolean(target.closest("a, button, summary, input, select, label"))
    );
  }

  function handleCardClick(e: MouseEvent, id: string) {
    if (isInteractiveTarget(e.target)) return;
    toggleUnlocked(id);
  }

  function handleCardKeydown(e: KeyboardEvent, id: string) {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleUnlocked(id);
    }
  }

  const giftTotal = $derived(
    gifts.filter((x) => x.companion === (section === "companions")).length,
  );
  const giftUnlockedCount = $derived(
    gifts.filter(
      (x) =>
        x.companion === (section === "companions") && unlocked.includes(x.id),
    ).length,
  );
</script>

{#if section === "boons" || section === "build" || section === "gods" || section === "curses"}
  <section
    class="mx-auto mt-2 flex w-full max-w-300 flex-col items-center border border-[#591d2a] bg-[#120a0d] p-1"
    inert={!ready}
  >
    <div class="mx-auto w-full max-w-300 p-2 font-serif text-[#faf3e6] sm:p-3">
      <header
        class="mb-2 flex flex-wrap items-end justify-between gap-2 border-b border-[#ffd15c]/25 pb-1.5"
      >
        <div>
          <h1
            class="m-0 font-serif text-2xl font-normal uppercase tracking-widest text-[#ffe184] drop-shadow-[0_0_10px_rgba(255,190,112,0.3)] sm:text-3xl"
          >
            {sections[section][0]}
          </h1>
          <p
            class="mt-0.5 font-sans text-[0.7rem] leading-snug tracking-wide text-[#c4b3a3] sm:text-xs"
          >
            {section === "boons"
              ? "Browse and filter all boons in Hades. Use search or filters to narrow results."
              : section === "build"
                ? "Plan your Zagreus run loadout, boon prerequisites, Mirror talents, and Pact Heat."
                : section === "gods"
                  ? "Olympians and primordial beings who grant boons and offerings in Hades."
                  : "Olympian status curses and the boons that inflict or amplify them."}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2 font-sans">
          {#if section !== "build"}
            <a
              href={resolve(
                sharedPlan
                  ? `/hades1/[section]?build=${encode(plan)}`
                  : "/hades1/[section]",
                { section: "build" },
              )}
              class="inline-flex items-center gap-1.5 rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1.5 text-[0.65rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
            >
              Build · {plan.boons.length}
              {plan.boons.length === 1 ? "boon" : "boons"} · {plan.hammers.length}
              {plan.hammers.length === 1 ? "Hammer" : "Hammers"}
            </a>
          {/if}
          <label
            class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1.5 text-[0.65rem] uppercase tracking-widest text-[#dcd0bf] select-none transition-colors hover:border-[#ffd15c]/50"
          >
            <input
              type="checkbox"
              bind:checked={spoilers}
              class="accent-[#ffd15c]"
            />
            Show spoilers
          </label>
        </div>
      </header>

      {#if message}
        <p
          role="status"
          class="mb-2 rounded-md border border-[#7d2536] bg-[#0a0709] px-3 py-2 font-sans text-xs text-[#f5e6c8]"
        >
          {message}
        </p>
      {/if}
      {#if !incoming && invalidPlan}
        <p
          role="alert"
          class="mb-2 rounded-md border border-[#e0489a] bg-[#220715] px-3 py-2 font-sans text-xs text-[#faf3e6]"
        >
          Your saved build could not be read. Changes won’t save until you reset
          the build. Export your profile first to keep a backup.
        </p>
      {/if}
      {#if invalidUnlocks}
        <p
          role="alert"
          class="mb-2 rounded-md border border-[#e0489a] bg-[#220715] px-3 py-2 font-sans text-xs text-[#faf3e6]"
        >
          Could not load your unlocks. The original data has been preserved.
        </p>
      {/if}
      {#if incoming}
        <div
          class="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-[#e6b84d] bg-[#240a12] px-3 py-2 font-sans text-xs text-[#ffe184]"
        >
          <strong class="uppercase tracking-widest">Shared preview</strong>
          {#if sharedPlan}
            <button
              type="button"
              onclick={() => closePreview(true)}
              class="cursor-pointer rounded-md border border-[#ffd15c] bg-[#611122] px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-widest text-[#ffe184] hover:bg-[#78152a]"
            >
              Replace my build
            </button>
          {/if}
          <button
            type="button"
            onclick={() => closePreview(false)}
            class="cursor-pointer rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1 text-[0.65rem] uppercase tracking-widest text-[#f5e6c8] hover:border-[#ffd15c] hover:bg-[#4a0e1b]"
          >
            Return to my build
          </button>
        </div>
      {/if}

      {#if section === "boons"}
        <Boons bind:plan {spoilers} />
      {:else if section === "curses"}
        <Curses {spoilers} />
      {:else if section === "gods"}
        {#if god}
          <div class="mb-2">
            <a
              href={resolve("/hades1/[section]", { section: "gods" })}
              class="inline-flex items-center gap-1 rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
            >
              ← All gods
            </a>
          </div>
        {/if}

        <div
          class="grid w-full grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        >
          {#each gods.filter((g) => !god || god === g.name) as g (g.id)}
            {const gift = $derived(gifts.find((x) => x.giver === g.name))}
            {const count = $derived(
              boons.filter(
                (b) => b.gods.includes(g.name) && (spoilers || !isHiddenBoon(b)),
              ).length,
            )}
            {const isChaos = $derived(g.id === "chaos")}
            {const accent = $derived(isChaos ? "#d63384" : "#e63946")}
            {const hoverAccent = $derived(
              isChaos ? "from-[#ff7ab8]/85" : "from-[#ff4d5e]/85",
            )}
            {const labelColor = $derived(
              isChaos ? "text-[#ff7ab8]" : "text-[#ff5f6d]",
            )}
            <article
              class="group relative flex w-full min-w-0 flex-col gap-1.5 overflow-hidden rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-b from-[#140b0e] to-[#080507] p-2 shadow-[0_2px_10px_rgba(0,0,0,0.6)] transition-all hover:border-[#e63946]/70 hover:shadow-[0_2px_16px_rgba(230,57,70,0.22)]"
              style="border-left-color: {accent};"
            >
              <a
                href={resolve(
                  `/hades1/[section]?god=${encodeURIComponent(g.name)}`,
                  { section: "boons" },
                )}
                class="absolute inset-0 z-0"
                aria-label={`View ${g.name} boons`}
              ></a>

              <div
                class="absolute top-0 bottom-0 left-0 z-10 w-0.5 bg-linear-to-b {hoverAccent} to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              ></div>

              <div
                class="pointer-events-none relative z-10 aspect-3/4 w-full shrink-0 overflow-hidden rounded-lg border border-[#3d141f] bg-black shadow-[0_0_15px_rgba(0,0,0,0.85)]"
              >
                <LazyEnhancedImg
                  load={() => loadHades1Asset("gods", g.id)}
                  alt="{g.name} portrait"
                  class="h-full w-full object-cover object-top"
                  placeholderClass="h-full w-full bg-[#120b0f]"
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 220px"
                />
                <div
                  class="pointer-events-none absolute inset-0 rounded-lg shadow-[inset_0_0_12px_rgba(0,0,0,0.8)]"
                ></div>
              </div>

              <div
                class="pointer-events-none relative z-10 flex min-w-0 flex-1 flex-col gap-1.5"
              >
                <div>
                  <span
                    class="mb-0.5 block text-[0.62rem] leading-tight uppercase tracking-widest {labelColor}"
                  >
                    {isChaos ? "Primordial" : "Olympian"}
                  </span>
                  <h2
                    class="m-0 font-serif text-base leading-tight uppercase tracking-wide text-[#ffe184] drop-shadow-sm sm:text-lg"
                  >
                    {g.name}
                  </h2>
                  <p
                    class="mt-0.5 mb-0 line-clamp-2 font-sans text-xs leading-snug text-[#dcd0bf]"
                  >
                    {g.effect}
                  </p>
                </div>

                <div class="h-px w-full bg-white/10"></div>

                <div class="pointer-events-auto flex flex-col gap-1">
                  {#if gift}
                    <a
                      href={resolve("/hades1/[section]", {
                        section: gift.companion ? "companions" : "keepsakes",
                      })}
                      class="relative z-20 flex min-w-0 items-center justify-between gap-1.5 rounded border border-[#4a1723] bg-[#0a0709] px-2 py-1 shadow-[inset_0_1px_0_rgba(255,209,92,0.06)] transition-colors hover:border-[#ffd15c]/60 hover:bg-[#260911]"
                    >
                      <span
                        class="shrink-0 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-[#ff5f6d]"
                      >
                        {gift.companion ? "Companion" : "Keepsake"}
                      </span>
                      <span
                        class="truncate text-right font-sans text-xs font-medium text-[#ffe184]"
                      >
                        {gift.name}
                      </span>
                    </a>
                  {/if}

                  {#if g.curse}
                    <a
                      href={resolve(
                        `/hades1/[section]#curse-${encodeURIComponent(g.curse)}`,
                        { section: "curses" },
                      )}
                      class="relative z-20 flex min-w-0 items-center justify-between gap-1.5 rounded border border-[#4a1723] bg-[#0a0709] px-2 py-1 shadow-[inset_0_1px_0_rgba(255,209,92,0.06)] transition-colors hover:border-[#ffd15c]/60 hover:bg-[#260911]"
                    >
                      <span
                        class="shrink-0 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-[#ff5f6d]"
                      >
                        Curse
                      </span>
                      <span
                        class="truncate text-right font-sans text-xs font-medium text-[#ffe184]"
                      >
                        {g.curse}
                      </span>
                    </a>
                  {/if}

                  <a
                    href={resolve(
                      `/hades1/[section]?god=${encodeURIComponent(g.name)}`,
                      { section: "boons" },
                    )}
                    class="relative z-20 flex min-w-0 items-center justify-between gap-1.5 rounded border border-[#7d2536] bg-[#14090d] px-2 py-1 transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b]"
                  >
                    <span
                      class="shrink-0 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-[#c4b3a3]"
                    >
                      Boons
                    </span>
                    <span
                      class="truncate text-right font-sans text-xs font-semibold text-[#ffe184]"
                    >
                      {count} boons →
                    </span>
                  </a>
                </div>
              </div>
            </article>
          {:else}
            <p class="col-span-full py-8 text-center font-sans text-sm text-[#c4b3a3]">
              No matching god.
            </p>
          {/each}
        </div>
      {:else}
        <Build bind:plan {section} {spoilers} preview={!!incoming} />
        <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-[#4a1723] pt-3">
          {#if reset}
            <button
              type="button"
              onclick={resetBuild}
              class="cursor-pointer rounded-md border border-[#ff9584] bg-[#611122] px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#ffd1c7] hover:bg-[#78152a]"
            >
              Confirm reset
            </button>
            <button
              type="button"
              onclick={() => (reset = false)}
              class="cursor-pointer rounded-md border border-[#7d2536] bg-[#120b0f] px-3 py-1.5 font-sans text-[0.65rem] uppercase tracking-widest text-[#f5e6c8] hover:border-[#ffd15c] hover:bg-[#4a0e1b]"
            >
              Cancel
            </button>
          {:else}
            <button
              type="button"
              onclick={() => (reset = true)}
              class="cursor-pointer rounded-md border border-[#7d2536] bg-transparent px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#dcd0bf] transition-colors hover:border-[#ff9584] hover:bg-[#3f0c17] hover:text-[#ffd1c7]"
            >
              Reset build
            </button>
          {/if}
        </div>
      {/if}
    </div>
  </section>
{:else}
<section class="guide" inert={!ready}>
  <small>Hades · Zagreus</small>
  <h1>{sections[section][0]}</h1>
  <div class="bar">
    <a
      href={resolve(
        sharedPlan
          ? `/hades1/[section]?build=${encode(plan)}`
          : "/hades1/[section]",
        { section: "build" },
      )}
    >
      Build · {plan.boons.length}
      {plan.boons.length === 1 ? "boon" : "boons"} · {plan.hammers.length}
      {plan.hammers.length === 1 ? "Hammer" : "Hammers"}
    </a>
    <label>
      <input type="checkbox" bind:checked={spoilers} /> Show spoilers
    </label>
  </div>
  {#if message}<p role="status">{message}</p>{/if}
  {#if !incoming && invalidPlan}
    <p role="alert">
      Your saved build could not be read. Changes won’t save until you reset the
      build. Export your profile first to keep a backup.
    </p>
  {/if}
  {#if invalidUnlocks}
    <p role="alert">
      Could not load your unlocks. The original data has been preserved.
    </p>
  {/if}
  {#if incoming}
    <div class="bar preview-banner">
      <strong>Shared preview</strong>
      {#if sharedPlan}<button type="button" onclick={() => closePreview(true)}>
          Replace my build
        </button>{/if}
      <button type="button" onclick={() => closePreview(false)}>
        Return to my build
      </button>
    </div>
  {/if}
  {#if section === "pact" || section === "mirror"}
    <Planner bind:plan mode={section} />
  {:else if section === "weapons" || section === "hammers"}
    <Arms
      bind:plan
      mode={section}
      {spoilers}
      {unlocked}
      unlockDisabled={!!incoming || invalidUnlocks}
      onToggleUnlock={toggleUnlocked}
    />
  {:else if section === "keepsakes" || section === "companions"}
    {#if section === "companions"}<p>
        Raise a summon from one to five uses per run with 1, 2, 3 and 4
        Ambrosia.
      </p>{/if}
    <div class="bar">
      <input
        type="search"
        bind:value={giftSearch}
        placeholder="Search {section}"
        aria-label="Search {section}"
      />
      {#each [["all", "All"], ["unlocked", "Unlocked"], ["locked", "Locked"]] as [value, label] (value)}
        <button
          type="button"
          aria-pressed={giftFilter === value}
          onclick={() => (giftFilter = value as "all" | "locked" | "unlocked")}
        >
          {label}
        </button>
      {/each}
      <span class="metric">{giftUnlockedCount} / {giftTotal} unlocked</span>
      {#if confirmingGiftReset}
        <button type="button" onclick={resetSectionGifts}>Confirm reset</button>
        <button type="button" onclick={() => (confirmingGiftReset = false)}>
          Cancel
        </button>
      {:else}
        <button
          type="button"
          disabled={!giftUnlockedCount || !!incoming || invalidUnlocks}
          onclick={() => (confirmingGiftReset = true)}
        >
          Reset unlocked
        </button>
      {/if}
    </div>
    <div class="tiles">
      {#each sectionGifts as gift (gift.id)}
        {const slot = $derived(gift.companion ? "companion" : "keepsake")}
        {const interactions = $derived(
          (reverse.get(gift.name) ?? []).filter(
            (name) => spoilers || !isHiddenRef(name),
          ),
        )}
        {const conflict = $derived(
          slot === "keepsake"
            ? equipmentConflict(plan, { keepsake: gift.id })
            : undefined,
        )}
        {const isUnlocked = $derived(unlocked.includes(gift.id))}
        {const isRevealed = $derived(
          !gift.hidden || spoilers || revealed.includes(gift.id),
        )}
        {const canToggle = $derived(
          isRevealed && !incoming && !invalidUnlocks,
        )}
        <article
          class={[
            "tile transition-all",
            canToggle && "cursor-pointer",
            isRevealed && isUnlocked
              ? "border-l-[3px] border-l-[#ffd15c] bg-linear-to-r from-[#260911] to-[#0d080b] shadow-[0_0_12px_rgba(255,190,112,0.12)]"
              : isRevealed
                ? "opacity-90 hover:border-[#e63946]/70"
                : "",
          ]}
          role={isRevealed ? "button" : undefined}
          tabindex={canToggle ? 0 : undefined}
          aria-pressed={isRevealed ? isUnlocked : undefined}
          aria-disabled={isRevealed && !canToggle ? "true" : undefined}
          aria-label={isRevealed
            ? `${gift.name} — ${isUnlocked ? "unlocked, click to mark locked" : "locked, click to mark unlocked"}`
            : undefined}
          onclick={(e) => canToggle && handleCardClick(e, gift.id)}
          onkeydown={(e) => canToggle && handleCardKeydown(e, gift.id)}
        >
          {#if !isRevealed}
            <button type="button" onclick={() => revealed.push(gift.id)}>
              Reveal {slot}
            </button>
          {:else}
            <div class="flex items-start gap-3">
              <ArtImg
                category="keepsakes"
                id={gift.id}
                alt={gift.name}
                sizeClass="h-16 w-16 sm:h-18 sm:w-18"
                fit="contain"
                bgClass="bg-black/70"
                sizes="72px"
              />
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <small>{gift.giver}</small>
                  <span
                    class="rounded-sm border px-1.5 py-0.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest {isUnlocked
                      ? 'border-[#ffd15c]/70 bg-[#4a0e1b] text-[#ffe184]'
                      : 'border-[#591d2a] bg-[#0c070a] text-[#ab988a]'}"
                  >
                    {isUnlocked ? "✓ Unlocked" : "Locked"}
                  </span>
                </div>
                <h2>{gift.name}</h2>
                <p>{gift.effect}</p>
              </div>
            </div>
            {#if interactions.length}
              <details>
                <summary>Boon interactions</summary>
                <p>
                  {#each interactions as name, i (name)}
                    {#if i}
                      ·
                    {/if}
                    <BoonHover {name} {spoilers}>
                      <a
                        href={resolve(
                          `/hades1/[section]?q=${encodeURIComponent(name)}`,
                          { section: "boons" },
                        )}
                      >
                        {name}
                      </a>
                    </BoonHover>
                  {/each}
                </p>
              </details>
            {/if}
            <div class="bar">
              <button
                type="button"
                aria-pressed={plan[slot] === gift.id}
                disabled={!!conflict}
                onclick={() =>
                  (plan[slot] = plan[slot] === gift.id ? "" : gift.id)}
              >
                {plan[slot] === gift.id
                  ? "Unequip"
                  : conflict
                    ? "Remove " + maskRef(conflict, spoilers) + " first"
                    : "Equip"}
              </button>
              {#if gift.hidden && !spoilers}
                <button
                  type="button"
                  onclick={() =>
                    (revealed = revealed.filter((x) => x !== gift.id))}
                >
                  Hide
                </button>
              {/if}
            </div>
          {/if}
        </article>
      {:else}<p>No matching {section}.</p>{/each}
    </div>
  {/if}
  {#if section === "pact" || section === "mirror"}
    <Build bind:plan {section} {spoilers} preview={!!incoming} />
  {/if}
</section>
{/if}

<style>
  .preview-banner {
    padding: 0.75rem 1rem;
    border: 1px solid #e6b84d;
    border-radius: 6px;
    background: #240a12;
  }
</style>
