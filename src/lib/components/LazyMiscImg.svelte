<script lang="ts">
  import LazyEnhancedImg from "./LazyEnhancedImg.svelte";
  import { hasMiscImage, loadMiscImage } from "#lib/assets/miscImages.ts";

  let {
    file,
    alt,
    title,
    class: className = "",
  }: {
    file: string;
    alt?: string;
    title?: string;
    class?: string;
  } = $props();
</script>

{#if alt && !hasMiscImage(file)}
  <span class="text-[0.65rem] leading-tight" title={title ?? alt}>
    {alt === "Obol Points" ? "O·Points" : alt}
  </span>
{:else}
  <LazyEnhancedImg
    load={() => loadMiscImage(file)}
    alt={alt ?? file.replace(/\.webp$/, "").replace(/_/g, " ")}
    {title}
    class={className}
    sizes="24px"
    rootMargin="100px"
  />
{/if}
