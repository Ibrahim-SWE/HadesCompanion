<script lang="ts">
  import { onMount } from "svelte";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import {
    active,
    addProfile,
    listProfiles,
    snapshot,
    base,
    type Profile,
    type Game,
  } from "#lib/profiles.ts";
  import { decode } from "#lib/hades1/plan.ts";
  let game = $state<Game>("hades1");
  let profiles = $state<Profile[]>([base]);
  let current = $state(base);
  let name = $state("");
  let message = $state("");
  function load(g: Game) {
    game = g;
    message = "";
    try {
      profiles = listProfiles(game);
      current = active(game);
    } catch {
      message = "Browser storage is unavailable.";
    }
  }
  onMount(() =>
    load(page.url.searchParams.get("game") === "hades2" ? "hades2" : "hades1"),
  );
  function select(profile: Profile) {
    try {
      localStorage.setItem(game + ":active", profile.id);
      load(game);
    } catch {
      message = "Browser storage is unavailable.";
    }
  }
  function create() {
    try {
      select(addProfile(game, name));
      name = "";
    } catch (e) {
      message = String(e);
    }
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(snapshot(game, current))], {
        type: "application/json",
      }),
    );
    link.download = game + "-" + current.name + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  async function upload(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1000000) throw new Error("File too large.");
      const data = JSON.parse(await file.text());
      if (
        data.version !== 1 ||
        data.game !== game ||
        !data.values ||
        typeof data.name !== "string" ||
        (data.values.plan && !decode(data.values.plan))
      )
        throw new Error("Choose a valid backup for this game.");
      select(
        addProfile(
          game,
          name.trim() || data.name.slice(0, 30) + " (import)",
          data.values,
        ),
      );
      name = "";
    } catch (e) {
      message = String(e);
    }
  }
</script>

<svelte:head>
  <title>Profiles | Hades Companion</title><meta
    name="robots"
    content="noindex"
  />
</svelte:head>
<div class="guide">
  <h1>Player profiles</h1>
  <p>
    Saves stay on this device. Export a copy before switching browsers or
    clearing site storage.
  </p>
  <div class="bar">
    <button aria-pressed={game === "hades1"} onclick={() => load("hades1")}>
      Hades
    </button>
    <button aria-pressed={game === "hades2"} onclick={() => load("hades2")}>
      Hades II
    </button>
  </div>
  <div class="tile">
    <h2>{current.name}</h2>
    <div class="bar">
      {#each profiles as p (p.id)}<button
          aria-pressed={current.id === p.id}
          onclick={() => select(p)}
        >
          {p.name}
        </button>{/each}
    </div>
    <div class="bar">
      <button onclick={download}>Export progress</button><a
        href={resolve(game === "hades1" ? "/hades1" : "/hades2")}
      >
        Continue →
      </a>
    </div>
  </div>
  <form
    class="bar"
    onsubmit={(e) => {
      e.preventDefault();
      create();
    }}
  >
    <input
      placeholder="New profile name"
      aria-label="New profile name"
      bind:value={name}
      maxlength="40"
    />
    <button type="submit">Create profile</button>
  </form>
  <label>
    Import as a new profile <input
      type="file"
      accept=".json"
      onchange={(e) => upload(e.currentTarget.files?.[0])}
    />
  </label>
  <p role="status">{message}</p>
</div>
