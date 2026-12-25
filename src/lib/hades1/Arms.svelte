<script lang="ts">
  import { browser } from "$app/env";
  import { weapons, hammers, reverse } from "./catalog.ts";
  import { compatible, type Plan } from "./plan.ts";
  import { isHiddenAspect } from "./spoilers.ts";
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
  let revealed = $state<string[]>([]);
  let prevSpoilers = false;
  $effect(() => {
    if (prevSpoilers && !spoilers) revealed = [];
    prevSpoilers = spoilers;
  });
  const id = $derived(
    (browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams()
    ).get("weapon") ?? "",
  );
  const rawAspect = $derived(
    (browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams()
    ).get("aspect") ?? "",
  );
  const aspectHidden = $derived(
    Boolean(rawAspect && id && isHiddenAspect(id, rawAspect)),
  );
  const aspect = $derived(aspectHidden && !spoilers ? "" : rawAspect);
  const current = $derived(weapons.find((x) => x.id === id));
  const visible = $derived(
    hammers.filter((h) => {
      if (id && h.weapon !== id) return false;
      if (!compatible(h, aspect)) return false;
      const hidden = h.requires.some((a) => isHiddenAspect(h.weapon, a));
      const needle = search.trim().toLowerCase();
      if (!needle) return true;
      if (hidden && !spoilers && !revealed.includes(h.id)) return false;
      return (h.name + " " + h.effect).toLowerCase().includes(needle);
    }),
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
        { section: mode },
      ),
      {
        replace: true,
        shallow: true,
        reset: false,
      },
    );
  }
  function equip(weapon: string, name: string) {
    if (plan.weapon === weapon && plan.aspect === name) return;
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
    const targetAspect =
      h.weapon === plan.weapon && compatible(h, plan.aspect)
        ? plan.aspect
        : aspect || h.requires[0] || "";
    if (h.weapon !== plan.weapon || targetAspect !== plan.aspect) {
      equip(h.weapon, targetAspect);
    }
    plan.hammers = [...plan.hammers, h.id];
  }
  function aspectIsHidden(weaponId: string, name: string): boolean {
    return isHiddenAspect(weaponId, name);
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
        {const unlocks = $derived(reverse.get(`Aspect of ${a.name}`) ?? [])}
        <article class="tile">
          {#if a.hidden && !spoilers && !revealed.includes(a.name)}
            <button
              type="button"
              onclick={() => (revealed = [...revealed, a.name])}
            >
              Reveal hidden aspect
            </button>
          {:else}
            <h2>Aspect of {a.name}</h2>
            <p>{a.effect}</p>
            <p>Titan Blood by rank · {a.costs.join(" / ")}</p>
            {#if unlocks.length}
              <details>
                <summary>Boon interactions</summary>
                <p>
                  {#each unlocks as name, i (name)}
                    {#if i}
                      ·
                    {/if}
                    <a
                      href={resolve(
                        `/hades1/[section]?q=${encodeURIComponent(name)}`,
                        { section: "boons" },
                      )}>{name}</a
                    >
                  {/each}
                </p>
              </details>
            {/if}
            <div class="bar">
              <button
                type="button"
                aria-pressed={equipped}
                disabled={equipped}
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
              {#if a.hidden && !spoilers}
                <button
                  type="button"
                  onclick={() =>
                    (revealed = revealed.filter((x) => x !== a.name))}
                >
                  Hide
                </button>
              {/if}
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
    {#if plan.hammers.length > 2}
      <strong class="metric">
        ({plan.hammers.length} Hammers selected — normal runs grant 2.)
      </strong>
    {/if}
  </p>
  <div class="tiles">
    {#each visible as h (h.id)}
      {const added = $derived(plan.hammers.includes(h.id))}
      {const blocked = $derived(
        hammers.find(
          (x) => plan.hammers.includes(x.id) && h.conflicts.includes(x.name),
        ),
      )}
      {const requiresHidden = $derived(
        h.requires.some((a) => aspectIsHidden(h.weapon, a)),
      )}
      <article class="tile">
        <small>{weapons.find((x) => x.id === h.weapon)?.name}</small>
        {#if requiresHidden && !spoilers && !revealed.includes(h.id)}
          <button
            type="button"
            onclick={() => (revealed = [...revealed, h.id])}
          >
            Reveal hidden upgrade
          </button>
        {:else}
          <h2>{h.name}</h2>
          <p>{h.effect}</p>
          {#if h.requires.length}<p>Requires {h.requires.join(", ")}</p>{/if}
          {#if h.excludes.length}<p>
              Excludes {h.excludes
                .map((s) =>
                  !spoilers && aspectIsHidden(h.weapon, s)
                    ? "hidden aspect"
                    : s,
                )
                .join(", ")}
            </p>{/if}
          {#if h.conflicts.length}<p>
              Conflicts with {h.conflicts.join(", ")}
            </p>{/if}
          <div class="bar">
            <button
              type="button"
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
            {#if requiresHidden && !spoilers}
              <button
                type="button"
                onclick={() => (revealed = revealed.filter((x) => x !== h.id))}
              >
                Hide
              </button>
            {/if}
          </div>
        {/if}
      </article>
    {:else}<p>No matching upgrades.</p>
    {/each}
  </div>
{/if}
