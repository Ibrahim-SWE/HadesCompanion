<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  let remember = $state(false);
  onMount(() => {
    try {
      remember = localStorage.getItem("remember-game") === "yes";
      const game = localStorage.getItem("last-game");
      if (
        remember &&
        (game === "/hades1" || game === "/hades2") &&
        !page.url.searchParams.has("choose")
      )
        void goto(resolve(game), { replace: true });
    } catch {
      /* Browsing still works without storage. */
    }
  });
  function choose(href: string) {
    try {
      localStorage.setItem("remember-game", remember ? "yes" : "no");
      localStorage.setItem("last-game", href);
    } catch {
      /* Session only */
    }
  }
</script>

<section class="choice">
  <h1>Hades Companion</h1>
  <p>Choose your game</p>
  <div class="gates">
    {#each ["Zagreus", "Melinoë"] as hero, i (hero)}
      {const href = $derived(i === 0 ? "/hades1" : "/hades2")}
      <a href={resolve(href)} onclick={() => choose(href)}>
        <span>{hero}</span><strong>Hades {i === 0 ? "" : "II"}</strong>
      </a>
    {/each}
  </div>
  <label>
    <input type="checkbox" bind:checked={remember} /> Remember my choice
  </label>
</section>

<style>
  .choice {
    width: min(96%, 960px);
    text-align: center;
    color: light-dark(#211912, #eee4c6);
    padding: clamp(1.6rem, 5vh, 4rem) 1rem 3rem;
  }
  h1,
  strong {
    font-family: var(--font-serif);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-size: clamp(1.8rem, 4vw, 3rem);
    line-height: 1.2;
  }
  p,
  span {
    font: 700 0.75rem var(--font-sans);
    text-transform: uppercase;
    letter-spacing: 0.26em;
    margin: 1rem 0 1.75rem;
    color: light-dark(#69470e, #d6bc7b);
  }
  .gates {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin: auto auto 1.5rem;
    max-width: min(100%, 96vh);
  }
  a {
    color: #ffda9a;
    aspect-ratio: 3/4;
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: end;
    padding-bottom: 8%;
    border: 1px solid #b78a53;
    overflow: hidden;
    background: #150905;
    transition: transform 0.25s;
  }
  a:before,
  a:after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
  }
  a:before {
    background: url(/underworld.webp) left center/200% 100% no-repeat;
  }
  a:nth-child(2) {
    color: #bcffd6;
    border-color: #639986;
  }
  a:nth-child(2):before {
    background-position: right;
  }
  a:after {
    background: linear-gradient(transparent 52%, #090707ef);
  }
  a:hover,
  a:focus-visible {
    transform: translateY(-4px);
    border-color: currentColor;
  }
  a span {
    color: inherit;
    margin: 0 0 0.35rem;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 2.5rem;
    padding: 0.25rem 0.5rem;
    font-size: 0.88rem;
    color: light-dark(#3e3328, #c8c6b8);
    cursor: pointer;
  }
  input {
    width: 1rem;
    height: 1rem;
    accent-color: var(--brand-accent);
  }
  input:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  @media (max-width: 580px) {
    .choice {
      padding-inline: 0;
    }
    .gates {
      gap: 0.45rem;
    }
    strong {
      font-size: clamp(1.25rem, 5vw, 2rem);
    }
    a span {
      font-size: 0.62rem;
      letter-spacing: 0.15em;
    }
    a {
      min-height: 268px; aspect-ratio: auto; width: 100%;
    }
    a:before {
      background-size: auto 100%;
      background-position: 12% center;
    }
    a:nth-child(2):before {
      background-position: 88% center;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    a {
      transition: none;
    }
  }
</style>
