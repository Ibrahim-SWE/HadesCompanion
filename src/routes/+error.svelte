<script lang="ts">
  import SeoHead from "#lib/components/SeoHead.svelte";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { PAGE_SEO } from "#lib/seo.ts";

  let isNotFound = $derived(page.status === 404);
  let isHades1 = $derived(page.url.pathname.startsWith("/hades1"));
  let seo = $derived(isNotFound ? PAGE_SEO.notFound : PAGE_SEO.error);
</script>

<SeoHead {...seo} />

<section
  class="flex flex-1 w-full items-center justify-center px-6 py-16 text-center"
>
  {#if isNotFound}
    <div class="flex flex-col items-center gap-5 max-w-2xl">
      <h1
        class="text-4xl sm:text-5xl md:text-7xl font-serif font-normal uppercase tracking-[0.2em] m-0 leading-tight {isHades1
          ? 'text-[#ffdf96] drop-shadow-[0_0_30px_rgba(255,190,112,0.25)]'
          : 'text-[#ccff90] drop-shadow-[0_0_30px_rgba(204,255,144,0.25)]'}"
      >
        Lost in the <span
          class={isHades1 ? "text-[#ffbe70]" : "text-[#46f08f]"}
          >Underworld</span
        >
      </h1>
      <p
        class="text-base sm:text-lg font-sans m-0 leading-relaxed {isHades1
          ? 'text-[#d4bfac]'
          : 'text-[#8da693]'}"
      >
        404 - Page not found
      </p>
      <a
        href={resolve(isHades1 ? "/hades1" : "/")}
        class="mt-2 text-sm font-mono uppercase tracking-[0.25em] transition-colors underline underline-offset-8 {isHades1
          ? 'text-[#ffbe70] hover:text-[#ffe5ab] decoration-[#6b4934] hover:decoration-[#ffbe70]'
          : 'text-[#46f08f] hover:text-[#ccff90] decoration-[#1c3623] hover:decoration-[#46f08f]'}"
      >
        {isHades1 ? "Return to Hades" : "Return home"}
      </a>
    </div>
  {:else}
    <div class="flex flex-col items-center gap-4 max-w-xl">
      <h1
        class="text-3xl sm:text-4xl font-serif uppercase tracking-widest m-0 {isHades1
          ? 'text-[#ffdf96]'
          : 'text-[#ccff90]'}"
      >
        Something went wrong
      </h1>
      <p class="font-sans m-0 {isHades1 ? 'text-[#d4bfac]' : 'text-[#8da693]'}">
        {page.error?.message ?? "An unexpected error occurred."}
      </p>
      <a
        href={resolve(isHades1 ? "/hades1" : "/")}
        class="mt-2 text-sm font-mono uppercase tracking-[0.25em] transition-colors {isHades1
          ? 'text-[#ffbe70] hover:text-[#ffe5ab]'
          : 'text-[#46f08f] hover:text-[#ccff90]'}"
      >
        {isHades1 ? "Return to Hades" : "Return home"}
      </a>
    </div>
  {/if}
</section>
