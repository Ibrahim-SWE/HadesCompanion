<script lang="ts">
  import { browser } from "$app/env";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { boons, gods, reverse, type Boon } from "./catalog.ts";
  import type { Plan } from "./plan.ts";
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
    boons.filter(
      (b) =>
        (!god || b.gods.includes(god)) &&
        (!kind || b.kind === kind) &&
        (!cast ||
          (cast === "standard"
            ? !b.name.endsWith("Flare")
            : !b.excludes.includes("Aspect of Beowulf"))) &&
        (b.name + " " + b.effect + " " + b.stat)
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    ),
  );
  const selected = $derived(boons.filter((x) => plan.boons.includes(x.id)));
  const slots = ["Attack", "Special", "Cast", "Dash", "Call"];
  function conflict(b: Boon & { id: string }) {
    return selected.find(
      (x) =>
        x.id !== b.id &&
        (x.excludes.includes(b.name) ||
          (slots.includes(b.kind) && b.kind === x.kind)),
    );
  }
  function toggle(id: string) {
    plan.boons = plan.boons.includes(id)
      ? plan.boons.filter((key) => key !== id)
      : [...plan.boons, id];
  }
</script>

{#snippet links(names: string[])}
  {#each names as name, i (name)}
    {#if i}
      ·
    {/if}
    {#if boons.some((x) => x.name === name)}
      <a
        href={resolve(`/hades1/[section]?q=${encodeURIComponent(name)}`, {
          section: "boons",
        })}>{name}</a
      >
    {:else}{name}{/if}
  {/each}
{/snippet}
<div class="bar">
  <input
    type="search"
    placeholder="Search boons and effects"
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
    <option value="">All aspects</option>
    <option value="standard">Standard Cast</option>
    <option value="shield">
      {spoilers ? "Beowulf" : "Hidden shield aspect"}
    </option>
  </select>
  <a href={resolve("/hades1/[section]", { section: "boons" })}>Clear</a>
</div>
<p>{results.length} boons · Copy the page URL to share your filters.</p>
<div class="tiles">
  {#each results as b (b.id)}
    {const blocked = $derived(conflict(b))}
    {const added = $derived(plan.boons.includes(b.id))}
    <article class="tile">
      <small>{b.gods.join(" × ")} · {b.kind}</small>
      <h2>{b.name}</h2>
      <p>{b.effect}</p>
      {#if b.values.length}
        <p class="metric">{b.stat}</p>
        <div class="values">
          {#each b.values as value, i (i)}
            <span>
              <small>
                {b.values.length === 1
                  ? "Base"
                  : ["Common", "Rare", "Epic", "Heroic"][i]}
              </small><br />{value}
            </span>
          {/each}
        </div>
      {/if}
      {#if b.needs.length}
        <details>
          <summary>Prerequisites</summary>
          {#each b.needs as group, index (index)}
            <p>
              {index ? "And " : ""}{group.count} of {@render links(
                group.options.map((x) =>
                  !spoilers && x === "Aspect of Beowulf"
                    ? "Hidden shield aspect"
                    : x,
                ),
              )}
            </p>
          {/each}
        </details>
      {/if}
      {#if reverse.has(b.name)}
        <details>
          <summary>Helps unlock</summary>
          <p>{@render links(reverse.get(b.name) ?? [])}</p>
        </details>
      {/if}
      {#if b.excludes.length}
        <details>
          <summary>Incompatible with</summary>
          <p>
            {@render links(
              b.excludes.map((x) =>
                !spoilers && x === "Aspect of Beowulf"
                  ? "Hidden shield aspect"
                  : x,
              ),
            )}
          </p>
        </details>
      {/if}
      <div class="bar">
        <button
          aria-pressed={added}
          disabled={!!blocked && !added}
          onclick={() => toggle(b.id)}
        >
          {added
            ? "Remove"
            : blocked
              ? "Conflicts with " + blocked.name
              : "Add to build"}
        </button>
      </div>
    </article>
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
