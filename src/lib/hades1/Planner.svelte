<script lang="ts">
  import { mirror, pact } from "./catalog.ts";
  import { cost, presets, type Plan } from "./plan.ts";
  let { plan = $bindable(), mode }: { plan: Plan; mode: "pact" | "mirror" } =
    $props();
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
  function replaceRanks(next: Record<string, number>) {
    for (const { id } of isMirror ? mirror : pact) delete plan.ranks[id];
    Object.assign(plan.ranks, next);
    if (isMirror) plan.green = [];
  }
  function rank(id: string, value: number) {
    if (value) plan.ranks[id] = value;
    else delete plan.ranks[id];
  }
</script>

<div class="bar">
  {#if isMirror}
    <strong class="metric">
      {cost(mirror, plan.ranks).toLocaleString("en-US")} Darkness
    </strong>
  {:else}
    <strong class="metric">{cost(pact, plan.ranks)} Heat</strong>
    <span>Suggested presets</span>
    {#each [8, 16, 32] as heat (heat)}
      <button onclick={() => replaceRanks(presets[heat])}>{heat} Heat</button>
    {/each}
  {/if}
  <button onclick={() => replaceRanks({})}>
    Reset {isMirror ? "Mirror" : "Pact"}
  </button>
</div>
{#if isMirror}
  <p>
    Darkness includes purchases on both sides. Only one talent per pair is
    active. Unlock rows 5, 7, 9 and 11 for 5, 10, 20 and 30 Chthonic Keys.
  </p>
{/if}
<div class="tiles">
  {#each rows as item (item.id)}
    {const level = $derived(plan.ranks[item.id] ?? 0)}
    <article class="tile">
      {#if talent(item)}
        <small style:color={item.side ? "#92e7ad" : "#ff9584"}>
          Row {item.row} · {item.side ? "Green" : "Red"}
        </small>
        {#if item.row > 12 - lockedRows}<p>
            Disabled by Routine Inspection
          </p>{/if}
        <div class="bar">
          <button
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
      <h2>{item.name}</h2>
      <p>{item.effect}</p>
      <div class="bar">
        <button
          aria-label={"Decrease " + item.name}
          disabled={!level}
          onclick={() => rank(item.id, level - 1)}
        >
          −
        </button>
        <span class="metric">{level} / {item.costs.length}</span>
        <button
          aria-label={"Increase " + item.name}
          disabled={level === item.costs.length}
          onclick={() => rank(item.id, level + 1)}
        >
          +
        </button>
        <button
          disabled={level === item.costs.length}
          onclick={() => rank(item.id, item.costs.length)}
        >
          Max
        </button>
      </div>
      <p>
        {isMirror
          ? cost([item], plan.ranks) + " Darkness paid · "
          : ""}{level === item.costs.length
          ? "Max rank"
          : "Next rank +" +
            item.costs[level] +
            (isMirror ? " Darkness" : " Heat")}
      </p>
    </article>
  {/each}
</div>
