<script lang="ts">
  import { onDestroy } from "svelte";
  import { clickOutside } from "#lib/actions/click-outside.ts";
  import {
    copyToClipboard,
    openShareTarget,
    type ShareTarget,
  } from "#lib/share.ts";

  let {
    open = $bindable(false),
    getShareData,
    buttonClass = "",
    menuClass = "bg-inset",
    itemClass = "text-copy hover:bg-surface-hover hover:text-title",
    onToggle,
    onClose,
  }: {
    open?: boolean;
    getShareData: () => { url: string; summary: string };
    buttonClass?: string;
    menuClass?: string;
    itemClass?: string;
    onToggle?: () => void;
    onClose?: () => void;
  } = $props();

  let linkCopied = $state(false);
  let copyError = $state(false);
  let feedbackTimer: ReturnType<typeof setTimeout> | undefined;

  onDestroy(() => clearTimeout(feedbackTimer));

  function showFeedback(ok: boolean) {
    linkCopied = ok;
    copyError = !ok;
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(
      () => {
        linkCopied = false;
        copyError = false;
      },
      ok ? 2000 : 3000,
    );
  }

  function close() {
    if (onClose) onClose();
    else open = false;
  }

  function toggle() {
    if (onToggle) onToggle();
    else open = !open;
  }

  async function copyLink() {
    const { url } = getShareData();
    const ok = await copyToClipboard(url);
    showFeedback(ok);
    if (ok) close();
  }

  function share(target: ShareTarget) {
    const { url, summary } = getShareData();
    openShareTarget(target, url, summary);
    close();
  }
</script>

<div class="relative" {@attach clickOutside(close)}>
  <button
    type="button"
    aria-expanded={open}
    aria-haspopup="true"
    onclick={toggle}
    class={buttonClass}
  >
    <span class="text-[0.65rem] uppercase tracking-widest text-accent">
      {linkCopied ? "Copied!" : copyError ? "Copy failed" : "Share"}
    </span>
    <span class="text-[0.55rem] opacity-60">{open ? "▲" : "▼"}</span>
  </button>

  {#if open}
    <div
      class="absolute right-0 z-30 mt-1.5 flex w-44 flex-col rounded-md border border-edge-strong p-1.5 shadow-[0_4px_24px_rgba(0,0,0,0.75)] {menuClass}"
    >
      <button
        type="button"
        onclick={copyLink}
        class="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-2 text-left font-sans text-xs transition-colors {itemClass}"
      >
        Copy link
      </button>
      <button
        type="button"
        onclick={() => share("reddit")}
        class="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-2 text-left font-sans text-xs transition-colors {itemClass}"
      >
        Share on Reddit
      </button>
      <button
        type="button"
        onclick={() => share("x")}
        class="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-2 text-left font-sans text-xs transition-colors {itemClass}"
      >
        Share on X
      </button>
    </div>
  {/if}
</div>
