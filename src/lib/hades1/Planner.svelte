<script lang="ts">
  import { resolve } from "$app/paths";
  import { mirror, pact, reverse } from "./catalog.ts";
  import ArtImg from "./ArtImg.svelte";
  import BoonHover from "./BoonHover.svelte";
  import { cost, presets, type Plan } from "./plan.ts";
  let { plan = $bindable(), mode }: { plan: Plan; mode: "pact" | "mirror" } =
    $props();

  const TALENT_ICONS = new Set([
    "shadow-presence",
    "fiery-presence",
    "chthonic-vitality",
    "dark-regeneration",
    "death-defiance",
    "stubborn-defiance",
    "ruthless-reflex",
    "boiling-blood",
    "abyssal-blood",
    "infernal-soul",
    "stygian-soul",
    "deep-pockets",
    "golden-touch",
    "thick-skin",
    "high-confidence",
    "privileged-status",
    "dark-foresight",
    "gods-pride",
    "fated-authority",
    "fated-persuasion",
  ]);
  const BOON_TALENTS = new Set([
    "family-favorite",
    "olympian-favor",
    "gods-legacy",
  ]);
  const PACT_ICONS = new Set([
    "hard-labor",
    "lasting-consequences",
    "convenience-fee",
    "jury-summons",
    "calisthenics-program",
    "benefits-package",
    "middle-management",
    "underworld-customs",
    "forced-overtime",
    "heightened-security",
    "routine-inspection",
    "damage-control",
    "approval-process",
    "tight-deadline",
  ]);

  function iconIdFor(item: (typeof mirror)[number] | (typeof pact)[number]): string {
    if (talent(item)) {
      if (TALENT_ICONS.has(item.id)) return `talent-${item.id}`;
      if (BOON_TALENTS.has(item.id)) return "boon";
      return "darkness";
    }
    if (item.id === "extreme-measures") return "extreme-measures";
    if (PACT_ICONS.has(item.id)) return `pact-${item.id}`;
    return "heat";
  }
  let confirmingReset = $state(false);
  const isMirror = $derived(mode === "mirror");
  function talent(
    item: (typeof mirror)[number] | (typeof pact)[number],
  ): item is (typeof mirror)[number] {
    return "row" in item;
  }
  const rows = $derived(
    isMirror
      ? mirror.filter((t) => t.side === Number(plan.green.includes(t.row)))
      : pact,
  );
  const lockedRows = $derived(3 * (plan.ranks["routine-inspection"] ?? 0));
  function activeHeat(ranks: Record<string, number>) {
    return cost(pact, ranks);
  }
  function isPresetActive(heat: number): boolean {
    const preset = presets[heat];
    const presetKeys = Object.keys(preset);
    const activePactKeys = pact
      .map((p) => p.id)
      .filter((id) => (plan.ranks[id] ?? 0) > 0);
    return (
      activePactKeys.length === presetKeys.length &&
      presetKeys.every((id) => plan.ranks[id] === preset[id])
    );
  }
  function replaceRanks(next: Record<string, number>) {
    for (const { id } of isMirror ? mirror : pact) delete plan.ranks[id];
    Object.assign(plan.ranks, next);
    if (isMirror) plan.green = [];
    confirmingReset = false;
  }
  function rank(id: string, value: number) {
    if (value) plan.ranks[id] = value;
    else delete plan.ranks[id];
  }
</script>

<div class="bar">
  {#if isMirror}
    <ArtImg
      category="icons"
      id="darkness"
      alt=""
      sizeClass="h-9 w-9"
      paddingClass="p-0.5"
      bgClass="bg-black/70"
      sizes="36px"
    />
    <strong class="metric">
      {cost(mirror, plan.ranks).toLocaleString("en-US")} Darkness
    </strong>
    {#if lockedRows > 0}
      <small>Routine Inspection disables bottom {lockedRows} rows</small>
    {/if}
  {:else}
    <ArtImg
      category="icons"
      id="heat"
      alt=""
      sizeClass="h-9 w-9"
      paddingClass="p-0.5"
      bgClass="bg-black/70"
      sizes="36px"
    />
    <strong class="metric">{activeHeat(plan.ranks)} Heat</strong>
    <span>Suggested presets</span>
    {#each [8, 16, 32] as heat (heat)}
      <button
        type="button"
        aria-pressed={isPresetActive(heat)}
        onclick={() => replaceRanks(presets[heat])}
      >
        {heat} Heat
      </button>
    {/each}
  {/if}
  {#if confirmingReset}
    <button type="button" onclick={() => replaceRanks({})}>
      Confirm reset
    </button>
    <button type="button" onclick={() => (confirmingReset = false)}>
      Cancel
    </button>
  {:else}
    <button type="button" onclick={() => (confirmingReset = true)}>
      Reset {isMirror ? "Mirror" : "Pact"}
    </button>
  {/if}
</div>
{#if isMirror}
  <p>
    Darkness includes purchases on both sides. Only one talent per pair is
    active. Routine Inspection disables the benefits of affected rows. Boon
    requirements still use the red side of those rows. Unlock rows 5, 7, 9 and
    11 for 5, 10, 20 and 30 Chthonic Keys.
  </p>
{/if}
<div class="tiles">
  {#each rows as item (item.id)}
    {const level = $derived(plan.ranks[item.id] ?? 0)}
    {const disabledByPact = $derived(
      talent(item) && item.row > 12 - lockedRows,
    )}
    {const interactions = $derived(reverse.get(item.name) ?? [])}
    <article class={["tile", disabledByPact && "disabled-row"]}>
      {#if talent(item)}
        <small style:color={item.side ? "#92e7ad" : "#ff9584"}>
          Row {item.row} · {item.side ? "Green" : "Red"}
        </small>
        {#if disabledByPact}
          <p class="disabled-note">Disabled by Routine Inspection</p>
        {/if}
        <div class="bar">
          <button
            type="button"
            onclick={() =>
              (plan.green = item.side
                ? plan.green.filter((n) => n !== item.row)
                : [...plan.green, item.row])}
          >
            Switch to {mirror.find(
              (t) => t.row === item.row && t.side !== item.side,
            )?.name}
          </button>
        </div>
      {:else}
        <small>{cost([item], plan.ranks)} Heat</small>
      {/if}
      <div class="flex items-start gap-3">
        <ArtImg
          category="icons"
          id={iconIdFor(item)}
          alt=""
          sizeClass="h-11 w-11"
          paddingClass="p-1"
          bgClass="bg-black/70"
          borderClass={talent(item)
            ? item.side
              ? "border border-[#92e7ad]/55"
              : "border border-[#ff9584]/55"
            : "border border-[#ff4d5e]/45"}
          sizes="44px"
        />
        <div class="min-w-0 flex-1">
          <h2>{item.name}</h2>
          <p>{item.effect}</p>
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
              <BoonHover {name}>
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
          aria-label={"Decrease " + item.name}
          disabled={!level || disabledByPact}
          onclick={() => rank(item.id, level - 1)}
        >
          −
        </button>
        <span class="metric" aria-live="polite">
          {level} / {item.costs.length}
        </span>
        <button
          type="button"
          aria-label={"Increase " + item.name}
          disabled={level === item.costs.length || disabledByPact}
          onclick={() => rank(item.id, level + 1)}
        >
          +
        </button>
        <button
          type="button"
          aria-label={"Max " + item.name}
          disabled={level === item.costs.length || disabledByPact}
          onclick={() => rank(item.id, item.costs.length)}
        >
          Max
        </button>
      </div>
      <p>
        {isMirror
          ? cost([item], plan.ranks).toLocaleString("en-US") +
            " Darkness paid · "
          : ""}{level === item.costs.length
          ? "Max rank"
          : "Next rank +" +
            item.costs[level].toLocaleString("en-US") +
            (isMirror ? " Darkness" : " Heat")}
      </p>
    </article>
  {/each}
</div>

<style>
  .disabled-row {
    opacity: 0.6;
    border-style: dashed;
  }
  .disabled-note {
    color: #ff9f8e;
    font-weight: 600;
  }
</style>
