<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import SeoHead from "#lib/components/SeoHead.svelte";
  import { spoilerPrefs } from "#lib/spoilers.svelte.ts";
  import {
    active,
    addProfile,
    base,
    deleteProfile,
    listProfiles,
    renameProfile,
    sanitizeFilename,
    snapshot,
    type Game,
    type Profile,
  } from "#lib/profiles.ts";

  let game = $state<Game>("hades1");
  let profiles = $state<Profile[]>([base]);
  let current = $state<Profile>(base);
  let name = $state("");
  let editName = $state("");
  let renaming = $state(false);
  let confirmingDelete = $state(false);
  let fileInput = $state<HTMLInputElement | undefined>();
  let message = $state("");

  function errorMessage(err: unknown): string {
    return err instanceof Error ? err.message : "Something went wrong.";
  }

  function load(g: Game, clearMessage = true) {
    game = g;
    renaming = false;
    confirmingDelete = false;
    if (clearMessage) message = "";
    try {
      profiles = listProfiles(game);
      current = active(game);
    } catch {
      message = "Browser storage is unavailable.";
    }
  }

  const selectedGame = $derived(
    page.url.searchParams.get("game") === "hades2" ? "hades2" : "hades1",
  );

  $effect(() => {
    load(selectedGame);
    const onStorage = (event: StorageEvent) => {
      if (
        !event.key ||
        event.key === game + ":active" ||
        event.key === game + ":profiles"
      ) {
        load(game);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  });

  function switchGame(next: Game) {
    if (next !== game) {
      void goto(resolve(`/profiles?game=${next}`), { reset: false });
    }
  }

  function select(profile: Profile) {
    try {
      localStorage.setItem(game + ":active", profile.id);
      load(game, false);
      message = `Switched to ${profile.name}.`;
    } catch {
      message = "Browser storage is unavailable.";
    }
  }

  function create() {
    try {
      const created = addProfile(game, name);
      localStorage.setItem(game + ":active", created.id);
      name = "";
      load(game, false);
      message = `Created and switched to ${created.name}.`;
    } catch (e) {
      message = errorMessage(e);
    }
  }

  function beginRename() {
    editName = current.name;
    renaming = true;
    confirmingDelete = false;
  }

  function saveRename() {
    try {
      const updated = renameProfile(game, current.id, editName);
      load(game, false);
      message = `Renamed profile to ${updated.name}.`;
    } catch (e) {
      message = errorMessage(e);
    }
  }

  function confirmRemove() {
    const removedName = current.name;
    try {
      deleteProfile(game, current.id);
      load(game, false);
      message = `Deleted ${removedName}. Switched to Default.`;
    } catch (e) {
      message = errorMessage(e);
    }
  }

  function download() {
    try {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(snapshot(game, current), null, 2)], {
          type: "application/json",
        }),
      );
      link.download = `${game}-${sanitizeFilename(current.name)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      message = `Exported ${current.name}.`;
    } catch {
      message = "Could not export profile backup.";
    }
  }

  async function upload(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("File is too large (max 1 MB).");
      const data: unknown = JSON.parse(await file.text());
      if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
      ) {
        throw new Error("Choose a valid backup file for this game.");
      }
      const record = data as Record<string, unknown>;
      if (
        record.version !== 1 ||
        record.game !== game ||
        typeof record.name !== "string" ||
        !record.values ||
        typeof record.values !== "object" ||
        Array.isArray(record.values)
      ) {
        throw new Error("Choose a valid backup file for this game.");
      }
      const values = record.values as Record<string, unknown>;
      const imported = addProfile(
        game,
        name.trim() || record.name.trim().slice(0, 30) + " (import)",
        values,
      );
      localStorage.setItem(game + ":active", imported.id);
      name = "";
      load(game, false);
      message = `Imported and switched to ${imported.name}.`;
    } catch (e) {
      message = errorMessage(e);
    } finally {
      if (fileInput) fileInput.value = "";
    }
  }
</script>

<SeoHead
  title="Profiles & Settings | Hades Companion"
  description="Manage local player profiles, global spoiler settings, and progress backups."
  canonicalPath="/profiles"
  noindex={true}
/>

<div class="guide">
  <small>Local saves &amp; preferences</small>
  <h1>Profiles &amp; settings</h1>
  <p>
    Saves and settings stay on this device. Export a profile copy before
    switching browsers or clearing site storage.
  </p>

  <section class="tile settings-card" aria-labelledby="global-settings-title">
    <small id="global-settings-title">Global settings</small>
    <div class="settings-row">
      <div class="min-w-0 flex-1">
        <h2 id="global-spoilers-heading">Show spoilers</h2>
        <p>
          Reveal hidden weapon aspects, keepsakes, companions, and their linked
          boons or upgrades. Applies globally across all profiles and games.
          Default is off.
        </p>
      </div>
      <label class="spoiler-switch-label" for="global-spoilers">
        <span class="spoiler-switch-state" aria-hidden="true">
          {spoilerPrefs.show ? "On" : "Off"}
        </span>
        <span class="spoiler-switch-wrap">
          <input
            id="global-spoilers"
            type="checkbox"
            role="switch"
            aria-labelledby="global-spoilers-heading"
            aria-checked={spoilerPrefs.show}
            checked={spoilerPrefs.show}
            class="spoiler-switch-input"
            onchange={(e) => spoilerPrefs.set(e.currentTarget.checked)}
          />
          <span class="spoiler-switch-track" aria-hidden="true">
            <span class="spoiler-switch-thumb"></span>
          </span>
        </span>
      </label>
    </div>
  </section>

  <div class="bar">
    <button
      type="button"
      aria-pressed={game === "hades1"}
      onclick={() => switchGame("hades1")}
    >
      Hades
    </button>
    <button
      type="button"
      aria-pressed={game === "hades2"}
      onclick={() => switchGame("hades2")}
    >
      Hades II
    </button>
  </div>
  <div class="tile">
    <small>Active profile</small>
    <h2>{current.name}</h2>
    <div class="bar">
      {#each profiles as p (p.id)}
        <button
          type="button"
          aria-pressed={current.id === p.id}
          onclick={() => select(p)}
        >
          {p.name}
        </button>
      {/each}
    </div>
    <div class="bar">
      <button type="button" onclick={download}>Export progress</button>
      {#if current.id !== base.id}
        <button type="button" onclick={beginRename}>Rename</button>
        {#if confirmingDelete}
          <button type="button" onclick={confirmRemove}>Confirm delete</button>
          <button type="button" onclick={() => (confirmingDelete = false)}>
            Cancel
          </button>
        {:else}
          <button
            type="button"
            onclick={() => {
              confirmingDelete = true;
              renaming = false;
            }}
          >
            Delete
          </button>
        {/if}
      {/if}
      <a href={resolve(game === "hades1" ? "/hades1" : "/hades2")}>
        Continue →
      </a>
    </div>
    {#if renaming}
      <form
        class="bar"
        onsubmit={(e) => {
          e.preventDefault();
          saveRename();
        }}
      >
        <input
          placeholder="Updated profile name"
          aria-label="Updated profile name"
          bind:value={editName}
          maxlength="40"
        />
        <button type="submit">Save name</button>
        <button type="button" onclick={() => (renaming = false)}>Cancel</button>
      </form>
    {/if}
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
  <div class="bar">
    <label for="profile-import">Import backup as a new profile</label>
    <input
      id="profile-import"
      bind:this={fileInput}
      type="file"
      accept=".json,application/json"
      onchange={(e) => upload(e.currentTarget.files?.[0])}
    />
  </div>
  <p role="status" aria-live="polite">{message}</p>
</div>

<style>
  .settings-card {
    margin: 1.1rem 0 1.2rem;
  }
  .settings-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    margin-top: 0.2rem;
  }
  .settings-row h2 {
    margin: 0;
  }
  .settings-row p {
    margin: 0.3rem 0 0;
  }
  .spoiler-switch-label {
    display: inline-flex;
    align-items: center;
    gap: 0.65rem;
    cursor: pointer;
    user-select: none;
    flex-shrink: 0;
  }
  .spoiler-switch-state {
    font: 700 0.72rem var(--font-sans);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--guide-title);
    min-width: 2ch;
    text-align: right;
  }
  .spoiler-switch-wrap {
    position: relative;
    display: inline-flex;
    width: 3rem;
    height: 1.7rem;
  }
  .spoiler-switch-input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
    z-index: 1;
    min-height: 0;
  }
  .spoiler-switch-track {
    position: relative;
    display: flex;
    align-items: center;
    width: 100%;
    height: 100%;
    padding: 0.18rem;
    border-radius: 999px;
    border: 1px solid var(--control-edge);
    background: light-dark(#ded0bb, #1a0d12);
    transition:
      background-color 0.2s,
      border-color 0.2s;
  }
  .spoiler-switch-thumb {
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 999px;
    background: light-dark(#efe6d7, #dfd1be);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
    transition:
      transform 0.2s,
      background-color 0.2s;
  }
  .spoiler-switch-input:checked + .spoiler-switch-track {
    background: var(--control-active);
    border-color: var(--control-active-edge);
  }
  .spoiler-switch-input:checked
    + .spoiler-switch-track
    .spoiler-switch-thumb {
    transform: translateX(1.3rem);
    background: light-dark(#f5ebd9, #ffe184);
  }
  .spoiler-switch-input:focus-visible + .spoiler-switch-track {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
