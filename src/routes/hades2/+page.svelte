<script lang="ts">
  import { resolve } from "$app/paths";
  import type { Picture } from "@sveltejs/enhanced-img";
  import LazyEnhancedImg from "#lib/components/LazyEnhancedImg.svelte";
  import { loadGodImage } from "#lib/assets/godImages.ts";
  import { loadMiscImage } from "#lib/assets/miscImages.ts";
  import { loadWeaponImage } from "#lib/assets/weaponImages.ts";
  import { loadCardImage } from "#lib/assets/cardImages.ts";
  import { loadKeepsakeImage } from "#lib/assets/keepsakeImages.ts";
  import { loadPetImage } from "#lib/assets/petImages.ts";
  import { loadToolImage } from "#lib/assets/toolImages.ts";

  type Feature = {
    title: string;
    route:
      | "/hades2/gods"
      | "/hades2/boons"
      | "/hades2/weapons"
      | "/hades2/cards"
      | "/hades2/keepsakes"
      | "/hades2/curses"
      | "/hades2/animals"
      | "/hades2/tools"
      | "/hades2/cauldron";
    desc: string;
    load: () => Promise<Picture | null>;
    fit?: "cover" | "contain";
    positionClass?: string;
  };

  const features: Feature[] = [
    {
      title: "Gods & Characters",
      route: "/hades2/gods",
      desc: "Browse every god and character offering boons.",
      load: () => loadGodImage("Zeus"),
      fit: "cover",
      positionClass: "object-top",
    },
    {
      title: "Boons",
      route: "/hades2/boons",
      desc: "Filter boons by type, rarity, and slot.",
      load: () => loadMiscImage("random_boon.webp"),
    },
    {
      title: "Weapons",
      route: "/hades2/weapons",
      desc: "Compare arms, aspects, and upgrade costs.",
      load: () => loadWeaponImage("witch_s_staff/witch_s_staff.webp"),
    },
    {
      title: "Arcana Cards",
      route: "/hades2/cards",
      desc: "Plan Arcana builds and check Grasp and Awakening.",
      load: () => loadCardImage("death.webp"),
    },
    {
      title: "Keepsakes",
      route: "/hades2/keepsakes",
      desc: "Find the right keepsake for each region.",
      load: () => loadKeepsakeImage("silver_wheel.webp"),
    },
    {
      title: "Curses",
      route: "/hades2/curses",
      desc: "See what every curse and status effect does.",
      load: () => loadKeepsakeImage("evil_eye.webp"),
    },
    {
      title: "Animal Familiars",
      route: "/hades2/animals",
      desc: "Compare familiars, bonds, and bonuses.",
      load: () => loadPetImage("frinos.webp"),
    },
    {
      title: "Gathering Tools",
      route: "/hades2/tools",
      desc: "Check tool unlocks and upgrade requirements.",
      load: () => loadToolImage("crescent_pick.webp"),
    },
    {
      title: "The Cauldron",
      route: "/hades2/cauldron",
      desc: "Browse alchemy recipes and incantations.",
      load: () => loadMiscImage("ectoplasmic_draught.webp"),
    },
  ];
</script>

<div class="h2-home mx-auto">
  <header class="hero">
    <small>The Crossroads</small>
    <h1>Hades II</h1>
    <p>Plan your run with Melinoë.</p>
    <a class="link" href={resolve("/hades2/boons")}>Browse boons →</a>
  </header>

  <section aria-labelledby="sections-heading">
    <h2 id="sections-heading" class="sr-only">Site Sections</h2>
    <div class="tiles">
      {#each features as f (f.title)}
        <a class="tile" href={resolve(f.route)}>
          <div class="flex items-start gap-3">
            <div class="tile-art relative shrink-0 overflow-hidden rounded-lg">
              <LazyEnhancedImg
                load={f.load}
                alt=""
                eager={true}
                sizes="56px"
                class="h-full w-full {f.fit === 'cover'
                  ? 'object-cover'
                  : 'object-contain p-1'} {f.positionClass ?? 'object-center'}"
                placeholderClass="h-full w-full animate-pulse bg-[#0e2216]"
              />
              <div
                class="pointer-events-none absolute inset-0 rounded-lg shadow-[inset_0_0_10px_rgba(0,0,0,0.65)]"
                aria-hidden="true"
              ></div>
            </div>
            <div class="min-w-0 flex-1">
              <h3 class="tile-title">{f.title} ↗</h3>
              <p class="tile-desc">{f.desc}</p>
            </div>
          </div>
        </a>
      {/each}
    </div>
  </section>
</div>

<style>
  .h2-home {
    width: min(1140px, 100%);
    padding: clamp(1.15rem, 4vw, 3rem) 1rem 4rem;
    color: var(--page-ink);
  }
  .hero {
    padding: clamp(1.5rem, 4vw, 3rem) 1.5rem;
    margin-bottom: 1.3rem;
    border-bottom: 2px solid light-dark(#147040, #46f08f);
    position: relative;
    isolation: isolate;
    background: light-dark(#0a1f13, #06110a);
    color: light-dark(#eef6ef, #e5f4e7);
    overflow: hidden;
    border-radius: 6px 6px 0 0;
  }
  .hero small {
    font: 700 0.73rem var(--font-sans);
    text-transform: uppercase;
    letter-spacing: 0.09em;
    color: light-dark(#7ee8aa, #46f08f);
  }
  .hero h1 {
    font-family: var(--font-serif);
    letter-spacing: 0.035em;
    color: light-dark(#eef6ef, #ccff90);
    line-height: 1.25;
    font-size: clamp(1.8rem, 4.5vw, 3.2rem);
    margin: 0.3rem 0 0.8rem;
  }
  .hero p {
    color: light-dark(#eef6ef, #cfe3d3);
    font-size: 0.95rem;
    line-height: 1.55;
    margin: 0.4rem 0;
  }
  .hero .link {
    display: inline-flex;
    align-items: center;
    margin-top: 0.65rem;
    padding: 0.55rem 0.8rem;
    min-height: 2.6rem;
    font-size: 0.9rem;
    text-decoration: none;
    background: light-dark(#145430, #133c24);
    border: 1px solid light-dark(#7ee8aa, #46f08f);
    border-radius: 5px;
    color: light-dark(#eef6ef, #e8ffd0);
    transition:
      background-color 0.2s,
      border-color 0.2s,
      color 0.2s;
  }
  .hero .link:hover {
    background: light-dark(#1b6b3e, #1c5433);
    border-color: light-dark(#c6f7d6, #ccff90);
    color: light-dark(#f4faf5, #ffffff);
  }
  .hero .link:focus-visible,
  .tile:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .hero::before {
    content: "";
    position: absolute;
    inset: 0 0 0 auto;
    width: clamp(300px, 62%, 650px);
    z-index: -1;
    background:
      linear-gradient(90deg, light-dark(#0a1f13, #06110a), transparent 56%),
      url(/underworld.webp) right 10% / 200% auto no-repeat;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 305px), 1fr));
    gap: 1rem;
  }
  .tile {
    display: block;
    background: linear-gradient(125deg, #0d1d13, #07100b 85%);
    border: 1px solid light-dark(#a2bba6, #1d442b);
    border-radius: 6px;
    padding: 1.15rem;
    min-width: 0;
    overflow-wrap: anywhere;
    text-decoration: none;
    transition:
      border-color 0.2s,
      box-shadow 0.2s;
  }
  .tile:hover {
    border-color: var(--brand-accent);
    box-shadow: 0 0 1.25rem rgba(70, 240, 143, 0.18);
  }
  .tile-art {
    width: 3.5rem;
    height: 3.5rem;
    background: light-dark(#223526, #0009);
    border: 1px solid light-dark(#78997e, #235c38d9);
    box-shadow: 0 0 15px rgba(0, 0, 0, 0.75);
  }
  .tile-title {
    font-family: var(--font-serif);
    letter-spacing: 0.035em;
    color: light-dark(#0a4f29, #ccff90);
    line-height: 1.25;
    font-size: 1.3rem;
    margin: 0.25rem 0;
  }
  .tile-desc {
    color: light-dark(#283f2d, #b7ceb9);
    font-size: 0.95rem;
    line-height: 1.55;
    margin: 0.4rem 0;
  }
  @media (max-width: 600px) {
    .hero::before {
      right: -17%;
      background-position:
        0 0,
        right 23%;
      background-image:
        linear-gradient(90deg, light-dark(#0a1f13, #06110a) 12%, transparent 85%),
        url(/underworld.webp);
    }
    .hero p {
      max-width: 10rem;
    }
  }
</style>
