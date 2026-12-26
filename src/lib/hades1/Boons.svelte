<script lang="ts">
  import { browser } from "$app/env";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { boons, gods, reverse, type Boon } from "./catalog.ts";
  import { boonConflict, type Plan } from "./plan.ts";
  import { isHiddenBoon, isHiddenRef, maskRef } from "./spoilers.ts";
  let { plan = $bindable(), spoilers }: { plan: Plan; spoilers: boolean } =
    $props();
  const query = $derived(
    browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams(),
  );
  const kind = $derived(query.get("kind") ?? "");
  const god = $derived(query.get("god") ?? "");
  const search = $derived(query.get("q") ?? "");
  const cast = $derived(query.get("cast") ?? "");
  function filter(key: string, value: string) {
    const url = new URL((page.shallow?.url ?? page.url).href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    void goto(
      resolve(
        url.search
          ? `/hades1/[section]${url.search as `?${string}`}`
          : "/hades1/[section]",
        { section: "boons" },
      ),
      {
        replace: true,
        shallow: true,
        reset: false,
      },
    );
  }
  const results = $derived(
    boons.filter((b) => {
      if (!spoilers && isHiddenBoon(b)) return false;
      if (god && !b.gods.includes(god)) return false;
      if (kind && b.kind !== kind) return false;
      if (cast === "standard" || cast === "shield") {
        if (b.kind !== "Cast") return false;
        const flare = b.needs.some((group) =>
          group.options.includes("Aspect of Beowulf"),
        );
        if (cast === "shield" ? !spoilers || !flare : flare) return false;
      }
      const needle = search.trim().toLowerCase();
      if (!needle) return true;
      return `${b.name} ${b.gods.join(" ")} ${b.kind} ${b.effect} ${b.stat}`
        .toLowerCase()
        .includes(needle);
    }),
  );
  function conflict(b: Boon & { id: string }): string | null {
    return boonConflict(b, plan);
  }
  function toggle(id: string) {
    plan.boons = plan.boons.includes(id)
      ? plan.boons.filter((key) => key !== id)
      : [...plan.boons, id];
  }
  function rarityLabel(valuesLength: number, index: number): string {
    if (valuesLength === 1) return "Base";
    return ["Common", "Rare", "Epic", "Heroic"][index] ?? `Rank ${index + 1}`;
  }
</script>

{#snippet links(names: string[])}
  {#each names as name, i (name)}
    {#if i}
      ·
    {/if}
    {#if (spoilers || !isHiddenRef(name)) && boons.some((x) => x.name === name)}
      <a
        href={resolve(`/hades1/[section]?q=${encodeURIComponent(name)}`, {
          section: "boons",
        })}
      >
        {maskRef(name, spoilers)}
      </a>
    {:else}{maskRef(name, spoilers)}{/if}
  {/each}
{/snippet}
<div class="bar">
  <input
    type="search"
    placeholder="Search boons, gods, and effects"
    aria-label="Search boons"
    value={search}
    oninput={(e) => filter("q", e.currentTarget.value)}
  />
  <select
    aria-label="God"
    value={god}
    onchange={(e) => filter("god", e.currentTarget.value)}
  >
    <option value="">All gods</option>
    {#each gods as g (g.id)}<option>{g.name}</option>{/each}
  </select>
  <select
    aria-label="Type"
    value={kind}
    onchange={(e) => filter("kind", e.currentTarget.value)}
  >
    <option value="">All types</option>
    {#each [...new Set(boons.map((b) => b.kind))] as type (type)}<option>
        {type}
      </option>{/each}
  </select>
  <select
    aria-label="Cast variant"
    value={cast}
    onchange={(e) => filter("cast", e.currentTarget.value)}
  >
    <option value="">All casts</option>
    <option value="standard">Standard Cast</option>
    <option value="shield">
      {spoilers ? "Beowulf Flare" : "Hidden shield aspect"}
    </option>
  </select>
  <a href={resolve("/hades1/[section]", { section: "boons" })}>Clear</a>
</div>
<p>{results.length} boons · Copy the page URL to share your filters.</p>
<div class="tiles">
  {#each results as b (b.id)}
    {const blocked = $derived(conflict(b))}
    {const added = $derived(plan.boons.includes(b.id))}
    {const unlocks = $derived(
      (reverse.get(b.name) ?? []).filter(
        (name) => spoilers || !isHiddenRef(name),
      ),
    )}
    <article class="tile">
      <small>{b.gods.join(" × ")} · {b.kind}</small>
      <h2>{b.name}</h2>
      <p>{b.effect}</p>
      {#if b.values.length}
        <p class="metric">{b.stat}</p>
        <div class="values">
          {#each b.values as value, i (i)}
            <span>
              <small>{rarityLabel(b.values.length, i)}</small><br />{value}
            </span>
          {/each}
        </div>
      {/if}
      {#if b.needs.length || b.condition}
        <details>
          <summary>Prerequisites</summary>
          {#if b.condition}<p>{b.condition}</p>{/if}
          {#each b.needs as group, index (index)}
            {const options = $derived(
              spoilers
                ? group.options
                : group.options.filter((opt) => !isHiddenRef(opt)),
            )}
            {#if options.length}
              <p>
                {index ? "And " : ""}{group.count} of {@render links(options)}
              </p>
            {/if}
          {/each}
        </details>
      {/if}
      {#if unlocks.length}
        <details>
          <summary>Helps unlock</summary>
          <p>{@render links(unlocks)}</p>
        </details>
      {/if}
      {#if b.excludes.length}
        <details>
          <summary>Incompatible with</summary>
          <p>
            {@render links(b.excludes)}
          </p>
        </details>
      {/if}
      <div class="bar">
        <button
          type="button"
          aria-pressed={added}
          disabled={!!blocked && !added}
          onclick={() => toggle(b.id)}
        >
          {added
            ? "Remove"
            : blocked
              ? "Conflicts with " + maskRef(blocked, spoilers)
              : "Add to build"}
        </button>
      </div>
    </article>
  {:else}
    <p>
      {cast === "shield" && !spoilers
        ? "Show spoilers to see casts for the hidden shield aspect."
        : "No matching boons. Try clearing a filter."}
    </p>
  {/each}
</div>

<style>
  .values {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .values small {
    font-size: 0.65rem;
  }
  .values span:nth-child(2) {
    color: #92c5ff;
  }
  .values span:nth-child(3) {
    color: #d2a0ff;
  }
  .values span:nth-child(4) {
    color: #ff9597;
  }
</style>
