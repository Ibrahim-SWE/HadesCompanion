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
    if (k === "duo") return "#d6bc7b";
    if (k === "legendary") return "#ff9c54";
    if (k === "blessing") return "#e6d5c4";
    if (k === "curse") return "#a83b5b";
    return "#c96f4a";
  }

  function badgeClass(kind: string): string {
    const k = kind.toLowerCase();
    if (k === "duo") return "border-[#614e25] bg-[#1f190d] text-[#ffdf96]";
    if (k === "legendary") return "border-[#6e421f] bg-[#21140a] text-[#ffb26b]";
    if (k === "blessing") return "border-[#7d6d66] bg-[#2b2421] text-[#f2e6da]";
    if (k === "curse") return "border-[#5c1e33] bg-[#17090e] text-[#de7e98]";
    return "border-[#58352b] bg-[#1c1311] text-[#eed8ac]";
  }
</script>

<article
  class="flex flex-col gap-3 rounded-md border border-[#4f3026] border-l-[3px] bg-linear-to-br from-[#1d1311] to-[#120c0b] p-3 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-4"
  style="border-left-color: #d6bc7b;"
>
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-[#4f3026] pb-2.5"
  >
    <div class="flex items-center gap-2.5">
      <ArtImg
        category="icons"
        id="ambrosia"
        alt=""
        sizeClass="h-9 w-9"
        paddingClass="p-0.5"
        bgClass="bg-black/70"
        borderClass="border border-[#614e25]"
        sizes="36px"
      />
      <div>
        <h2
          class="m-0 font-serif text-lg uppercase tracking-wide text-[#ffdf96]"
        >
          Boons · {goals.length}
        </h2>
        <p class="m-0 font-sans text-[0.65rem] uppercase tracking-widest text-[#c8af9a]">
          Prerequisite planner
        </p>
      </div>
    </div>
    {#if !preview}
      <a
        href={resolve("/hades1/[section]", { section: "boons" })}
        class="inline-flex items-center gap-1 rounded-md border border-[#6b4934] bg-[#211917] px-2.5 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#eed8ac] transition-colors hover:border-[#ffbe70] hover:bg-[#421f18] hover:text-[#ffdf96]"
      >
        Browse boons
      </a>
    {/if}
  </div>

  {#each goals as { boon, groups, conflict } (boon.id)}
    {const concealed = $derived(!spoilers && isHiddenRef(boon.name))}
    {const label = $derived(maskRef(boon.name, spoilers))}
    {const accent = $derived(concealed ? "#58352b" : goalAccent(boon.kind))}
    <section
      class="flex flex-col gap-2.5 rounded-md border border-[#4f3026] border-l-[3px] bg-linear-to-r from-[#170f0e] to-[#211917] p-3 shadow-[inset_0_1px_0_rgba(255,190,112,0.06)]"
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
                  class="font-sans text-[0.62rem] uppercase tracking-widest text-[#ffbe70]"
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
              class="m-0 font-serif text-base leading-tight uppercase tracking-wide text-[#ffdf96]"
            >
              {label}
            </h3>
            {#if !concealed && boon.effect}
              <p class="mt-1 mb-0 font-sans text-xs leading-snug text-[#d4bfac]">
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
          class="cursor-pointer rounded-md border border-[#6b4934] bg-[#211917] px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-[#d4bfac] transition-colors hover:border-[#ff9584] hover:bg-[#3a1818] hover:text-[#ffd1c7]"
        >
          Remove
        </button>
      </div>

      {#if !concealed}
        {#if boon.condition}
          <p
            class="m-0 rounded border border-[#4a2e24] bg-[#140d0c] px-2.5 py-1.5 font-sans text-xs leading-snug text-[#c8af9a]"
          >
            {boon.condition}
          </p>
        {/if}

        {#if conflict}
          <p
            class="m-0 rounded border border-[#7d2c3b] bg-[#240d15] px-2.5 py-1.5 font-sans text-xs font-medium text-[#ffb3be]"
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
            class="rounded-md border border-[#4a2e24] bg-[#140d0c]/90 p-2.5"
          >
            <p
              class="m-0 mb-2 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#c8af9a]"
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
                    class="inline-flex items-center rounded-md border border-[#3d261f] bg-[#1a1210] px-2.5 py-1 font-sans text-xs text-[#b59c87]"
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
                        : 'cursor-pointer border-[#6b4934] bg-[#211917] text-[#eed8ac] hover:border-[#ffbe70] hover:bg-[#421f18] hover:text-[#ffdf96]'}"
                    >
                      {blocked
                        ? name + " · conflicts with " + maskRef(blocked, spoilers)
                        : "+ " + name}
                    </button>
                  </BoonHover>
                {:else if preview}
                  <span
                    class="inline-flex items-center rounded-md border border-[#4f3026] bg-[#1d1311] px-2.5 py-1 font-sans text-xs text-[#d4bfac]"
                  >
                    {name}
                  </span>
                {:else}
                  <a
                    href={resolve("/hades1/[section]", {
                      section: destination(name),
                    })}
                    class="inline-flex items-center rounded-md border border-[#6b4934] bg-[#211917] px-2.5 py-1 font-sans text-xs text-[#f3bb75] underline decoration-[#ffbe70]/45 underline-offset-2 transition-colors hover:border-[#ffbe70] hover:bg-[#421f18] hover:text-[#ffdf96]"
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
      class="flex flex-col items-center justify-center rounded-md border border-dashed border-[#58352b] bg-[#140d0c]/70 px-4 py-8 text-center"
    >
      <p class="m-0 font-serif text-base uppercase tracking-wide text-[#ffdf96]">
        No boons planned yet
      </p>
      <p class="mt-1.5 mb-0 max-w-md font-sans text-xs leading-relaxed text-[#c8af9a]">
        Choose a Duo or Legendary boon to see which combinations you need.
      </p>
      {#if !preview}
        <div class="mt-3 flex flex-wrap justify-center gap-2">
          {#each ["Duo", "Legendary"] as kind (kind)}
            <a
              href={resolve(`/hades1/[section]?kind=${kind}`, {
                section: "boons",
              })}
              class="inline-flex items-center rounded-md border border-[#6b4934] bg-[#211917] px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#eed8ac] transition-colors hover:border-[#ffbe70] hover:bg-[#421f18] hover:text-[#ffdf96]"
            >
              {kind} boons
            </a>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</article>
