<script lang="ts">
  import { boons, gifts, mirror } from "./catalog.ts";
  import {
    plannedRequirements,
    missingRequirements,
    boonConflict,
    type Plan,
  } from "./plan.ts";
  import { maskRef, isHiddenRef } from "./spoilers.ts";
  import BoonImg from "./BoonImg.svelte";
  import BoonHover from "./BoonHover.svelte";
  import ArtImg from "./ArtImg.svelte";
  import { resolve } from "$app/paths";

  let {
    plan = $bindable(),
    spoilers,
    preview,
  }: { plan: Plan; spoilers: boolean; preview: boolean } = $props();

  const planned = $derived(plannedRequirements(plan));
  const goals = $derived(
    boons
      .filter((b) => plan.boons.includes(b.id))
      .map((boon) => ({
        boon,
        groups: missingRequirements(boon, planned),
        conflict: boonConflict(boon, plan),
      })),
  );
  const byName = new Map(boons.map((b) => [b.name, b]));

  function destination(name: string) {
    if (gifts.some((g) => g.name === name)) return "keepsakes";
    if (mirror.some((m) => m.name === name)) return "mirror";
    return "weapons";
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
  class="flex flex-col gap-3 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-br from-[#11090d] to-[#060406] p-3 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-4"
  style="border-left-color: #e6b84d;"
>
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-[#4a1723] pb-2.5"
  >
    <div class="flex items-center gap-2.5">
      <ArtImg
        category="icons"
        id="ambrosia"
        alt=""
        sizeClass="h-9 w-9"
        paddingClass="p-0.5"
        bgClass="bg-black/70"
        borderClass="border border-[#1e7a46]"
        sizes="36px"
      />
      <div>
        <h2
          class="m-0 font-serif text-lg uppercase tracking-wide text-[#ffe184]"
        >
          Boons · {goals.length}
        </h2>
        <p class="m-0 font-sans text-[0.65rem] uppercase tracking-widest text-[#c4b3a3]">
          Prerequisite planner
        </p>
      </div>
    </div>
    {#if !preview}
      <a
        href={resolve("/hades1/[section]", { section: "boons" })}
        class="inline-flex items-center gap-1 rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
      >
        Browse boons
      </a>
    {/if}
  </div>

  {#each goals as { boon, groups, conflict } (boon.id)}
    {const concealed = $derived(!spoilers && isHiddenRef(boon.name))}
    {const label = $derived(maskRef(boon.name, spoilers))}
    {const accent = $derived(concealed ? "#591d2a" : goalAccent(boon.kind))}
    <section
      class="flex flex-col gap-2.5 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-r from-[#0a0709] to-[#120b0f] p-3 shadow-[inset_0_1px_0_rgba(255,190,112,0.06)]"
      style="border-left-color: {accent};"
    >
      <div class="flex flex-wrap items-start justify-between gap-2.5">
        <div class="flex min-w-0 flex-1 items-start gap-2.5">
          {#if !concealed}
            <BoonImg id={boon.id} name={boon.name} />
          {/if}
          <div class="min-w-0 flex-1">
            {#if !concealed}
              <div class="mb-0.5 flex flex-wrap items-center gap-1.5">
                <span
                  class="font-sans text-[0.62rem] uppercase tracking-widest text-[#ffd15c]"
                >
                  {boon.gods.join(" · ")}
                </span>
                <span
                  class="rounded-sm border px-1.5 py-px font-sans text-[0.58rem] uppercase tracking-widest {badgeClass(
                    boon.kind,
                  )}"
                >
                  {boon.kind}
                </span>
              </div>
            {/if}
            <h3
              class="m-0 font-serif text-base leading-tight uppercase tracking-wide text-[#ffe184]"
            >
              {label}
            </h3>
            {#if !concealed && boon.effect}
              <p class="mt-1 mb-0 font-sans text-xs leading-snug text-[#dcd0bf]">
                {boon.effect}
              </p>
            {/if}
          </div>
        </div>
        <button
          type="button"
          aria-label={"Remove " + label}
          onclick={() =>
            (plan.boons = plan.boons.filter((id) => id !== boon.id))}
          class="cursor-pointer rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-[#dcd0bf] transition-colors hover:border-[#ff9584] hover:bg-[#3f0c17] hover:text-[#ffd1c7]"
        >
          Remove
        </button>
      </div>

      {#if !concealed}
        {#if boon.condition}
          <p
            class="m-0 rounded border border-[#3d141f] bg-[#070506] px-2.5 py-1.5 font-sans text-xs leading-snug text-[#c4b3a3]"
          >
            {boon.condition}
          </p>
        {/if}

        {#if conflict}
          <p
            class="m-0 rounded border border-[#7d2c3b] bg-[#220715] px-2.5 py-1.5 font-sans text-xs font-medium text-[#ffb3be]"
          >
            Conflicts with {maskRef(conflict, spoilers)}
          </p>
        {/if}

        {#if !groups.length && boon.needs.length && !conflict && !boon.condition}
          <p
            class="m-0 inline-flex w-fit items-center gap-1.5 rounded border border-[#3e7a48] bg-[#102415] px-2.5 py-1 font-sans text-xs font-semibold text-[#a8ebb3]"
          >
            <span aria-hidden="true">✓</span>
            <span>All prerequisite groups planned</span>
          </p>
        {/if}

        {#each groups as { remaining, choices }, index (index)}
          <div
            class="rounded-md border border-[#3d141f] bg-[#070506]/90 p-2.5"
          >
            <p
              class="m-0 mb-2 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#c4b3a3]"
            >
              {index ? "Also choose" : "Choose"}
              {remaining}
              {remaining === 1 ? "more option" : "more options"}
            </p>
            <div class="flex flex-wrap gap-1.5">
              {#each choices as name (name)}
                {const option = $derived(byName.get(name))}
                {#if !spoilers && isHiddenRef(name)}
                  <span
                    class="inline-flex items-center rounded-md border border-[#2e1018] bg-[#0c070a] px-2.5 py-1 font-sans text-xs text-[#ab988a]"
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
                      class="rounded-md border px-2.5 py-1 text-left font-sans text-xs transition-colors {blocked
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
                    class="inline-flex items-center rounded-md border border-[#4a1723] bg-[#11090d] px-2.5 py-1 font-sans text-xs text-[#dcd0bf]"
                  >
                    {name}
                  </span>
                {:else}
                  <a
                    href={resolve("/hades1/[section]", {
                      section: destination(name),
                    })}
                    class="inline-flex items-center rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1 font-sans text-xs text-[#ffd15c] underline decoration-[#ffd15c]/45 underline-offset-2 transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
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
  {:else}
    <div
      class="flex flex-col items-center justify-center rounded-md border border-dashed border-[#591d2a] bg-[#070506]/70 px-4 py-8 text-center"
    >
      <p class="m-0 font-serif text-base uppercase tracking-wide text-[#ffe184]">
        No boons planned yet
      </p>
      <p class="mt-1.5 mb-0 max-w-md font-sans text-xs leading-relaxed text-[#c4b3a3]">
        Choose a Duo or Legendary boon to see which combinations you need.
      </p>
      {#if !preview}
        <div class="mt-3 flex flex-wrap justify-center gap-2">
          {#each ["Duo", "Legendary"] as kind (kind)}
            <a
              href={resolve(`/hades1/[section]?kind=${kind}`, {
                section: "boons",
              })}
              class="inline-flex items-center rounded-md border border-[#7d2536] bg-[#120b0f] px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
            >
              {kind} boons
            </a>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</article>
