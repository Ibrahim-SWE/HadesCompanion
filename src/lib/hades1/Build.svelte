<script lang="ts">
  import { weapons, boons, hammers, gifts, mirror, pact } from "./catalog.ts";
  import { cost, encode, type Plan } from "./plan.ts";
  import { browser } from "$app/env";
  let { plan, section }: { plan: Plan; section: string } = $props();
  let status = $state("");
  const link = $derived(
    browser
      ? location.origin + "/hades1/" + section + "?build=" + encode(plan)
      : "",
  );
  const lines = $derived([
    "Hades · " +
      cost(pact, plan.ranks) +
      " Heat · " +
      cost(mirror, plan.ranks) +
      " Darkness",
    ...weapons
      .filter((w) => w.id === plan.weapon)
      .map(
        (w) =>
          w.name + (plan.aspect ? " · " + plan.aspect + " " + plan.level : ""),
      ),
    ...gifts
      .filter((x) => [plan.keepsake, plan.companion].includes(x.id))
      .map((x) => x.name),
    ...hammers.filter((x) => plan.hammers.includes(x.id)).map((x) => x.name),
    ...boons.filter((x) => plan.boons.includes(x.id)).map((x) => x.name),
    ...mirror
      .filter(
        (x) =>
          x.side === Number(plan.green.includes(x.row)) && plan.ranks[x.id],
      )
      .map((x) => x.name + " " + plan.ranks[x.id]),
    ...pact
      .filter((x) => plan.ranks[x.id])
      .map((x) => x.name + " " + plan.ranks[x.id]),
  ]);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      status = "Copied";
    } catch {
      status = text;
    }
  }
  function image() {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 164 + lines.length * 46;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#1a1010";
    ctx.fillRect(0, 0, 960, canvas.height);
    ctx.fillStyle = "#ffc472";
    ctx.font = "bold 40px Georgia";
    ctx.fillText("HADES   /   ESCAPE PLAN", 50, 80);
    ctx.font = "26px sans-serif";
    ctx.fillStyle = "#ffeedc";
    lines.forEach((text, i) => ctx.fillText(text, 50, 150 + i * 46, 856));
    const a = document.createElement("a");
    a.href = canvas.toDataURL();
    a.download = "escape-plan.png";
    a.click();
  }
</script>

{#if section === "build"}
  <article class="tile">
    <h2>Escape plan</h2>
    {#each lines as line, i (i)}<p>{line}</p>{/each}
    {#if lines.length === 1}<p>
        Choose a weapon, boons and upgrades to get started.
      </p>{/if}
  </article>
{/if}
<div class="bar">
  <button onclick={() => copy(link)}>Copy build link</button>
  <button onclick={() => copy(lines.join("\n") + "\n" + link)}>
    Copy summary
  </button>
  <button onclick={image}>Save image</button>
</div>
<p role="status" style="overflow-wrap:anywhere">{status}</p>
