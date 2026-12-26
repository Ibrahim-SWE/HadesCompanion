<script lang="ts">
  import { weapons, boons, hammers, gifts, mirror, pact } from "./catalog.ts";
  import { activeMirrorTalents, cost, encode, type Plan } from "./plan.ts";
  import { isHiddenAspect, maskRef } from "./spoilers.ts";
  import BuildGoals from "./BuildGoals.svelte";
  import { resolve } from "$app/paths";
  import { onDestroy } from "svelte";
  import { browser } from "$app/env";

  let {
    plan = $bindable(),
    preview,
    section,
    spoilers = false,
  }: {
    plan: Plan;
    preview: boolean;
    section: string;
    spoilers?: boolean;
  } = $props();
  let status = $state("");
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  let manualCopy = $state<"Summary" | "Build link" | null>(null);
  onDestroy(() => clearTimeout(statusTimer));

  function setStatus(text: string) {
    status = text;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      status = "";
    }, 3500);
  }

  const link = $derived(
    browser
      ? location.origin + "/hades1/" + section + "?build=" + encode(plan)
      : "",
  );

  const selectedWeapon = $derived(weapons.find((w) => w.id === plan.weapon));
  const selectedAspect = $derived(
    selectedWeapon?.aspects.find((a) => a.name === plan.aspect),
  );
  const titanBloodCost = $derived(
    selectedAspect
      ? selectedAspect.costs.slice(0, plan.level).reduce((a, b) => a + b, 0)
      : 0,
  );
  const lockedRows = $derived(3 * (plan.ranks["routine-inspection"] ?? 0));

  const weaponLabel = $derived.by(() => {
    if (!selectedWeapon) return "";
    if (!plan.aspect) return selectedWeapon.name;
    const aspectName =
      !spoilers && isHiddenAspect(selectedWeapon.id, plan.aspect)
        ? "Hidden aspect"
        : `Aspect of ${plan.aspect}`;
    return `${selectedWeapon.name} · ${aspectName} (Rank ${plan.level}, ${titanBloodCost} Titan Blood)`;
  });

  const keepsakeLine = $derived.by(() => {
    const g = gifts.find((x) => x.id === plan.keepsake);
    if (!g) return "";
    return `Keepsake: ${maskRef(g.name, spoilers)}`;
  });

  const companionLine = $derived.by(() => {
    const g = gifts.find((x) => x.id === plan.companion);
    if (!g) return "";
    return `Companion: ${maskRef(g.name, spoilers)}`;
  });

  const chosenHammers = $derived(
    hammers.filter((x) => plan.hammers.includes(x.id)),
  );
  const hammerLines = $derived(
    chosenHammers.map((x) => maskRef(x.name, spoilers)),
  );

  const boonLines = $derived(
    boons
      .filter((x) => plan.boons.includes(x.id))
      .map((x) =>
        x.kind === "Duo"
          ? `${maskRef(x.name, spoilers)} (${x.gods.join(" × ")})`
          : maskRef(x.name, spoilers),
      ),
  );

  const activeMirrorLines = $derived(
    activeMirrorTalents(plan)
      .filter((x) => plan.ranks[x.id])
      .map((x) => `${x.name} ${plan.ranks[x.id]}`),
  );

  const disabledMirrorCount = $derived(
    mirror.filter(
      (x) =>
        x.side === Number(plan.green.includes(x.row)) &&
        plan.ranks[x.id] &&
        x.row > 12 - lockedRows,
    ).length,
  );

  const pactLines = $derived(
    pact
      .filter((x) => plan.ranks[x.id])
      .map(
        (x) => `${x.name} ${plan.ranks[x.id]} (+${cost([x], plan.ranks)} Heat)`,
      ),
  );

  const planners = $derived([
    ["Mirror of Night", "mirror", activeMirrorLines],
    ["Pact of Punishment", "pact", pactLines],
  ] as const);
  const heatTotal = $derived(cost(pact, plan.ranks));
  const darknessTotal = $derived(cost(mirror, plan.ranks));

  const lines = $derived([
    `Hades · ${heatTotal} Heat · ${darknessTotal.toLocaleString("en-US")} Darkness`,
    ...(weaponLabel ? [weaponLabel] : []),
    ...(keepsakeLine ? [keepsakeLine] : []),
    ...(companionLine ? [companionLine] : []),
    ...hammerLines.map((h) => `Hammer: ${h}`),
    ...boonLines.map((b) => `Boon: ${b}`),
    ...activeMirrorLines.map((m) => `Mirror: ${m}`),
    ...(disabledMirrorCount
      ? [
          `${disabledMirrorCount} invested Mirror talent${disabledMirrorCount === 1 ? "" : "s"} disabled by Routine Inspection`,
        ]
      : []),
    ...pactLines.map((p) => `Pact: ${p}`),
  ]);

  const summary = $derived(lines.join("\n") + "\n" + link);

  async function copy(label: "Summary" | "Build link") {
    manualCopy = null;
    const text = label === "Summary" ? summary : link;
    try {
      await navigator.clipboard.writeText(text);
      setStatus(`${label} copied to clipboard.`);
    } catch {
      manualCopy = label;
      setStatus("Select the text below to copy it manually.");
    }
  }

  function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
  ): string[] {
    const words = text.split(/\s+/);
    const wrapped: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        wrapped.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) wrapped.push(current);
    return wrapped;
  }

  async function image() {
    if (lines.length <= 1) {
      setStatus("Add at least one item to your build before saving an image.");
      return;
    }
    try {
      await document.fonts?.ready;
      const scale = 2;
      const width = 960;
      const pad = 56;
      const maxTextWidth = width - pad * 2;
      const measure = document.createElement("canvas").getContext("2d");
      if (!measure) {
        setStatus("Canvas export is unavailable in this browser.");
        return;
      }
      measure.font = "24px sans-serif";
      const wrappedLines = lines
        .slice(1)
        .flatMap((line) => wrapText(measure, line, maxTextWidth));
      const height = 196 + wrappedLines.length * 38;
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setStatus("Canvas export is unavailable in this browser.");
        return;
      }
      ctx.scale(scale, scale);
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, "#1d100d");
      grad.addColorStop(1, "#110c0c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "#b78a53";
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 18, width - 36, height - 36);
      ctx.fillStyle = "#ffc472";
      ctx.font = "bold 36px Georgia, serif";
      ctx.fillText("HADES   /   ESCAPE PLAN", pad, 76);
      ctx.fillStyle = "#f19e78";
      ctx.font = "18px monospace";
      ctx.fillText(lines[0], pad, 112);
      ctx.strokeStyle = "#58352b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad, 130);
      ctx.lineTo(width - pad, 130);
      ctx.stroke();
      ctx.font = "24px sans-serif";
      ctx.fillStyle = "#ffeedc";
      wrappedLines.forEach((text, i) => ctx.fillText(text, pad, 174 + i * 38));
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = "escape-plan.png";
      a.click();
      setStatus("Saved escape-plan.png.");
    } catch {
      setStatus("Could not generate build image.");
    }
  }
</script>

{#if section === "build"}
  <div class="plan-summary">
    <h2>Escape plan</h2>
    <p class="metric">{lines[0]}</p>
  </div>
  <div class="loadout">
    <BuildGoals bind:plan {spoilers} {preview} />
    <div class="gear">
      <article class="tile">
        <h2>Equipment</h2>
        {#each [[weaponLabel, "weapons", "Choose a weapon"], [keepsakeLine, "keepsakes", "Choose a keepsake"], [companionLine, "companions", "Choose a companion"]] as [label, target, empty] (target)}
          {#if label || !preview}
            <p>
              {#if preview}{label}{:else}<a
                  href={resolve("/hades1/[section]", { section: target })}
                >
                  {label || empty}
                </a>{/if}
            </p>
          {/if}
        {/each}
        {#if preview && !weaponLabel && !keepsakeLine && !companionLine}<p>
            No equipment selected.
          </p>{/if}
        {#each chosenHammers as hammer, i (hammer.id)}
          <div class="hammer">
            <span>{hammerLines[i]}</span>
            <button
              type="button"
              aria-label={"Remove " + hammerLines[i]}
              onclick={() =>
                (plan.hammers = plan.hammers.filter((id) => id !== hammer.id))}
            >
              Remove
            </button>
          </div>
        {/each}
        {#if !preview}
          <p>
            <a
              href={resolve(
                plan.weapon
                  ? `/hades1/[section]?weapon=${plan.weapon}`
                  : "/hades1/[section]",
                { section: "hammers" },
              )}
            >
              Browse Hammers
            </a>
          </p>
        {/if}
      </article>
      <article class="tile">
        {#each planners as [title, target, items] (target)}
          <h2>{title}</h2>
          {#each items as line (line)}<p>{line}</p>{/each}
          {#if target === "mirror" && disabledMirrorCount}<p>
              Routine Inspection disables {disabledMirrorCount} invested talents.
            </p>{/if}
          {#if !preview}<p>
              <a href={resolve("/hades1/[section]", { section: target })}>
                {target === "mirror" ? "Edit talents" : "Adjust Heat"}
              </a>
            </p>
          {:else if !items.length}<p>No ranks selected.</p>{/if}
        {/each}
      </article>
    </div>
  </div>
{/if}
<div class="bar">
  <button type="button" onclick={() => copy("Build link")}>
    Copy build link
  </button>
  <button type="button" onclick={() => copy("Summary")}> Copy summary </button>
  <button type="button" onclick={image}>Save image</button>
</div>
<p role="status" aria-live="polite" style="overflow-wrap:anywhere">{status}</p>
{#if manualCopy}
  <textarea
    readonly
    aria-label={manualCopy}
    rows={manualCopy === "Summary" ? 6 : 3}
    value={manualCopy === "Summary" ? summary : link}
    onfocus={(e) => e.currentTarget.select()}
    style="width:100%"></textarea>
{/if}

<style>
  .plan-summary {
    padding: 1rem 1.25rem;
    border-left: 3px solid #e9a762;
    background: linear-gradient(95deg, #462118, #271712);
    margin-bottom: 1rem;
  }
  .loadout,
  .gear {
    display: grid;
    gap: 1rem;
    align-items: start;
    min-width: 0;
  }
  .loadout {
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  }
  .hammer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.65rem 0;
    border-top: 1px solid #58352b;
  }
  .gear p + h2 {
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid #58352b;
  }
  textarea {
    padding: 0.75rem;
    background: #170f0e;
    color: #ffdf96;
    border: 1px solid #d6bc7b;
  }
  @media (max-width: 740px) {
    .loadout {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
