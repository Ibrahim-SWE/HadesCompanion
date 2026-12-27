<script lang="ts">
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

  function goalAccent(kind: string): string {
    const k = kind.toLowerCase();
    if (k === "duo") return "#2ecc71";
    if (k === "legendary") return "#f2b705";
    if (k === "blessing") return "#f0e6d2";
    if (k === "curse") return "#d63384";
    return "#e63946";
  }

  function badgeClass(kind: string): string {
    const k = kind.toLowerCase();
    if (k === "duo") return "border-[#2ecc71]/70 bg-[#08170f] text-[#52f09a]";
    if (k === "legendary") return "border-[#f2b705]/70 bg-[#1a1204] text-[#ffe184]";
    if (k === "blessing") return "border-[#968a9c] bg-[#1c191f] text-[#ffffff]";
    if (k === "curse") return "border-[#b82d6f] bg-[#14040c] text-[#ff8ec4]";
    return "border-[#7d2536] bg-[#14090d] text-[#f5e6c8]";
  }
</script>

<article
  class="flex flex-col gap-2.5 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-br from-[#11090d] to-[#060406] p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-3"
  style="border-left-color: #e6b84d;"
>
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-[#4a1723] pb-2"
  >
    <div class="flex min-w-0 items-center gap-2">
      <ArtImg
        category="icons"
        id="boon"
        alt=""
        sizeClass="h-8 w-8"
        paddingClass="p-0.5"
        bgClass="bg-black/70"
        borderClass="border border-[#1e7a46]"
        sizes="32px"
      />
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1.5">
          <h2
            class="m-0 font-serif text-base uppercase tracking-wide text-[#ffe184] sm:text-lg"
          >
            Boons · {goals.length}
          </h2>
          {#if readyCount}
            <span
              class="rounded-sm border border-[#3e7a48] bg-[#102415] px-1.5 py-px font-sans text-[0.58rem] font-semibold uppercase tracking-wider text-[#a8ebb3]"
            >
              ✓ {readyCount} ready
            </span>
          {/if}
          {#if missingCount}
            <span
              class="rounded-sm border border-[#8f6514] bg-[#211703] px-1.5 py-px font-sans text-[0.58rem] font-semibold uppercase tracking-wider text-[#ffe184]"
            >
              {missingCount} need prereqs
            </span>
          {/if}
          {#if conflictCount}
            <span
              class="rounded-sm border border-[#a8324a] bg-[#2a0913] px-1.5 py-px font-sans text-[0.58rem] font-semibold uppercase tracking-wider text-[#ffb3be]"
            >
              {conflictCount} conflict{conflictCount === 1 ? "" : "s"}
            </span>
          {/if}
        </div>
        <p
          class="m-0 font-sans text-[0.6rem] uppercase tracking-widest text-[#c4b3a3]"
        >
          Core slots &amp; prerequisite planner
        </p>
      </div>
    </div>
    {#if !preview}
      <a
        href={resolve("/hades1/[section]", { section: "boons" })}
        class="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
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
          class="inline-flex min-w-0 items-center justify-between gap-1.5 rounded border border-[#591d2a] bg-[#0a0709] py-1 pr-1 pl-1.5"
        >
          <BoonHover boon={entry.boon} {spoilers} class="min-w-0">
            <div class="flex min-w-0 items-center gap-1.5">
              <div
                class="h-6 w-6 shrink-0 overflow-hidden rounded border border-[#3d141f] bg-black"
              >
                <LazyEnhancedImg
                  load={() => loadHades1BoonImage(entry.boon.id)}
                  alt=""
                  class="h-full w-full object-cover object-top"
                  placeholderClass="h-full w-full bg-[#120b0f]"
                  sizes="24px"
                />
              </div>
              <div class="min-w-0 leading-tight">
                <span
                  class="block font-sans text-[0.52rem] uppercase tracking-wider text-[#b5a395]"
                >
                  {slot}
                </span>
                <span
                  class="block font-sans text-[0.72rem] font-medium whitespace-nowrap text-[#ffe184]"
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
            class="shrink-0 cursor-pointer rounded px-1 font-sans text-xs leading-none text-[#b5a395] transition-colors hover:bg-[#3f0c17] hover:text-[#ffd1c7]"
            title="Remove {label}"
          >
            ×
          </button>
        </div>
      {:else if entry && entry.concealed}
        <div
          class="inline-flex min-w-0 items-center gap-1.5 rounded border border-[#3d141f] bg-[#0c070a] px-2 py-1"
        >
          <div class="min-w-0 leading-tight">
            <span
              class="block font-sans text-[0.52rem] uppercase tracking-wider text-[#8e7b6d]"
            >
              {slot}
            </span>
            <span class="block font-sans text-[0.72rem] whitespace-nowrap text-[#ab988a]">
              Hidden boon
            </span>
          </div>
        </div>
      {:else if preview}
        <div
          class="inline-flex min-w-0 items-center rounded border border-dashed border-[#36121b] bg-[#080507] px-2.5 py-1.5"
        >
          <span
            class="font-sans text-[0.58rem] uppercase tracking-wider text-[#6e5c52]"
          >
            {slot}
          </span>
        </div>
      {:else}
        <a
          href={resolve(`/hades1/[section]?kind=${slot}`, {
            section: "boons",
          })}
          class="group inline-flex min-w-0 items-center gap-1.5 rounded border border-dashed border-[#4a1723] bg-[#080507] px-2.5 py-1.5 transition-colors hover:border-[#ffd15c]/60 hover:bg-[#1a0b10]"
        >
          <span
            class="font-sans text-[0.58rem] uppercase tracking-wider text-[#9c8a7c] group-hover:text-[#ffe184]"
          >
            {slot}
          </span>
          <span class="font-sans text-[0.65rem] text-[#7d2536] group-hover:text-[#ffd15c]">
            +
          </span>
        </a>
      {/if}
    {/each}
  </div>

  <!-- Priority goal cards (Duo, Legendary, incomplete prereqs, conflicts, hidden) -->
  {#each priorityGoals as { boon, concealed, groups, conflict } (boon.id)}
    {const label = $derived(maskRef(boon.name, spoilers))}
    {const accent = $derived(concealed ? "#591d2a" : goalAccent(boon.kind))}
    <section
      class="flex flex-col gap-2 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-r from-[#0a0709] to-[#120b0f] p-2.5 shadow-[inset_0_1px_0_rgba(255,190,112,0.06)]"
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
                  class="font-sans text-[0.58rem] uppercase tracking-widest text-[#ffd15c]"
                >
                  {boon.gods.join(" · ")}
                </span>
                <span
                  class="rounded-sm border px-1 py-px font-sans text-[0.54rem] uppercase tracking-widest {badgeClass(
                    boon.kind,
                  )}"
                >
                  {boon.kind}
                </span>
              </div>
            {/if}
            <h3
              class="m-0 font-serif text-sm leading-tight uppercase tracking-wide text-[#ffe184] sm:text-base"
            >
              {label}
            </h3>
            {#if !concealed && boon.effect}
              <p
                class="mt-0.5 mb-0 font-sans text-xs leading-snug text-[#dcd0bf]"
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
          class="shrink-0 cursor-pointer rounded border border-[#7d2536] bg-[#120b0f] px-2 py-0.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-[#dcd0bf] transition-colors hover:border-[#ff9584] hover:bg-[#3f0c17] hover:text-[#ffd1c7]"
        >
          Remove
        </button>
      </div>

      {#if !concealed}
        {#if boon.condition}
          <p
            class="m-0 rounded border border-[#3d141f] bg-[#070506] px-2 py-1 font-sans text-[0.72rem] leading-snug text-[#c4b3a3]"
          >
            {boon.condition}
          </p>
        {/if}

        {#if conflict}
          <p
            class="m-0 rounded border border-[#7d2c3b] bg-[#220715] px-2 py-1 font-sans text-[0.72rem] font-medium text-[#ffb3be]"
          >
            Conflicts with {maskRef(conflict, spoilers)}
          </p>
        {/if}

        {#if !groups.length && boon.needs.length && !conflict && !boon.condition}
          <p
            class="m-0 inline-flex w-fit items-center gap-1 rounded border border-[#3e7a48] bg-[#102415] px-2 py-0.5 font-sans text-[0.7rem] font-semibold text-[#a8ebb3]"
          >
            <span aria-hidden="true">✓</span>
            <span>All prerequisite groups planned</span>
          </p>
        {/if}

        {#each groups as { remaining, choices }, index (index)}
          <div class="rounded border border-[#3d141f] bg-[#070506]/90 p-2">
            <p
              class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-[#c4b3a3]"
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
                    class="inline-flex items-center rounded border border-[#2e1018] bg-[#0c070a] px-2 py-0.5 font-sans text-[0.72rem] text-[#ab988a]"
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
                        ? 'cursor-default border-[#4a242b] bg-[#1a0d10] text-[#b88d94] opacity-80'
                        : 'cursor-pointer border-[#7d2536] bg-[#120b0f] text-[#f5e6c8] hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]'}"
                    >
                      {blocked
                        ? name + " · conflicts with " + maskRef(blocked, spoilers)
                        : "+ " + name}
                    </button>
                  </BoonHover>
                {:else if preview}
                  <span
                    class="inline-flex items-center rounded border border-[#4a1723] bg-[#11090d] px-2 py-0.5 font-sans text-[0.72rem] text-[#dcd0bf]"
                  >
                    {name}
                  </span>
                {:else}
                  <a
                    href={resolve("/hades1/[section]", {
                      section: destination(name),
                    })}
                    class="inline-flex items-center rounded border border-[#7d2536] bg-[#120b0f] px-2 py-0.5 font-sans text-[0.72rem] text-[#ffd15c] underline decoration-[#ffd15c]/45 underline-offset-2 transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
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
    <div class="border-t border-[#3d141f] pt-2">
      <p
        class="m-0 mb-1.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest text-[#b5a395]"
      >
        Planned boons ({supportBoons.length})
      </p>
      <div class="flex flex-wrap gap-1.5">
        {#each supportBoons as { boon } (boon.id)}
          {const label = $derived(maskRef(boon.name, spoilers))}
          <div
            class="inline-flex items-center gap-1.5 rounded border border-[#4a1723] bg-[#0a0709] py-0.5 pr-1 pl-1"
          >
            <BoonHover {boon} {spoilers}>
              <div class="flex items-center gap-1.5">
                <div
                  class="h-6 w-6 shrink-0 overflow-hidden rounded border border-[#3d141f] bg-black"
                >
                  <LazyEnhancedImg
                    load={() => loadHades1BoonImage(boon.id)}
                    alt=""
                    class="h-full w-full object-cover object-top"
                    placeholderClass="h-full w-full bg-[#120b0f]"
                    sizes="24px"
                  />
                </div>
                <span class="font-sans text-xs font-medium text-[#f5ede0]">
                  {label}
                </span>
                <span
                  class="font-sans text-[0.55rem] uppercase tracking-wider text-[#a9998a]"
                >
                  {boon.kind}
                </span>
              </div>
            </BoonHover>
            <button
              type="button"
              aria-label={"Remove " + label}
              onclick={() => removeBoon(boon.id)}
              class="cursor-pointer rounded px-1 font-sans text-xs leading-none text-[#b5a395] transition-colors hover:bg-[#3f0c17] hover:text-[#ffd1c7]"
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
      class="flex flex-col items-center justify-center rounded-md border border-dashed border-[#591d2a] bg-[#070506]/70 px-4 py-5 text-center"
    >
      <p class="m-0 font-serif text-sm uppercase tracking-wide text-[#ffe184]">
        No boons planned yet
      </p>
      <p
        class="mt-1 mb-0 max-w-md font-sans text-xs leading-snug text-[#c4b3a3]"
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
                ? 'border-[#2ecc71]/65 bg-[#081a10] text-[#7df7b4] hover:border-[#5cf09d] hover:bg-[#0d2919]'
                : 'border-[#f2b705]/65 bg-[#1e1504] text-[#ffe184] hover:border-[#ffe184] hover:bg-[#2d2006]'}"
            >
              {kind} boons
            </a>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</article>
