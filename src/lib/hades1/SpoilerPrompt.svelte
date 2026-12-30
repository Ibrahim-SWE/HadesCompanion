<script lang="ts">
  import { spoilerPrefs } from "#lib/spoilers.svelte.ts";

  let dialog = $state<HTMLDialogElement | undefined>();

  $effect(() => {
    if (!dialog) return;
    if (spoilerPrefs.needsPrompt) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  });

  function choose(show: boolean) {
    spoilerPrefs.set(show);
    if (dialog?.open) dialog.close(show ? "show" : "hide");
  }

  function handleClose() {
    if (!dialog) return;
    const choice = dialog.returnValue;
    dialog.returnValue = "";
    // Only record when the prompt is still awaiting a decision; Esc/empty defaults to hidden.
    if (!spoilerPrefs.answered) {
      spoilerPrefs.set(choice === "show");
    }
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="h1-spoiler-prompt-title"
  onclose={handleClose}
  class="spoiler-dialog"
>
  <p class="spoiler-eyebrow">Hades · Spoiler preference</p>
  <h2 id="h1-spoiler-prompt-title" class="spoiler-title">
    Show spoilers in Hades?
  </h2>
  <p class="spoiler-body">
    Spoilers are hidden by default. This covers hidden weapon aspects, keepsakes,
    companions, and their linked boons or upgrades.
  </p>
  <p class="spoiler-note">
    Saved locally on this device as a global setting across all profiles. You
    can change it anytime in <strong>Profiles &amp; settings</strong>.
  </p>
  <form method="dialog" class="spoiler-actions">
    <button
      type="button"
      class="spoiler-btn spoiler-btn-primary"
      onclick={() => choose(false)}
    >
      Keep spoilers hidden
    </button>
    <button
      type="button"
      class="spoiler-btn"
      onclick={() => choose(true)}
    >
      Show spoilers
    </button>
  </form>
</dialog>

<style>
  .spoiler-dialog {
    width: min(calc(100% - 2rem), 28rem);
    margin: auto;
    padding: 1.4rem;
    border-radius: 8px;
    border: 1px solid light-dark(#b89499, #7d2536);
    border-top: 3px solid light-dark(#8a172b, #e63946);
    background: linear-gradient(160deg, light-dark(#efe6d7, #170c11), light-dark(#e3d6c2, #0b0608) 85%);
    color: var(--guide-ink);
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.78);
    font-family: var(--font-sans);
  }
  .spoiler-dialog:modal {
    overscroll-behavior: contain;
  }
  .spoiler-dialog::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background: light-dark(#2216147a, #040203bd);
    backdrop-filter: blur(4px);
  }
  .spoiler-eyebrow {
    margin: 0;
    font: 700 0.7rem var(--font-sans);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--guide-mark);
  }
  .spoiler-title {
    margin: 0.35rem 0 0.65rem;
    font-family: var(--font-serif);
    font-size: 1.45rem;
    line-height: 1.25;
    letter-spacing: 0.03em;
    color: var(--guide-title);
  }
  .spoiler-body {
    margin: 0 0 0.65rem;
    font-size: 0.92rem;
    line-height: 1.55;
    color: light-dark(#2d1f1b, #e6d7c4);
  }
  .spoiler-note {
    margin: 0 0 1.2rem;
    font-size: 0.8rem;
    line-height: 1.45;
    color: light-dark(#544038, #c4b3a3);
  }
  .spoiler-note strong {
    color: var(--guide-title);
    font-weight: 600;
  }
  .spoiler-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }
  .spoiler-btn {
    flex: 1 1 10rem;
    min-height: 2.65rem;
    padding: 0.55rem 0.9rem;
    border-radius: 5px;
    border: 1px solid var(--control-edge);
    background: light-dark(#e9decc, #140b0e);
    color: var(--control-ink);
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition:
      background-color 0.2s,
      border-color 0.2s,
      color 0.2s;
  }
  .spoiler-btn:hover {
    background: light-dark(#e1c7cc, #4a0e1b);
    border-color: var(--focus);
    color: var(--control-highlight);
  }
  .spoiler-btn-primary {
    background: var(--control-active);
    border-color: var(--control-active-edge);
    color: light-dark(#f5ebd9, #ffe89e);
  }
  .spoiler-btn-primary:hover {
    background: light-dark(#6f1222, #751527);
    border-color: light-dark(#560d1a, var(--focus));
    color: light-dark(#faf2e4, #fff3c4);
  }
  .spoiler-btn:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
