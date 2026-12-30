<script lang="ts">
  import { boonTheme } from "#lib/boon-theme.ts";
  import { boons, gifts, mirror } from "./catalog.ts";
  import {
    plannedRequirements,
    missingRequirements,
    boonConflict,
    type Plan,
  } from "./plan.ts";
  import { maskRef, isHiddenRef } from "./spoilers.ts";
  import { loadHades1BoonImage } from "#lib/assets/hades1BoonImages.ts";
  import LazyEnhancedImg from "#lib/components/LazyEnhancedImg.svelte";
  import BoonImg from "./BoonImg.svelte";
  import BoonHover from "./BoonHover.svelte";
  import ArtImg from "./ArtImg.svelte";
  import { resolve } from "$app/paths";

  let {
    plan = $bindable(),
    spoilers,
    preview,
  }: { plan: Plan; spoilers: boolean; preview: boolean } = $props();

  const SLOTS = ["Attack", "Special", "Cast", "Dash", "Call"] as const;
  const byName = new Map(boons.map((b) => [b.name, b]));

  const planned = $derived(plannedRequirements(plan));
  const goals = $derived(
    boons
      .filter((b) => plan.boons.includes(b.id))
      .map((boon) => {
        const concealed = !spoilers && isHiddenRef(boon.name);
        const groups = missingRequirements(boon, planned);
        const conflict = boonConflict(boon, plan);
        const isPriority =
          concealed ||
          boon.kind === "Duo" ||
          boon.kind === "Legendary" ||
          groups.length > 0 ||
          !!conflict ||
          !!boon.condition;
        return { boon, concealed, groups, conflict, isPriority };
      }),
  );

  const CORE_SLOT_SET = new Set<string>(SLOTS);
  const priorityGoals = $derived(goals.filter((g) => g.isPriority));
  const supportBoons = $derived(
    goals.filter((g) => !g.isPriority && !CORE_SLOT_SET.has(g.boon.kind)),
  );
  const readyCount = $derived(
    goals.filter(
      (g) =>
        !g.concealed &&
        !g.conflict &&
        g.groups.length === 0 &&
        (g.boon.kind === "Duo" || g.boon.kind === "Legendary"),
    ).length,
  );
  const missingCount = $derived(
    goals.filter((g) => !g.concealed && g.groups.length > 0).length,
  );
  const conflictCount = $derived(
    goals.filter((g) => !g.concealed && !!g.conflict).length,
  );

  const coreSlotState = $derived(
    SLOTS.map((slot) => {
      const entry = goals.find((g) => g.boon.kind === slot);
      return { slot, entry: entry ?? null };
    }),
  );

  function destination(name: string) {
    if (gifts.some((g) => g.name === name)) return "keepsakes";
    if (mirror.some((m) => m.name === name)) return "mirror";
    return "weapons";
  }

  function removeBoon(id: string) {
    plan.boons = plan.boons.filter((x) => x !== id);
  }
</script>

<article
  class="flex flex-col gap-2.5 rounded-md border border-edge border-l-[3px] bg-linear-to-br from-card-start to-card-end p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-3"
  style="border-left-color: #e6b84d;"
>
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-edge pb-2"
  >
    <div class="flex min-w-0 items-center gap-2">
      <ArtImg
        category="icons"
        id="boon"
        alt=""
        sizeClass="h-8 w-8"
        paddingClass="p-0.5"
        bgClass="bg-black/70"
        borderClass="border border-success-edge"
        sizes="32px"
      />
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1.5">
          <h2
            class="m-0 font-serif text-base uppercase tracking-wide text-title sm:text-lg"
          >
            Boons · {goals.length}
          </h2>
          {#if readyCount}
            <span
              class="rounded-sm border border-ready-edge bg-ready-surface px-1.5 py-px font-sans text-[0.58rem] font-semibold uppercase tracking-wider text-ready"
            >
              ✓ {readyCount} ready
            </span>
          {/if}
          {#if missingCount}
            <span
              class="rounded-sm border border-warning-edge bg-warning-surface px-1.5 py-px font-sans text-[0.58rem] font-semibold uppercase tracking-wider text-title"
            >
              {missingCount} need prereqs
            </span>
          {/if}
          {#if conflictCount}
            <span
              class="rounded-sm border border-danger-edge bg-danger-surface px-1.5 py-px font-sans text-[0.58rem] font-semibold uppercase tracking-wider text-warning"
            >
              {conflictCount} conflict{conflictCount === 1 ? "" : "s"}
            </span>
          {/if}
        </div>
        <p
          class="m-0 font-sans text-[0.6rem] uppercase tracking-widest text-muted"
        >
          Core slots &amp; prerequisite planner
        </p>
      </div>
    </div>
    {#if !preview}
      <a
        href={resolve("/hades1/[section]", { section: "boons" })}
        class="inline-flex shrink-0 items-center gap-1 rounded-md border border-edge-strong bg-surface px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-label transition-colors hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover"
      >
        + Add boons
      </a>
    {/if}
  </div>

  <!-- Compact 5-slot core boon strip (wraps cleanly so boon names never truncate) -->
  <div
    class="flex flex-wrap gap-1.5"
    aria-label="Core boon slots"
  >
    {#each coreSlotState as { slot, entry } (slot)}
      {#if entry && !entry.concealed}
        {const label = $derived(maskRef(entry.boon.name, spoilers))}
        <div
          class="inline-flex min-w-0 items-center justify-between gap-1.5 rounded border border-frame bg-inset py-1 pr-1 pl-1.5"
        >
          <BoonHover boon={entry.boon} {spoilers} class="min-w-0">
            <div class="flex min-w-0 items-center gap-1.5">
              <div
                class="h-6 w-6 shrink-0 overflow-hidden rounded border border-edge-muted bg-black"
              >
                <LazyEnhancedImg
                  load={() => loadHades1BoonImage(entry.boon.id)}
                  alt=""
                  class="h-full w-full object-cover object-top"
                  placeholderClass="h-full w-full bg-surface"
                  sizes="24px"
                />
              </div>
              <div class="min-w-0 leading-tight">
                <span
                  class="block font-sans text-[0.52rem] uppercase tracking-wider text-caption"
                >
                  {slot}
                </span>
                <span
                  class="block font-sans text-[0.72rem] font-medium whitespace-nowrap text-title"
                >
                  {label}
                </span>
              </div>
            </div>
          </BoonHover>
          <button
            type="button"
            aria-label={"Remove " + label}
            onclick={() => removeBoon(entry.boon.id)}
            class="shrink-0 cursor-pointer rounded px-1 font-sans text-xs leading-none text-caption transition-colors hover:bg-button-hover hover:text-alert-hover"
            title="Remove {label}"
          >
            ×
          </button>
        </div>
      {:else if entry && entry.concealed}
        <div
          class="inline-flex min-w-0 items-center gap-1.5 rounded border border-edge-muted bg-well px-2 py-1"
        >
          <div class="min-w-0 leading-tight">
            <span
              class="block font-sans text-[0.52rem] uppercase tracking-wider text-hint"
            >
              {slot}
            </span>
            <span class="block font-sans text-[0.72rem] whitespace-nowrap text-subtle">
              Hidden boon
            </span>
          </div>
        </div>
      {:else if preview}
        <div
          class="inline-flex min-w-0 items-center rounded border border-dashed border-faint-edge bg-portrait px-2.5 py-1.5"
        >
          <span
            class="font-sans text-[0.58rem] uppercase tracking-wider text-faint"
          >
            {slot}
          </span>
        </div>
      {:else}
        <a
          href={resolve(`/hades1/[section]?kind=${slot}`, {
            section: "boons",
          })}
          class="group inline-flex min-w-0 items-center gap-1.5 rounded border border-dashed border-edge bg-portrait px-2.5 py-1.5 transition-colors hover:border-edge-hover-soft hover:bg-well-hover"
        >
          <span
            class="font-sans text-[0.58rem] uppercase tracking-wider text-note group-hover:text-link-hover"
          >
            {slot}
          </span>
          <span class="font-sans text-[0.65rem] text-[#7d2536] group-hover:text-accent">
            +
          </span>
        </a>
      {/if}
    {/each}
  </div>

  <!-- Priority goal cards (Duo, Legendary, incomplete prereqs, conflicts, hidden) -->
  {#each priorityGoals as { boon, concealed, groups, conflict } (boon.id)}
    {const label = $derived(maskRef(boon.name, spoilers))}
    {const theme = $derived(boonTheme("hades1", boon.kind))}
    {const accent = $derived(concealed ? "#591d2a" : theme.accent)}
    <section
      class="flex flex-col gap-2 rounded-md border border-edge border-l-[3px] bg-linear-to-r from-panel-start to-panel-end p-2.5 shadow-[inset_0_1px_0_rgba(255,190,112,0.06)]"
      style="border-left-color: {accent};"
    >
      <div class="flex items-start justify-between gap-2">
        <div class="flex min-w-0 flex-1 items-start gap-2">
          {#if !concealed}
            <BoonImg id={boon.id} name={boon.name} />
          {/if}
          <div class="min-w-0 flex-1">
            {#if !concealed}
              <div class="mb-0.5 flex flex-wrap items-center gap-1.5">
                <span
                  class="font-sans text-[0.58rem] uppercase tracking-widest text-accent"
                >
                  {boon.gods.join(" · ")}
                </span>
                {#if boon.kind !== "Other"}
                  <span
                    class="rounded-sm border px-1 py-px font-sans text-[0.54rem] uppercase tracking-widest {theme.badge}"
                  >
                    {boon.kind}
                  </span>
                {/if}
              </div>
            {/if}
            <h3
              class="m-0 font-serif text-sm leading-tight uppercase tracking-wide text-title sm:text-base"
            >
              {label}
            </h3>
            {#if !concealed && boon.effect}
              <p
                class="mt-0.5 mb-0 font-sans text-xs leading-snug text-copy"
              >
                {boon.effect}
              </p>
            {/if}
          </div>
        </div>
        <button
          type="button"
          aria-label={"Remove " + label}
          onclick={() => removeBoon(boon.id)}
          class="shrink-0 cursor-pointer rounded border border-edge-strong bg-surface px-2 py-0.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-copy transition-colors hover:border-alert-outline hover:bg-button-hover hover:text-alert-hover"
        >
          Remove
        </button>
      </div>

      {#if !concealed}
        {#if boon.condition}
          <p
            class="m-0 rounded border border-edge-muted bg-icon-well px-2 py-1 font-sans text-[0.72rem] leading-snug text-muted"
          >
            {boon.condition}
          </p>
        {/if}

        {#if conflict}
          <p
            class="m-0 rounded border border-button-edge bg-curse-badge px-2 py-1 font-sans text-[0.72rem] font-medium text-warning"
          >
            Conflicts with {maskRef(conflict, spoilers)}
          </p>
        {/if}

        {#if !groups.length && boon.needs.length && !conflict && !boon.condition}
          <p
            class="m-0 inline-flex w-fit items-center gap-1 rounded border border-ready-edge bg-ready-surface px-2 py-0.5 font-sans text-[0.7rem] font-semibold text-ready"
          >
            <span aria-hidden="true">✓</span>
            <span>All prerequisite groups planned</span>
          </p>
        {/if}

        {#each groups as { remaining, choices }, index (index)}
          <div class="rounded border border-edge-muted bg-tile-overlay p-2">
            <p
              class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-muted"
            >
              {index ? "Also choose" : "Choose"}
              {remaining}
              {remaining === 1 ? "more option" : "more options"}
            </p>
            <div class="flex flex-wrap gap-1">
              {#each choices as name (name)}
                {const option = $derived(byName.get(name))}
                {#if !spoilers && isHiddenRef(name)}
                  <span
                    class="inline-flex items-center rounded border border-line bg-well px-2 py-0.5 font-sans text-[0.72rem] text-subtle"
                  >
                    {maskRef(name, false)}
                  </span>
                {:else if option}
                  {const blocked = $derived(boonConflict(option, plan))}
                  <BoonHover boon={option} {spoilers}>
                    <button
                      type="button"
                      disabled={!!blocked}
                      onclick={() => (plan.boons = [...plan.boons, option.id])}
                      class="rounded border px-2 py-0.5 text-left font-sans text-[0.72rem] transition-colors {blocked
                        ? 'cursor-default border-warm-edge bg-alert-surface text-alert opacity-80'
                        : 'cursor-pointer border-edge-strong bg-surface text-label hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover'}"
                    >
                      {blocked
                        ? name + " · conflicts with " + maskRef(blocked, spoilers)
                        : "+ " + name}
                    </button>
                  </BoonHover>
                {:else if preview}
                  <span
                    class="inline-flex items-center rounded border border-edge bg-popover px-2 py-0.5 font-sans text-[0.72rem] text-copy"
                  >
                    {name}
                  </span>
                {:else}
                  <a
                    href={resolve("/hades1/[section]", {
                      section: destination(name),
                    })}
                    class="inline-flex items-center rounded border border-edge-strong bg-surface px-2 py-0.5 font-sans text-[0.72rem] text-accent underline decoration-accent/45 underline-offset-2 transition-colors hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover"
                  >
                    {name}
                  </a>
                {/if}
              {/each}
            </div>
          </div>
        {/each}
      {/if}
    </section>
  {/each}

  <!-- Compact planned supporting / core boon chips -->
  {#if supportBoons.length}
    <div class="border-t border-edge-muted pt-2">
      <p
        class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-caption"
      >
        Planned boons ({supportBoons.length})
      </p>
      <div class="flex flex-wrap gap-1.5">
        {#each supportBoons as { boon } (boon.id)}
          {const label = $derived(maskRef(boon.name, spoilers))}
          <div
            class="inline-flex items-center gap-1.5 rounded border border-edge bg-inset py-0.5 pr-1 pl-1"
          >
            <BoonHover {boon} {spoilers}>
              <div class="flex items-center gap-1.5">
                <div
                  class="h-6 w-6 shrink-0 overflow-hidden rounded border border-edge-muted bg-black"
                >
                  <LazyEnhancedImg
                    load={() => loadHades1BoonImage(boon.id)}
                    alt=""
                    class="h-full w-full object-cover object-top"
                    placeholderClass="h-full w-full bg-surface"
                    sizes="24px"
                  />
                </div>
                <span class="font-sans text-xs font-medium text-ink">
                  {label}
                </span>
                {#if boon.kind !== "Other"}
                  <span
                    class="font-sans text-[0.55rem] uppercase tracking-wider text-metadata"
                  >
                    {boon.kind}
                  </span>
                {/if}
              </div>
            </BoonHover>
            <button
              type="button"
              aria-label={"Remove " + label}
              onclick={() => removeBoon(boon.id)}
              class="cursor-pointer rounded px-1 font-sans text-xs leading-none text-caption transition-colors hover:bg-button-hover hover:text-alert-hover"
              title="Remove {label}"
            >
              ×
            </button>
          </div>
        {/each}
      </div>
    </div>
  {/if}

  {#if !goals.length}
    <div
      class="flex flex-col items-center justify-center rounded-md border border-dashed border-frame bg-icon-overlay px-4 py-5 text-center"
    >
      <p class="m-0 font-serif text-sm uppercase tracking-wide text-title">
        No boons planned yet
      </p>
      <p
        class="mt-1 mb-0 max-w-md font-sans text-xs leading-snug text-muted"
      >
        Pick a Duo or Legendary target to track exact prerequisites and conflicts.
      </p>
      {#if !preview}
        <div class="mt-2.5 flex flex-wrap justify-center gap-1.5">
          {#each ["Duo", "Legendary"] as kind (kind)}
            <a
              href={resolve(`/hades1/[section]?kind=${kind}`, {
                section: "boons",
              })}
              class="inline-flex items-center rounded border px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest transition-colors {kind ===
              'Duo'
                ? 'border-duo-outline bg-duo-badge text-duo-ink hover:border-[#5cf09d] hover:bg-duo-hover'
                : 'border-legendary-outline bg-legendary-badge text-title hover:border-highlight-outline hover:bg-legendary-hover'}"
            >
              {kind} boons
            </a>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</article>
