<script lang="ts">
  import type { Snippet } from "svelte";

  let { children, fullWidth = false }: { children: Snippet; fullWidth?: boolean } =
    $props();
</script>

<section
  class="{fullWidth
    ? 'max-w-full'
    : 'max-w-300'} mx-auto w-full items-center flex flex-col bg-shell p-1 border border-shell-edge mt-2"
>
  {@render children()}
</section>
