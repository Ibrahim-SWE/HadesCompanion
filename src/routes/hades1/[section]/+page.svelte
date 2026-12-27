<script lang="ts">
  import { progress } from "#lib/profiles.ts";
  import { browser } from "$app/env";
  import { onMount, untrack } from "svelte";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { sections } from "#lib/games.ts";
  import { gods, gifts, sources, boons, reverse } from "#lib/hades1/catalog.ts";
  import {
    fresh,
    decode,
    encode,
    equipmentConflict,
  } from "#lib/hades1/plan.ts";
  import { isHiddenBoon, isHiddenRef, maskRef } from "#lib/hades1/spoilers.ts";
  import Boons from "#lib/hades1/Boons.svelte";
  import BoonHover from "#lib/hades1/BoonHover.svelte";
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

{#if section === "boons" || section === "build"}
  <section
    class="mx-auto mt-2 flex w-full max-w-300 flex-col items-center border border-[#58352b] bg-[#2b1f1c] p-1"
    inert={!ready}
  >
    <div class="mx-auto w-full max-w-300 p-2 font-serif text-[#f3e7db] sm:p-3">
      <header
        class="mb-2 flex flex-wrap items-end justify-between gap-2 border-b border-[#ffbe70]/25 pb-1.5"
      >
        <div>
          <h1
            class="m-0 font-serif text-2xl font-normal uppercase tracking-widest text-[#ffdf96] drop-shadow-[0_0_10px_rgba(255,190,112,0.3)] sm:text-3xl"
          >
            {sections[section][0]}
          </h1>
          <p
            class="mt-0.5 font-sans text-[0.7rem] leading-snug tracking-wide text-[#c8af9a] sm:text-xs"
          >
            {section === "boons"
              ? "Browse and filter all boons in Hades. Use search or filters to narrow results."
              : "Plan your Zagreus run loadout, boon prerequisites, Mirror talents, and Pact Heat."}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2 font-sans">
          {#if section === "boons"}
            <a
              href={resolve(
                sharedPlan
                  ? `/hades1/[section]?build=${encode(plan)}`
                  : "/hades1/[section]",
                { section: "build" },
              )}
              class="inline-flex items-center gap-1.5 rounded-md border border-[#6b4934] bg-[#211917] px-2.5 py-1.5 text-[0.65rem] font-semibold uppercase tracking-widest text-[#eed8ac] transition-colors hover:border-[#ffbe70] hover:bg-[#421f18] hover:text-[#ffdf96]"
            >
              Build · {plan.boons.length}
              {plan.boons.length === 1 ? "boon" : "boons"} · {plan.hammers.length}
              {plan.hammers.length === 1 ? "Hammer" : "Hammers"}
            </a>
          {/if}
          <label
            class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#6b4934] bg-[#211917] px-2.5 py-1.5 text-[0.65rem] uppercase tracking-widest text-[#d4bfac] select-none transition-colors hover:border-[#ffbe70]/50"
          >
            <input
              type="checkbox"
              bind:checked={spoilers}
              class="accent-[#ffb26b]"
            />
            Show spoilers
          </label>
        </div>
      </header>

      {#if message}
        <p
          role="status"
          class="mb-2 rounded-md border border-[#6b4934] bg-[#170f0e] px-3 py-2 font-sans text-xs text-[#eed8ac]"
        >
          {message}
        </p>
      {/if}
      {#if !incoming && invalidPlan}
        <p
          role="alert"
          class="mb-2 rounded-md border border-[#9e3555] bg-[#240d15] px-3 py-2 font-sans text-xs text-[#f3e7db]"
        >
          Your saved build could not be read. Changes won’t save until you reset
          the build. Export your profile first to keep a backup.
        </p>
      {/if}
      {#if invalidUnlocks}
        <p
          role="alert"
          class="mb-2 rounded-md border border-[#9e3555] bg-[#240d15] px-3 py-2 font-sans text-xs text-[#f3e7db]"
        >
          Could not load your unlocks. The original data has been preserved.
        </p>
      {/if}
      {#if incoming}
        <div
          class="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-[#d6bc7b] bg-[#2b1d12] px-3 py-2 font-sans text-xs text-[#ffdf96]"
        >
          <strong class="uppercase tracking-widest">Shared preview</strong>
          {#if sharedPlan}
            <button
              type="button"
              onclick={() => closePreview(true)}
              class="cursor-pointer rounded-md border border-[#ffbe70] bg-[#52241c] px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-widest text-[#ffdf96] hover:bg-[#662c22]"
            >
              Replace my build
            </button>
          {/if}
          <button
            type="button"
            onclick={() => closePreview(false)}
            class="cursor-pointer rounded-md border border-[#6b4934] bg-[#211917] px-2.5 py-1 text-[0.65rem] uppercase tracking-widest text-[#eed8ac] hover:border-[#ffbe70] hover:bg-[#421f18]"
          >
            Return to my build
          </button>
        </div>
      {/if}

      {#if section === "boons"}
        <Boons bind:plan {spoilers} />
      {:else}
        <Build bind:plan {section} {spoilers} preview={!!incoming} />
        <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-[#4f3026] pt-3">
          {#if reset}
            <button
              type="button"
              onclick={resetBuild}
              class="cursor-pointer rounded-md border border-[#ff9584] bg-[#52241c] px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#ffd1c7] hover:bg-[#662c22]"
            >
              Confirm reset
            </button>
            <button
              type="button"
              onclick={() => (reset = false)}
              class="cursor-pointer rounded-md border border-[#6b4934] bg-[#211917] px-3 py-1.5 font-sans text-[0.65rem] uppercase tracking-widest text-[#eed8ac] hover:border-[#ffbe70] hover:bg-[#421f18]"
            >
              Cancel
            </button>
          {:else}
            <button
              type="button"
              onclick={() => (reset = true)}
              class="cursor-pointer rounded-md border border-[#6b4934] bg-transparent px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#d4bfac] transition-colors hover:border-[#ff9584] hover:bg-[#3a1818] hover:text-[#ffd1c7]"
            >
              Reset build
            </button>
          {/if}
        </div>
      {/if}

      <details
        class="mt-4 rounded-md border border-[#4f3026] bg-[#170f0e] px-3 py-2 font-sans text-xs text-[#c8af9a]"
      >
        <summary
          class="cursor-pointer text-[0.65rem] font-semibold uppercase tracking-widest text-[#f3bb75] underline decoration-[#ffbe70]/45 underline-offset-2"
        >
          Sources and coverage
        </summary>
        <p class="mt-2 leading-relaxed">
          English, normal mode. Costs and boon requirements were checked against
          Hades on Steam (build 10929685). Ranges show possible base rolls
          before rounding and Pom upgrades. Story events and other run
          conditions can also affect offers.
        </p>
        <div class="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {#each sources as source (source[1])}
            <a
              href={"https://justgameguides.com/game/hades/" + source[1]}
              class="text-[#f3bb75] underline decoration-[#ffbe70]/45 underline-offset-2 hover:text-[#ffdf96]"
            >
              {source[0]}
            </a>
          {/each}
          <a
            href="https://github.com/mikemerin/HadesTracker/tree/master/src/data"
            class="text-[#f3bb75] underline decoration-[#ffbe70]/45 underline-offset-2 hover:text-[#ffdf96]"
          >
            Prerequisites and exclusions
          </a>
          <a
            href="https://www.supergiantgames.com/blog/hades-updates/"
            class="text-[#f3bb75] underline decoration-[#ffbe70]/45 underline-offset-2 hover:text-[#ffdf96]"
          >
            Supergiant patch notes
          </a>
        </div>
      </details>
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
  {:else if section === "gods" || section === "curses"}
    {#if god}<a href={resolve("/hades1/[section]", { section: "gods" })}>
        All gods
      </a>{/if}
    <div class="tiles">
      {#each gods.filter((g) => (!god || god === g.name) && (section !== "curses" || g.curse)) as g (g.id)}
        {const gift = $derived(gifts.find((x) => x.giver === g.name))}
        {const count = $derived(
          boons.filter(
            (b) => b.gods.includes(g.name) && (spoilers || !isHiddenBoon(b)),
          ).length,
        )}
        <article class="tile">
          <div class="flex items-start gap-3">
            <ArtImg
              category="gods"
              id={g.id}
              alt="{g.name} portrait"
              sizeClass="h-20 w-20 sm:h-24 sm:w-24"
              fit="contain"
              positionClass="object-top"
              bgClass="bg-black/60"
              sizes="96px"
            />
            <div class="min-w-0 flex-1">
              <small>{g.curse || "Boons"}</small>
              <h2>
                <a
                  href={resolve(
                    `/hades1/[section]?god=${encodeURIComponent(g.name)}`,
                    { section: "gods" },
                  )}
                >
                  {g.name}
                </a>
              </h2>
              <p>{g.effect}</p>
            </div>
          </div>
          {#if gift}
            <div class="mt-2 flex items-center gap-2 border-t border-[#543126] pt-2">
              <ArtImg
                category="keepsakes"
                id={gift.id}
                alt={gift.name}
                sizeClass="h-9 w-9"
                fit="contain"
                bgClass="bg-black/70"
                paddingClass="p-0.5"
                sizes="36px"
              />
              <a
                href={resolve("/hades1/[section]", {
                  section: gift.companion ? "companions" : "keepsakes",
                })}
              >
                {gift.name}
              </a>
            </div>
          {/if}
          <a
            class="mt-2 inline-block"
            href={resolve(
              `/hades1/[section]?god=${encodeURIComponent(g.name)}`,
              { section: "boons" },
            )}
          >
            View {count} boons →
          </a>
        </article>
      {:else}<p>No matching god.</p>{/each}
    </div>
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
              ? "border-l-[3px] border-l-[#ffbe70] bg-linear-to-r from-[#2e1c14] to-[#1d1412] shadow-[0_0_12px_rgba(255,190,112,0.12)]"
              : isRevealed
                ? "opacity-90 hover:border-[#d29459]/70"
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
                      ? 'border-[#ffbe70]/70 bg-[#421f18] text-[#ffdf96]'
                      : 'border-[#58352b] bg-[#1a1210] text-[#b59c87]'}"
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
  <details>
    <summary>Sources and coverage</summary>
    <p>
      English, normal mode. Costs and boon requirements were checked against
      Hades on Steam (build 10929685). Ranges show possible base rolls before
      rounding and Pom upgrades. Story events and other run conditions can also
      affect offers.
    </p>
    <div class="bar">
      {#each sources as source (source[1])}<a
          href={"https://justgameguides.com/game/hades/" + source[1]}
        >
          {source[0]}
        </a>{/each}
      <a href="https://github.com/mikemerin/HadesTracker/tree/master/src/data">
        Prerequisites and exclusions
      </a>
      <a href="https://www.supergiantgames.com/blog/hades-updates/">
        Supergiant patch notes
      </a>
    </div>
  </details>
</section>
{/if}

<style>
  .preview-banner {
    padding: 0.75rem 1rem;
    border: 1px solid #d6bc7b;
    border-radius: 6px;
    background: #2b1d12;
  }
</style>
