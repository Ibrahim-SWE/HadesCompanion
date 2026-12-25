<script lang="ts">
  import { browser } from "$app/env";
  import { weapons, hammers } from "./catalog.ts";
  import { compatible, type Plan } from "./plan.ts";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { SvelteURL } from "svelte/reactivity";
  let {
    plan = $bindable(),
    spoilers,
    mode,
  }: { plan: Plan; spoilers: boolean; mode: "weapons" | "hammers" } = $props();
  let search = $state("");
  const id = $derived(
    (browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams()
    ).get("weapon") ?? "",
  );
  const aspect = $derived(
    (browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams()
    ).get("aspect") ?? "",
  );
  const current = $derived(weapons.find((x) => x.id === id));
  const visible = $derived(
    hammers.filter(
      (h) =>
        (!id || h.weapon === id) &&
        compatible(h, aspect) &&
        (h.name + " " + h.effect).toLowerCase().includes(search.toLowerCase()),
    ),
  );
  function change(weapon: string, a = "") {
    const url = new SvelteURL((page.shallow?.url ?? page.url).href);
    url.search = "";
    if (weapon) url.searchParams.set("weapon", weapon);
    if (a) url.searchParams.set("aspect", a);
    void goto(
      resolve(
        url.search
          ? `/hades1/[section]${url.search as `?${string}`}`
          : "/hades1/[section]",
        { section: "hammers" },
      ),
      {
        replace: true,
        shallow: true,
        reset: false,
      },
    );
  }
  function equip(weapon: string, name: string) {
    plan.weapon = weapon;
    plan.aspect = name;
    plan.level = 1;
    plan.hammers = plan.hammers.filter((key) =>
      hammers.some(
        (x) => x.id === key && x.weapon === weapon && compatible(x, name),
      ),
    );
  }
  function toggle(h: (typeof hammers)[number]) {
    if (plan.hammers.includes(h.id)) {
      plan.hammers = plan.hammers.filter((x) => x !== h.id);
      return;
    }
    if (
      h.weapon !== plan.weapon ||
      !compatible(h, plan.aspect) ||
      (aspect && aspect !== plan.aspect)
    )
      equip(h.weapon, aspect || h.requires[0] || "");
    plan.hammers = [...plan.hammers, h.id];
  }
</script>

<div class="bar">
  <select
    value={id}
    aria-label="Weapon"
    onchange={(e) => change(e.currentTarget.value)}
  >
    <option value="">All weapons</option>
    {#each weapons as w (w.id)}<option value={w.id}>{w.name}</option>{/each}
  </select>
  {#if mode === "hammers"}
    <select
      value={aspect}
      aria-label="Aspect"
      disabled={!current}
      onchange={(e) => change(id, e.currentTarget.value)}
    >
      <option value="">All aspects</option>
      {#each current?.aspects ?? [] as a (a.name)}
        {#if spoilers || !a.hidden}<option>{a.name}</option>{/if}
      {/each}
    </select>
    <input
      type="search"
      placeholder="Search upgrades"
      aria-label="Search upgrades"
      bind:value={search}
    />
  {/if}
</div>
{#if mode === "weapons"}
  {#each weapons.filter((w) => !id || id === w.id) as w (w.id)}
    <div class="bar">
      <h2>{w.name} · {w.code}</h2>
      <small>{w.unlock}</small><a
        href={resolve(
          `/hades1/[section]?weapon=${encodeURIComponent(w.id)}`,
          { section: "hammers" },
        )}
      >
        Hammers
      </a>
    </div>
    <div class="tiles">
      {#each w.aspects as a (a.name)}
        {const equipped = $derived(
          plan.weapon === w.id && plan.aspect === a.name,
        )}
        <article class="tile">
          {#if a.hidden && !spoilers}<p>Hidden aspect</p>
          {:else}
            <h2>Aspect of {a.name}</h2>
            <p>{a.effect}</p>
            <p>Titan Blood by rank · {a.costs.join(" / ")}</p>
            <div class="bar">
              <button
                aria-pressed={equipped}
                onclick={() => equip(w.id, a.name)}
              >
                {equipped ? "Equipped" : "Equip"}
              </button>
              <a
                href={resolve(
                  `/hades1/[section]?weapon=${encodeURIComponent(w.id)}&aspect=${encodeURIComponent(a.name)}`,
                  { section: "hammers" },
                )}
              >
                Compatible Hammers
              </a>
            </div>
            {#if equipped}
              <label>
                Rank <select bind:value={plan.level}>
                  {#each { length: a.costs.length }, i (i)}<option value={i + 1}>
                      {i + 1}
                    </option>{/each}
                </select>
              </label>
              <p>
                {a.costs.slice(0, plan.level).reduce((n, v) => n + v, 0)} Titan Blood
                total
              </p>
            {/if}
          {/if}
        </article>
      {/each}
    </div>
  {/each}
{:else}
  <p>
    Changing weapons or aspects replaces incompatible upgrades in your plan.
  </p>
  <div class="tiles">
    {#each visible as h (h.id)}
      {const added = $derived(plan.hammers.includes(h.id))}
      {const blocked = $derived(
        hammers.find(
          (x) => plan.hammers.includes(x.id) && h.conflicts.includes(x.name),
        ),
      )}
      <article class="tile">
        <small>{weapons.find((x) => x.id === h.weapon)?.name}</small>
        {#if h.requires.length && !spoilers}<p>Hidden aspect upgrade</p>
        {:else}
          <h2>{h.name}</h2>
          <p>{h.effect}</p>
          {#if h.requires.length}<p>Requires {h.requires.join(", ")}</p>{/if}
          {#if h.excludes.length}<p>
              Excludes {h.excludes
                .map((s) =>
                  !spoilers &&
                  weapons.find((w) => w.id === h.weapon)?.aspects[3].name === s
                    ? "hidden aspect"
                    : s,
                )
                .join(", ")}
            </p>{/if}
          {#if h.conflicts.length}<p>
              Conflicts with {h.conflicts.join(", ")}
            </p>{/if}
          <button
            aria-pressed={added}
            disabled={!!blocked && !added}
            onclick={() => toggle(h)}
          >
            {added
              ? "Remove"
              : blocked
                ? "Conflicts with " + blocked.name
                : "Add to build"}
          </button>
        {/if}
      </article>
    {:else}<p>No matching upgrades.</p>
    {/each}
  </div>
{/if}
