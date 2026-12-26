<script lang="ts">
  import { onMount } from "svelte";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import SeoHead from "#lib/components/SeoHead.svelte";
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
  import { decode } from "#lib/hades1/plan.ts";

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

  onMount(() =>
    load(page.url.searchParams.get("game") === "hades2" ? "hades2" : "hades1"),
  );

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
      if (
        game === "hades1" &&
        typeof values.plan === "string" &&
        values.plan !== "" &&
        !decode(values.plan, { allowLegacyConflicts: true })
      ) {
        throw new Error("The build plan in this backup is invalid.");
      }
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
  title="Profiles | Hades Companion"
  description="Manage local player profiles and export or import progress backups."
  canonicalPath="/profiles"
  noindex={true}
/>

<div class="guide">
  <h1>Player profiles</h1>
  <p>
    Saves stay on this device. Export a copy before switching browsers or
    clearing site storage.
  </p>
  <div class="bar">
    <button
      type="button"
      aria-pressed={game === "hades1"}
      onclick={() => load("hades1")}
    >
      Hades
    </button>
    <button
      type="button"
      aria-pressed={game === "hades2"}
      onclick={() => load("hades2")}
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
