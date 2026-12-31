<script lang="ts">
  import { slug } from "#lib/reference.ts";
  import { resolve } from "$app/paths";
  import { loadHades1Asset } from "#lib/assets/hades1Assets.ts";
  import LazyEnhancedImg from "#lib/components/LazyEnhancedImg.svelte";
  import { boons, gifts, gods } from "./catalog.ts";
  import { isHiddenBoon } from "./spoilers.ts";

  let { god, spoilers }: { god: string | null; spoilers: boolean } = $props();
</script>

{#if god}
  <div class="mb-2">
    <a
      href={resolve("/hades1/[section]", { section: "gods" })}
      class="inline-flex items-center gap-1 rounded-md border border-edge-strong bg-surface px-2.5 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-label transition-colors hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover"
    >
      ← All gods
    </a>
  </div>
{/if}

<div
  class="grid w-full grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
>
  {#each gods.filter((g) => !god || god === g.name) as g (g.id)}
    {const gift = $derived(
      gifts.find((x) => x.giver === g.name && (spoilers || !x.hidden)),
    )}
    {const count = $derived(
      boons.filter(
        (b) => b.gods.includes(g.name) && (spoilers || !isHiddenBoon(b)),
      ).length,
    )}
    {const isChaos = $derived(g.id === "chaos")}
    {const accent = $derived(isChaos ? "#d63384" : "#e63946")}
    {const hoverAccent = $derived(
      isChaos ? "from-[#ff7ab8]/85" : "from-[#ff4d5e]/85",
    )}
    {const labelColor = $derived(isChaos ? "text-curse-ink" : "text-danger")}
    <article
      class="group relative flex w-full min-w-0 flex-col gap-1.5 overflow-hidden rounded-md border border-edge border-l-[3px] bg-linear-to-b from-control-start to-icon-end p-2 shadow-[0_2px_10px_rgba(0,0,0,0.6)] transition-all hover:border-danger-outline hover:shadow-[0_2px_16px_rgba(230,57,70,0.22)]"
      style="border-left-color: {accent};"
    >
      <a
        href={resolve(`/hades1/[section]?god=${encodeURIComponent(g.name)}`, {
          section: "boons",
        })}
        class="absolute inset-0 z-0"
        aria-label={`View ${g.name} boons`}
      ></a>

      <div
        class="absolute top-0 bottom-0 left-0 z-10 w-0.5 bg-linear-to-b {hoverAccent} to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      ></div>

      <div
        class="pointer-events-none relative z-10 aspect-3/4 w-full shrink-0 overflow-hidden rounded-lg border border-edge-muted bg-black shadow-[0_0_15px_rgba(0,0,0,0.85)]"
      >
        <LazyEnhancedImg
          load={() => loadHades1Asset("gods", g.id)}
          alt="{g.name} portrait"
          class="h-full w-full object-cover object-top"
          placeholderClass="h-full w-full bg-surface"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 220px"
        />
        <div
          class="pointer-events-none absolute inset-0 rounded-lg shadow-[inset_0_0_12px_rgba(0,0,0,0.8)]"
        ></div>
      </div>

      <div
        class="pointer-events-none relative z-10 flex min-w-0 flex-1 flex-col gap-1.5"
      >
        <div>
          <span
            class="mb-0.5 block text-[0.62rem] leading-tight uppercase tracking-widest {labelColor}"
          >
            {isChaos ? "Primordial" : "Olympian"}
          </span>
          <h2
            class="m-0 font-god text-base leading-tight uppercase tracking-wide text-title drop-shadow-sm sm:text-lg"
          >
            <a
              class="relative z-20 pointer-events-auto hover:underline underline-offset-4"
              href={resolve("/[game]/[category]/[slug]", {
                game: "hades1",
                category: "gods",
                slug: slug(g.name),
              })}
            >
              {g.name}
            </a>
          </h2>
          <p
            class="mt-0.5 mb-0 line-clamp-2 font-sans text-xs leading-snug text-copy"
          >
            {g.effect}
          </p>
        </div>

        <div class="h-px w-full bg-wash"></div>

        <div class="pointer-events-auto flex flex-col gap-1">
          {#if gift}
            <a
              href={gift.hidden || gift.companion
                ? resolve("/hades1/[section]", {
                    section: gift.companion ? "companions" : "keepsakes",
                  })
                : resolve("/[game]/[category]/[slug]", {
                    game: "hades1",
                    category: "keepsakes",
                    slug: slug(gift.name),
                  })}
              class="relative z-20 flex min-w-0 items-center justify-between gap-1.5 rounded border border-edge bg-inset px-2 py-1 shadow-[inset_0_1px_0_rgba(255,209,92,0.06)] transition-colors hover:border-edge-hover-soft hover:bg-panel-hover"
            >
              <span
                class="shrink-0 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-danger"
              >
                {gift.companion ? "Companion" : "Keepsake"}
              </span>
              <span
                class="truncate text-right font-sans text-xs font-medium text-title"
              >
                {gift.name}
              </span>
            </a>
          {/if}

          {#if g.curse}
            <a
              href={resolve(
                `/hades1/[section]#curse-${encodeURIComponent(g.curse)}`,
                { section: "curses" },
              )}
              class="relative z-20 flex min-w-0 items-center justify-between gap-1.5 rounded border border-edge bg-inset px-2 py-1 shadow-[inset_0_1px_0_rgba(255,209,92,0.06)] transition-colors hover:border-edge-hover-soft hover:bg-panel-hover"
            >
              <span
                class="shrink-0 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-danger"
              >
                Curse
              </span>
              <span
                class="truncate text-right font-sans text-xs font-medium text-title"
              >
                {g.curse}
              </span>
            </a>
          {/if}

          <a
            href={resolve(
              `/hades1/[section]?god=${encodeURIComponent(g.name)}`,
              { section: "boons" },
            )}
            class="relative z-20 flex min-w-0 items-center justify-between gap-1.5 rounded border border-edge-strong bg-control px-2 py-1 transition-colors hover:border-accent-outline hover:bg-surface-hover"
          >
            <span
              class="shrink-0 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-muted"
            >
              Boons
            </span>
            <span
              class="truncate text-right font-sans text-xs font-semibold text-title"
            >
              {count} boons →
            </span>
          </a>
        </div>
      </div>
    </article>
  {:else}
    <p class="col-span-full py-8 text-center font-sans text-sm text-muted">
      No matching god.
    </p>
  {/each}
</div>
