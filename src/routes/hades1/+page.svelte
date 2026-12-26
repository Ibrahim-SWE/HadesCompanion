<script lang="ts">
  import { resolve } from "$app/paths";
  import { sections, sectionKeys } from "#lib/games.ts";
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
        <h2>{sections[key][0]} ↗</h2>
        <p>{sections[key][1]}</p>
      </a>
    {/each}
  </div>
</div>

<style>
  .hero {
    padding: clamp(1.5rem, 4vw, 3rem) 1.5rem;
    margin-bottom: 1.3rem;
    border-bottom: 1px solid #ae7c46;
    position: relative;
    isolation: isolate;
    background: #170d0a;
    overflow: hidden;
    border-radius: 6px 6px 0 0;
  }
  .hero .link {
    display: inline-flex;
    align-items: center;
    margin-top: 0.65rem;
    text-decoration: none;
    background: #51201a;
    border-color: #a76739;
  }
  .hero::before {
    content: "";
    position: absolute;
    inset: 0 0 0 auto;
    width: clamp(300px, 62%, 650px);
    z-index: -1;
    background:
      linear-gradient(90deg, #170d0a, transparent 56%),
      url(/underworld.webp) left 10% / 200% auto no-repeat;
  }
  @media (max-width: 600px) {
    .hero::before {
      right: -17%;
      background-position:
        0 0,
        left 23%;
      background-image:
        linear-gradient(90deg, #170d0a 12%, transparent 85%),
        url(/underworld.webp);
    }
    .hero p {
      max-width: 10rem;
    }
  }
</style>
