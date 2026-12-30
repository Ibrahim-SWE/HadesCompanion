<script lang="ts">
  import { resolve } from "$app/paths";
  import { sections, sectionKeys } from "#lib/games.ts";
  import ArtImg from "#lib/hades1/ArtImg.svelte";
  import type { Hades1AssetCategory } from "#lib/assets/hades1Assets.ts";

  const sectionArt: Record<
    string,
    { category: Hades1AssetCategory; id: string; fit?: "cover" | "contain" }
  > = {
    gods: { category: "gods", id: "zeus", fit: "cover" },
    boons: { category: "icons", id: "boon", fit: "contain" },
    weapons: { category: "weapons", id: "stygius", fit: "contain" },
    hammers: { category: "icons", id: "hammer", fit: "contain" },
    keepsakes: { category: "icons", id: "keepsake", fit: "contain" },
    companions: { category: "keepsakes", id: "companion-battie", fit: "contain" },
    curses: { category: "icons", id: "curse", fit: "contain" },
    mirror: { category: "icons", id: "darkness", fit: "contain" },
    pact: { category: "icons", id: "heat", fit: "contain" },
  };
</script>

<div class="guide">
  <header class="hero">
    <small>The House of Hades</small>
    <h1>Hades</h1>
    <p>Plan your escape with Zagreus.</p>
    <a class="link" href={resolve("/hades1/[section]", { section: "build" })}>
      Open build →
    </a>
  </header>
  <div class="tiles">
    {#each sectionKeys.filter((key) => key !== "build") as key (key)}
      <a class="tile" href={resolve("/hades1/[section]", { section: key })}>
        <div class="flex items-start gap-3">
          {#if sectionArt[key]}
            <ArtImg
              category={sectionArt[key].category}
              id={sectionArt[key].id}
              alt=""
              sizeClass="h-14 w-14"
              fit={sectionArt[key].fit ?? "contain"}
              positionClass={key === "gods" ? "object-top" : "object-center"}
              bgClass="bg-overlay"
              sizes="56px"
            />
          {/if}
          <div class="min-w-0 flex-1">
            <h2>{sections[key][0]} ↗</h2>
            <p>{sections[key][1]}</p>
          </div>
        </div>
      </a>
    {/each}
  </div>
</div>

<style>
  .hero {
    padding: clamp(1.5rem, 4vw, 3rem) 1.5rem;
    margin-bottom: 1.3rem;
    border-bottom: 2px solid light-dark(#8a172b, #e63946);
    position: relative;
    isolation: isolate;
    background: light-dark(#220b10, #0a0608);
    color: light-dark(#f3e8d6, #f5ede0);
    overflow: hidden;
    border-radius: 6px 6px 0 0;
  }
  .hero h1 {
    color: light-dark(#f5ebd9, #ffe184);
  }
  .hero p {
    color: light-dark(#f5ebd9, #dfd1be);
  }
  .hero small {
    color: light-dark(#f5a6b0, #ff5f6d);
  }
  .hero .link {
    display: inline-flex;
    align-items: center;
    margin-top: 0.65rem;
    text-decoration: none;
    background: light-dark(#7f1527, #5c101e);
    border-color: light-dark(#f08e9a, #ff4d5e);
    color: light-dark(#f5ebd9, #ffe89e);
  }
  .hero::before {
    content: "";
    position: absolute;
    inset: 0 0 0 auto;
    width: clamp(300px, 62%, 650px);
    z-index: -1;
    background:
      linear-gradient(90deg, #0a0608, transparent 56%),
      url(/underworld.webp) left 10% / 200% auto no-repeat;
  }
  @media (max-width: 600px) {
    .hero::before {
      right: -17%;
      background-position:
        0 0,
        left 23%;
      background-image:
        linear-gradient(90deg, #0a0608 12%, transparent 85%),
        url(/underworld.webp);
    }
    .hero p {
      max-width: 10rem;
    }
  }
</style>
