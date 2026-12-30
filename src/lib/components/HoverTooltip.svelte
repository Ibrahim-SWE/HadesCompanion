<script module lang="ts">
  let tooltipSeq = 0;
  function nextTooltipId(prefix: string) {
    tooltipSeq += 1;
    return `${prefix}-${tooltipSeq}`;
  }
</script>

<script lang="ts">
  import { browser } from "$app/env";
  import { portal } from "#lib/actions/portal.ts";
  import type { Attachment } from "svelte/attachments";
  import type { Snippet } from "svelte";

  let {
    idPrefix = "tooltip",
    width = 260,
    height = 160,
    as = "span",
    class: className = "",
    panelClass = "",
    children,
    content,
  }: {
    idPrefix?: string;
    width?: number;
    height?: number;
    as?: "button" | "span";
    class?: string;
    panelClass?: string;
    children: Snippet;
    content: Snippet;
  } = $props();

  const tooltipId = $derived(nextTooltipId(idPrefix));

  let trigger: HTMLElement | undefined = $state();
  let showPreview = $state(false);
  let previewTop = $state(0);
  let previewLeft = $state(0);

  function updatePreviewPosition() {
    if (!trigger || !browser) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;

    let top = rect.bottom + gap;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - gap);
    }

    let left = rect.left;
    if (left + width > window.innerWidth - 8) {
      left = window.innerWidth - width - 8;
    }
    left = Math.max(8, left);

    previewTop = top;
    previewLeft = left;
  }

  function openPreview() {
    updatePreviewPosition();
    showPreview = true;
  }

  function closePreview() {
    showPreview = false;
  }

  function captureTrigger(): Attachment<HTMLElement> {
    return (element) => {
      trigger = element;
      return () => {
        trigger = undefined;
      };
    };
  }
</script>

{#if as === "button"}
  <button
    type="button"
    {@attach captureTrigger()}
    class={className}
    aria-describedby={showPreview ? tooltipId : undefined}
    onmouseenter={openPreview}
    onmouseleave={closePreview}
    onfocus={openPreview}
    onblur={closePreview}
    onkeydown={(e) => {
      if (e.key === "Escape") closePreview();
    }}
  >
    {@render children()}
  </button>
{:else}
  <span
    {@attach captureTrigger()}
    class="inline {className}"
    aria-describedby={showPreview ? tooltipId : undefined}
    role="presentation"
    onmouseenter={openPreview}
    onmouseleave={closePreview}
    onfocusin={openPreview}
    onfocusout={closePreview}
    onkeydown={(e) => {
      if (e.key === "Escape") closePreview();
    }}
  >
    {@render children()}
  </span>
{/if}

{#if showPreview && browser}
  <div
    {@attach portal}
    id={tooltipId}
    class="pointer-events-none fixed z-9999 {panelClass}"
    style="top: {previewTop}px; left: {previewLeft}px; width: {width}px;"
    role="tooltip"
  >
    {@render content()}
  </div>
{/if}
