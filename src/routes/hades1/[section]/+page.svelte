<script lang="ts">
  import { progress } from "#lib/profiles.ts";
  import { browser } from "$app/env";
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { sections } from "#lib/games.ts";
  import { gods, gifts, sources, boons } from "#lib/hades1/catalog.ts";
  import { fresh, decode, encode } from "#lib/hades1/plan.ts";
  import Boons from "#lib/hades1/Boons.svelte";
  import Planner from "#lib/hades1/Planner.svelte";
  import Arms from "#lib/hades1/Arms.svelte";
  import Build from "#lib/hades1/Build.svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const section = $derived(data.section);
  const god = $derived(
    (browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams()
    ).get("god"),
  );
  const incoming = $derived(
    (browser
      ? (page.shallow?.url ?? page.url).searchParams
      : new URLSearchParams()
    ).get("build"),
  );
  let ready = $state(false);
  let plan = $state(fresh());
  let unlocked = $state<string[]>([]);
  let spoilers = $state(false);
  let revealed = $state<string[]>([]);
  let message = $state("");
  let reset = $state(false);
  function restore() {
    try {
      plan = decode(progress.getItem("hades1:plan") ?? "") ?? fresh();
    } catch {
      message = "Storage unavailable. Copy your build link before leaving.";
    }
  }
  onMount(() => {
    restore();
    try {
      spoilers = localStorage.getItem("spoilers") === "show";
      const saved = JSON.parse(progress.getItem("hades1:unlocked") ?? "[]");
      if (Array.isArray(saved))
        unlocked = saved.filter((x) => typeof x === "string");
    } catch {
      message = "Could not read saved progress.";
    }
    ready = true;
  });
  $effect(() => {
    if (!ready) return;
    if (incoming) {
      const shared = decode(incoming);
      if (shared) plan = shared;
      else message = "Invalid build link. Your saved build is unchanged.";
    } else restore();
  });
  $effect(() => {
    if (!ready) return;
    const token = encode(plan);
    try {
      if (!incoming) progress.setItem("hades1:plan", token);
      localStorage.setItem("spoilers", spoilers ? "show" : "hide");
      progress.setItem("hades1:unlocked", JSON.stringify(unlocked));
    } catch {
      message = "Unable to save locally. Copy your build link before leaving.";
    }
  });
  function closePreview(save: boolean) {
    const url = new URL((page.shallow?.url ?? page.url).href);
    url.searchParams.delete("build");
    if (save) progress.setItem("hades1:plan", encode(plan));
    void goto(
      resolve(
        url.search
          ? `/hades1/[section]${url.search as `?${string}`}`
          : "/hades1/[section]",
        { section },
      ),
      {
        replace: true,
        shallow: true,
        reset: false,
      },
    );
  }
</script>

<section class="guide">
  <small>Hades · Zagreus</small>
  <h1>{sections[section][0]}</h1>
  <div class="bar">
    <a href={resolve("/hades1/[section]", { section: "build" })}>
      Build · {plan.boons.length} boons · {plan.hammers.length} Hammers
    </a>
    <label>
      <input type="checkbox" bind:checked={spoilers} /> Show spoilers
    </label>
  </div>
  {#if message}<p role="status">{message}</p>{/if}
  {#if incoming}
    <div class="bar">
      Shared preview
      {#if decode(incoming)}<button onclick={() => closePreview(true)}>
          Replace my build
        </button>{/if}
      <button onclick={() => closePreview(false)}>Return to my build</button>
    </div>
  {/if}
  {#if section === "boons"}
    <Boons bind:plan {spoilers} />
  {:else if section === "pact" || section === "mirror"}
    <Planner bind:plan mode={section} />
  {:else if section === "weapons" || section === "hammers"}
    <Arms bind:plan mode={section} {spoilers} />
  {:else if section === "gods" || section === "curses"}
    {#if god}<a href={resolve("/hades1/[section]", { section: "gods" })}
        >All gods</a
      >{/if}
    <div class="tiles">
      {#each gods.filter((g) => (!god || god === g.name) && (section !== "curses" || g.curse)) as g (g.id)}
        <article class="tile">
          <small>{g.curse || "Boons"}</small>
          <h2>
            <a
              href={resolve(
                `/hades1/[section]?god=${encodeURIComponent(g.name)}`,
                { section: "gods" },
              )}>{g.name}</a
            >
          </h2>
          <p>{g.effect}</p>
          <p>{gifts.find((x) => x.giver === g.name)?.name}</p>
          <a
            href={resolve(
              `/hades1/[section]?god=${encodeURIComponent(g.name)}`,
              { section: "boons" },
            )}
          >
            View {boons.filter((b) => b.gods.includes(g.name)).length} boons →
          </a>
        </article>
      {:else}<p>No matching god.</p>{/each}
    </div>
  {:else if section === "keepsakes" || section === "companions"}
    {#if section === "companions"}<p>
        Raise a summon from one to five uses per run with 1, 2, 3 and 4
        Ambrosia.
      </p>{/if}
    <div class="tiles">
      {#each gifts.filter((x) => x.companion === (section === "companions")) as gift (gift.id)}
        {const slot = $derived(gift.companion ? "companion" : "keepsake")}
        <article class="tile">
          {#if gift.hidden && !spoilers && !revealed.includes(gift.id)}
            <button onclick={() => revealed.push(gift.id)}>
              Reveal {slot}
            </button>
          {:else}
            <small>{gift.giver}</small>
            <h2>{gift.name}</h2>
            <p>{gift.effect}</p>
            <div class="bar">
              <button
                aria-pressed={plan[slot] === gift.id}
                onclick={() =>
                  (plan[slot] = plan[slot] === gift.id ? "" : gift.id)}
              >
                {plan[slot] === gift.id ? "Unequip" : "Equip"}
              </button>
              <label>
                <input type="checkbox" value={gift.id} bind:group={unlocked} /> Unlocked
              </label>
            </div>
          {/if}
        </article>
      {/each}
    </div>
  {/if}
  {#if ["build", "pact", "mirror"].includes(section)}
    <Build {plan} {section} />
    {#if section === "build"}
      <div class="bar">
        {#if reset}
          <button
            onclick={() => {
              plan = fresh();
              reset = false;
            }}
          >
            Confirm reset
          </button><button onclick={() => (reset = false)}>Cancel</button>
        {:else}<button onclick={() => (reset = true)}>Reset build</button>{/if}
      </div>
    {/if}
  {/if}
  <details>
    <summary>Sources and coverage</summary>
    <p>
      English, normal mode. Rank tables and prerequisites are based on public
      references. Unconfirmed values and Pom scaling are omitted. Builds are
      planning notes, not a simulation of boon offers.
    </p>
    <div class="bar">
      {#each sources as source (source[1])}<a
          href={"https://justgameguides.com/game/hades/" + source[1]}
        >
          {source[0]}
        </a>{/each}
      <a href="https://github.com/mikemerin/HadesTracker/tree/master/src/data">
        Prerequisites and exclusions
      </a>
      <a href="https://www.supergiantgames.com/blog/hades-updates/">
        Supergiant patch notes
      </a>
    </div>
  </details>
</section>
