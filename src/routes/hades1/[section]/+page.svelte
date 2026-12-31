<script lang="ts">
  import { progress } from "#lib/profile-storage.ts";
  import { browser } from "$app/env";
  import { onMount, untrack } from "svelte";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { sections } from "#lib/games.ts";
  import { gifts } from "#lib/hades1/catalog.ts";
  import { fresh, decode, encode } from "#lib/hades1/plan.ts";
  import { spoilerPrefs } from "#lib/spoilers.svelte.ts";
  import Boons from "#lib/hades1/Boons.svelte";
  import Curses from "#lib/hades1/Curses.svelte";
  import Gods from "#lib/hades1/Gods.svelte";
  import Gifts from "#lib/hades1/Gifts.svelte";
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
  const spoilers = $derived(spoilerPrefs.show);
  let prevSpoilers = false;
  let revealed = $state<string[]>([]);
  let message = $state("");
  let reset = $state(false);

  $effect(() => {
    // SvelteKit reuses the section page when navigating between guides.
    void section;
    void incoming;
    reset = false;
    revealed = [];
  });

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
    prevSpoilers = spoilerPrefs.show;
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
    if (incoming || invalidUnlocks) return;
    const ids = new Set(
      gifts
        .filter((x) => x.companion === (section === "companions"))
        .map((x) => x.id),
    );
    unlocked = unlocked.filter((id) => !ids.has(id));
  }

  function toggleUnlocked(id: string) {
    if (incoming || invalidUnlocks) return;
    unlocked = unlocked.includes(id)
      ? unlocked.filter((x) => x !== id)
      : [...unlocked, id];
  }
</script>

{#if section === "boons" || section === "build" || section === "gods" || section === "curses"}
  <section
    class="mx-auto mt-2 flex w-full max-w-300 flex-col items-center border border-frame bg-shell p-1"
    inert={browser && !ready}
  >
    <div class="mx-auto w-full max-w-300 p-2 text-strong sm:p-3">
      <header
        class="mb-2 flex flex-wrap items-end justify-between gap-2 border-b border-[#ffd15c]/25 pb-1.5"
      >
        <div>
          <h1
            class="m-0 font-serif text-2xl font-normal uppercase tracking-widest text-title drop-shadow-[0_0_10px_rgba(255,190,112,0.3)] sm:text-3xl"
          >
            {sections[section][0]}
          </h1>
          <p
            class="mt-0.5 font-sans text-[0.7rem] leading-snug tracking-wide text-muted sm:text-xs"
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
              class="inline-flex items-center gap-1.5 rounded-md border border-edge-strong bg-surface px-2.5 py-1.5 text-[0.65rem] font-semibold uppercase tracking-widest text-label transition-colors hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover"
            >
              Build · {plan.boons.length}
              {plan.boons.length === 1 ? "boon" : "boons"} · {plan.hammers.length}
              {plan.hammers.length === 1 ? "Hammer" : "Hammers"}
            </a>
          {/if}
        </div>
      </header>

      {#if message}
        <p
          role="status"
          class="mb-2 rounded-md border border-edge-strong bg-inset px-3 py-2 font-sans text-xs text-label"
        >
          {message}
        </p>
      {/if}
      {#if !incoming && invalidPlan}
        <p
          role="alert"
          class="mb-2 rounded-md border border-curse-highlight bg-curse-badge px-3 py-2 font-sans text-xs text-strong"
        >
          Your saved build could not be read. Changes won’t save until you reset
          the build. Export your profile first to keep a backup.
        </p>
      {/if}
      {#if invalidUnlocks}
        <p
          role="alert"
          class="mb-2 rounded-md border border-curse-highlight bg-curse-badge px-3 py-2 font-sans text-xs text-strong"
        >
          Could not load your unlocks. The original data has been preserved.
        </p>
      {/if}
      {#if incoming}
        <div
          class="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-gold-edge bg-weak-surface px-3 py-2 font-sans text-xs text-title"
        >
          <strong class="uppercase tracking-widest">Shared preview</strong>
          {#if sharedPlan}
            <button
              type="button"
              onclick={() => closePreview(true)}
              class="cursor-pointer rounded-md border border-edge-accent bg-primary px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-widest text-title hover:bg-primary-hover"
            >
              Replace my build
            </button>
          {/if}
          <button
            type="button"
            onclick={() => closePreview(false)}
            class="cursor-pointer rounded-md border border-edge-strong bg-surface px-2.5 py-1 text-[0.65rem] uppercase tracking-widest text-label hover:border-accent-outline hover:bg-surface-hover"
          >
            Return to my build
          </button>
        </div>
      {/if}

      {#if section === "boons"}
        <Boons bind:plan {spoilers} preview={!!sharedPlan} />
      {:else if section === "curses"}
        <Curses {spoilers} />
      {:else if section === "gods"}
        <Gods {god} {spoilers} />
      {:else}
        <Build bind:plan {section} {spoilers} preview={!!incoming} />
        <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-edge pt-3">
          {#if reset}
            <button
              type="button"
              onclick={resetBuild}
              class="cursor-pointer rounded-md border border-[#ff9584] bg-primary px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-negative hover:bg-primary-hover"
            >
              Confirm reset
            </button>
            <button
              type="button"
              onclick={() => (reset = false)}
              class="cursor-pointer rounded-md border border-edge-strong bg-surface px-3 py-1.5 font-sans text-[0.65rem] uppercase tracking-widest text-label hover:border-accent-outline hover:bg-surface-hover"
            >
              Cancel
            </button>
          {:else}
            <button
              type="button"
              onclick={() => (reset = true)}
              class="cursor-pointer rounded-md border border-edge-strong bg-transparent px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-copy transition-colors hover:border-alert-outline hover:bg-button-hover hover:text-alert-hover"
            >
              Reset build
            </button>
          {/if}
        </div>
      {/if}
    </div>
  </section>
{:else}
<section class="guide" inert={browser && !ready}>
  <small>Hades · Zagreus</small>
  <h1>{sections[section][0]}</h1>
  {#if section === "pact" || section === "mirror" || section === "hammers"}
    <p class="max-w-prose text-sm">{data.seo.description}</p>
  {/if}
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
    {#key section}
      <Planner bind:plan mode={section} />
    {/key}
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
    <Gifts
      bind:plan
      bind:revealed
      {section}
      {spoilers}
      {unlocked}
      unlockDisabled={!!incoming || invalidUnlocks}
      onToggleUnlock={toggleUnlocked}
      onResetSection={resetSectionGifts}
    />
  {/if}
  {#if section === "pact" || section === "mirror"}
    <Build bind:plan {section} {spoilers} preview={!!incoming} />
  {/if}
</section>
{/if}

<style>
  .preview-banner {
    padding: 0.75rem 1rem;
    border: 1px solid light-dark(#a87b1e, #e6b84d);
    border-radius: 6px;
    background: light-dark(#efe0bc, #240a12);
    color: light-dark(#452e00, #f5ede0);
  }
</style>
