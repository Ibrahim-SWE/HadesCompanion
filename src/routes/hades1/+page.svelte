<script lang="ts">
  import { resolve } from "$app/paths";
  import { sections, sectionKeys } from "#lib/games.ts";
</script>

<div class="guide">
  <header class="hero">
    <small>The House of Hades</small>
    <h1>Hades</h1>
    <p>Plan your escape with Zagreus.</p>
  </header>
  <div class="tiles">
    {#each sectionKeys as key (key)}
      <a class="tile" href={resolve("/hades1/[section]", { section: key })}>
        <h2>{sections[key][0]} ↗</h2>
        <p>{sections[key][1]}</p>
      </a>
    {/each}
  </div>
</div>

<style>
  .hero {
    padding: clamp(1.5rem, 6vw, 5rem) 1.5rem;
    margin-bottom: 1.3rem;
    border-bottom: 1px solid #ae7c46;
    background:
      linear-gradient(90deg, #100806 30%, transparent 85%),
      url(/underworld.webp) 0 31%/200% auto;
  }
  @media (min-width: 640px) {
    .hero {
      background-size: 100%, 110%;
      background-position:
        0 0,
        -103% 30%;
      background-repeat: no-repeat;
    }
  }
</style>
