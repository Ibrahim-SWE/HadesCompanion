<script lang="ts">
  import { weapons, boons, hammers, gifts, mirror, pact } from "./catalog.ts";
  import { slugHades1Asset } from "#lib/assets/hades1Assets.ts";
  import ArtImg from "./ArtImg.svelte";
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

  const keepsakeItem = $derived(gifts.find((x) => x.id === plan.keepsake));
  const keepsakeLine = $derived(
    keepsakeItem ? `Keepsake: ${maskRef(keepsakeItem.name, spoilers)}` : "",
  );

  const companionItem = $derived(gifts.find((x) => x.id === plan.companion));
  const companionLine = $derived(
    companionItem ? `Companion: ${maskRef(companionItem.name, spoilers)}` : "",
  );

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

  const activeMirrorEntries = $derived(
    activeMirrorTalents(plan).filter((x) => plan.ranks[x.id]),
  );
  const activeMirrorLines = $derived(
    activeMirrorEntries.map((x) => `${x.name} ${plan.ranks[x.id]}`),
  );

  const disabledMirrorCount = $derived(
    mirror.filter(
      (x) =>
        x.side === Number(plan.green.includes(x.row)) &&
        plan.ranks[x.id] &&
        x.row > 12 - lockedRows,
    ).length,
  );

  const pactEntries = $derived(pact.filter((x) => plan.ranks[x.id]));
  const pactLines = $derived(
    pactEntries.map(
      (x) => `${x.name} ${plan.ranks[x.id]} (+${cost([x], plan.ranks)} Heat)`,
    ),
  );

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
      grad.addColorStop(0, "#240811");
      grad.addColorStop(1, "#070506");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "#e6b84d";
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 18, width - 36, height - 36);
      ctx.fillStyle = "#ffe184";
      ctx.font = "bold 36px Georgia, serif";
      ctx.fillText("HADES   /   ESCAPE PLAN", pad, 76);
      ctx.fillStyle = "#ff5f6d";
      ctx.font = "18px monospace";
      ctx.fillText(lines[0], pad, 112);
      ctx.strokeStyle = "#6e1c2b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad, 130);
      ctx.lineTo(width - pad, 130);
      ctx.stroke();
      ctx.font = "24px sans-serif";
      ctx.fillStyle = "#faf3e6";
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
  <div
    class="mb-3 rounded-md border border-[#591d2a] border-l-[3px] bg-linear-to-r from-[#2e0812] via-[#12090d] to-[#0a0709] p-3 shadow-[0_2px_14px_rgba(0,0,0,0.55)] sm:p-4"
    style="border-left-color: #ffd15c;"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2
          class="m-0 font-serif text-xl font-normal uppercase tracking-widest text-[#ffe184] drop-shadow-[0_0_8px_rgba(255,190,112,0.25)] sm:text-2xl"
        >
          Escape plan
        </h2>
        <p
          class="metric mt-1 mb-0 font-mono text-xs tracking-wide text-[#ff5f6d] sm:text-sm"
        >
          {lines[0]}
        </p>
      </div>

      <div class="flex flex-wrap gap-2">
        <div
          class="flex items-center gap-2 rounded-md border border-[#8f6514] bg-[#090608]/90 px-2.5 py-1.5"
        >
          <ArtImg
            category="icons"
            id="heat"
            alt=""
            sizeClass="h-7 w-7"
            paddingClass="p-0.5"
            bgClass="bg-black/70"
            sizes="28px"
          />
          <div class="leading-tight">
            <span
              class="block font-sans text-[0.58rem] uppercase tracking-widest text-[#c4b3a3]"
            >
              Heat
            </span>
            <strong class="font-mono text-sm text-[#ffd15c]">{heatTotal}</strong>
          </div>
        </div>

        <div
          class="flex items-center gap-2 rounded-md border border-[#591d2a] bg-[#090608]/90 px-2.5 py-1.5"
        >
          <ArtImg
            category="icons"
            id="darkness"
            alt=""
            sizeClass="h-7 w-7"
            paddingClass="p-0.5"
            bgClass="bg-black/70"
            sizes="28px"
          />
          <div class="leading-tight">
            <span
              class="block font-sans text-[0.58rem] uppercase tracking-widest text-[#c4b3a3]"
            >
              Darkness
            </span>
            <strong class="font-mono text-sm text-[#ffe184]"
              >{darknessTotal.toLocaleString("en-US")}</strong
            >
          </div>
        </div>

        <div
          class="flex items-center gap-2 rounded-md border border-[#1e7a46] bg-[#090608]/90 px-2.5 py-1.5"
        >
          <ArtImg
            category="icons"
            id="ambrosia"
            alt=""
            sizeClass="h-7 w-7"
            paddingClass="p-0.5"
            bgClass="bg-black/70"
            sizes="28px"
          />
          <div class="leading-tight">
            <span
              class="block font-sans text-[0.58rem] uppercase tracking-widest text-[#c4b3a3]"
            >
              Boons
            </span>
            <strong class="font-mono text-sm text-[#ffe184]"
              >{plan.boons.length}</strong
            >
          </div>
        </div>

        <div
          class="flex items-center gap-2 rounded-md border border-[#591d2a] bg-[#090608]/90 px-2.5 py-1.5"
        >
          <ArtImg
            category="icons"
            id="hammer"
            alt=""
            sizeClass="h-7 w-7"
            paddingClass="p-0.5"
            bgClass="bg-black/70"
            sizes="28px"
          />
          <div class="leading-tight">
            <span
              class="block font-sans text-[0.58rem] uppercase tracking-widest text-[#c4b3a3]"
            >
              Hammers
            </span>
            <strong class="font-mono text-sm text-[#ffe184]"
              >{plan.hammers.length}</strong
            >
          </div>
        </div>
      </div>
    </div>
  </div>

  <div
    class="mb-3 grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
  >
    <BuildGoals bind:plan {spoilers} {preview} />

    <div class="flex min-w-0 flex-col gap-3">
      <article
        class="flex flex-col gap-2.5 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-br from-[#11090d] to-[#060406] p-3 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-4"
        style="border-left-color: #e63946;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-[#4a1723] pb-2"
        >
          <div class="flex items-center gap-2.5">
            <ArtImg
              category="weapons"
              id={selectedWeapon?.id ?? "stygius"}
              alt=""
              sizeClass="h-9 w-9"
              paddingClass="p-0.5"
              bgClass="bg-black/70"
              sizes="36px"
            />
            <div>
              <h2
                class="m-0 font-serif text-lg uppercase tracking-wide text-[#ffe184]"
              >
                Equipment
              </h2>
              <p
                class="m-0 font-sans text-[0.65rem] uppercase tracking-widest text-[#c4b3a3]"
              >
                Arms, gifts &amp; hammers
              </p>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          {#each [
            { label: weaponLabel, target: "weapons" as const, empty: "Choose a weapon", slotTitle: "Infernal Arm" },
            { label: keepsakeLine, target: "keepsakes" as const, empty: "Choose a keepsake", slotTitle: "Keepsake" },
            { label: companionLine, target: "companions" as const, empty: "Choose a companion", slotTitle: "Companion" },
          ] as slot (slot.target)}
            {#if slot.label || !preview}
              <div
                class="flex items-center gap-2.5 rounded-md border border-[#3d141f] bg-[#0a0709] p-2"
              >
                {#if slot.target === "weapons"}
                  {#if selectedWeapon && (!plan.aspect || spoilers || !isHiddenAspect(selectedWeapon.id, plan.aspect))}
                    <ArtImg
                      category={plan.aspect ? "aspects" : "weapons"}
                      id={plan.aspect
                        ? `${selectedWeapon.id}-${slugHades1Asset(plan.aspect)}`
                        : selectedWeapon.id}
                      alt={selectedWeapon.name}
                      sizeClass="h-11 w-11"
                      paddingClass="p-0.5"
                      bgClass="bg-black/70"
                      sizes="44px"
                    />
                  {:else}
                    <ArtImg
                      category="weapons"
                      id="stygius"
                      alt=""
                      sizeClass="h-11 w-11 opacity-35"
                      paddingClass="p-0.5"
                      bgClass="bg-black/70"
                      sizes="44px"
                    />
                  {/if}
                {:else if slot.target === "keepsakes"}
                  {#if plan.keepsake && (spoilers || !keepsakeItem?.hidden)}
                    <ArtImg
                      category="keepsakes"
                      id={plan.keepsake}
                      alt=""
                      sizeClass="h-11 w-11"
                      paddingClass="p-0.5"
                      bgClass="bg-black/70"
                      sizes="44px"
                    />
                  {:else}
                    <ArtImg
                      category="icons"
                      id="keepsake"
                      alt=""
                      sizeClass="h-11 w-11 opacity-35"
                      paddingClass="p-0.5"
                      bgClass="bg-black/70"
                      sizes="44px"
                    />
                  {/if}
                {:else if plan.companion && (spoilers || !companionItem?.hidden)}
                  <ArtImg
                    category="keepsakes"
                    id={plan.companion}
                    alt=""
                    sizeClass="h-11 w-11"
                    paddingClass="p-0.5"
                    bgClass="bg-black/70"
                    sizes="44px"
                  />
                {:else}
                  <ArtImg
                    category="keepsakes"
                    id="companion-battie"
                    alt=""
                    sizeClass="h-11 w-11 opacity-35"
                    paddingClass="p-0.5"
                    bgClass="bg-black/70"
                    sizes="44px"
                  />
                {/if}
                <div class="min-w-0 flex-1">
                  <span
                    class="block font-sans text-[0.58rem] uppercase tracking-widest text-[#c4b3a3]"
                  >
                    {slot.slotTitle}
                  </span>
                  <p class="m-0 font-sans text-xs leading-snug text-[#faf3e6]">
                    {#if preview}
                      {slot.label}
                    {:else}
                      <a
                        href={resolve("/hades1/[section]", {
                          section: slot.target,
                        })}
                        class="text-[#ffd15c] underline decoration-[#ffd15c]/45 underline-offset-2 transition-colors hover:text-[#ffe184]"
                      >
                        {slot.label || slot.empty}
                      </a>
                    {/if}
                  </p>
                </div>
              </div>
            {/if}
          {/each}
          {#if preview && !weaponLabel && !keepsakeLine && !companionLine}
            <p class="m-0 font-sans text-xs text-[#c4b3a3]">
              No equipment selected.
            </p>
          {/if}
        </div>

        <div class="border-t border-[#4a1723] pt-2.5">
          <div class="mb-2 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <ArtImg
                category="icons"
                id="hammer"
                alt=""
                sizeClass="h-7 w-7"
                paddingClass="p-0.5"
                bgClass="bg-black/70"
                sizes="28px"
              />
              <span
                class="font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#ffd15c]"
              >
                Daedalus Hammers ({chosenHammers.length})
              </span>
            </div>
            {#if !preview}
              <a
                href={resolve(
                  plan.weapon
                    ? `/hades1/[section]?weapon=${plan.weapon}`
                    : "/hades1/[section]",
                  { section: "hammers" },
                )}
                class="font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#ffd15c] underline decoration-[#ffd15c]/45 underline-offset-2 hover:text-[#ffe184]"
              >
                Browse Hammers
              </a>
            {/if}
          </div>

          {#if chosenHammers.length}
            <div class="flex flex-col gap-1.5">
              {#each chosenHammers as hammer, i (hammer.id)}
                <div
                  class="flex items-center justify-between gap-2 rounded-md border border-[#3d141f] bg-[#0a0709] px-2 py-1.5"
                >
                  <div class="flex min-w-0 items-center gap-2">
                    {#if spoilers || hammerLines[i] === hammer.name}
                      <ArtImg
                        category="hammers"
                        id={hammer.id}
                        alt=""
                        sizeClass="h-9 w-9"
                        fit="cover"
                        paddingClass=""
                        bgClass="bg-black"
                        sizes="36px"
                      />
                    {/if}
                    <span class="font-sans text-xs text-[#faf3e6]"
                      >{hammerLines[i]}</span
                    >
                  </div>
                  <button
                    type="button"
                    aria-label={"Remove " + hammerLines[i]}
                    onclick={() =>
                      (plan.hammers = plan.hammers.filter(
                        (id) => id !== hammer.id,
                      ))}
                    class="shrink-0 cursor-pointer rounded-md border border-[#7d2536] bg-[#120b0f] px-2 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-[#dcd0bf] transition-colors hover:border-[#ff9584] hover:bg-[#3f0c17] hover:text-[#ffd1c7]"
                  >
                    Remove
                  </button>
                </div>
              {/each}
            </div>
          {:else}
            <p class="m-0 font-sans text-xs text-[#c4b3a3]">
              No hammer upgrades selected.
            </p>
          {/if}
        </div>
      </article>

      <article
        class="flex flex-col gap-2 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-br from-[#11090d] to-[#060406] p-3 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-4"
        style="border-left-color: #92e7ad;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-[#4a1723] pb-2"
        >
          <div class="flex items-center gap-2.5">
            <ArtImg
              category="icons"
              id="darkness"
              alt=""
              sizeClass="h-8 w-8"
              paddingClass="p-0.5"
              bgClass="bg-black/70"
              sizes="32px"
            />
            <div>
              <h2
                class="m-0 font-serif text-base uppercase tracking-wide text-[#ffe184]"
              >
                Mirror of Night
              </h2>
              <p
                class="m-0 font-mono text-[0.65rem] text-[#c4b3a3]"
              >
                {darknessTotal.toLocaleString("en-US")} Darkness
              </p>
            </div>
          </div>
          {#if !preview}
            <a
              href={resolve("/hades1/[section]", { section: "mirror" })}
              class="rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
            >
              Edit talents
            </a>
          {/if}
        </div>

        {#if disabledMirrorCount}
          <p
            class="m-0 rounded border border-[#7d2c3b] bg-[#220715] px-2.5 py-1.5 font-sans text-xs text-[#ffb3be]"
          >
            Routine Inspection disables {disabledMirrorCount} invested talents.
          </p>
        {/if}

        {#if activeMirrorLines.length}
          <div class="flex flex-wrap gap-1.5">
            {#each activeMirrorLines as line (line)}
              <span
                class="rounded-md border border-[#3d141f] bg-[#0a0709] px-2 py-1 font-sans text-xs text-[#f0e4d0]"
              >
                {line}
              </span>
            {/each}
          </div>
        {:else if preview}
          <p class="m-0 font-sans text-xs text-[#c4b3a3]">No ranks selected.</p>
        {:else}
          <p class="m-0 font-sans text-xs text-[#c4b3a3]">
            No active Mirror talents yet.
          </p>
        {/if}
      </article>

      <article
        class="flex flex-col gap-2 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-br from-[#11090d] to-[#060406] p-3 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-4"
        style="border-left-color: #ff4d5e;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-[#4a1723] pb-2"
        >
          <div class="flex items-center gap-2.5">
            <ArtImg
              category="icons"
              id="heat"
              alt=""
              sizeClass="h-8 w-8"
              paddingClass="p-0.5"
              bgClass="bg-black/70"
              sizes="32px"
            />
            <div>
              <h2
                class="m-0 font-serif text-base uppercase tracking-wide text-[#ffe184]"
              >
                Pact of Punishment
              </h2>
              <p class="m-0 font-mono text-[0.65rem] text-[#ffd15c]">
                {heatTotal} Heat
              </p>
            </div>
          </div>
          {#if !preview}
            <a
              href={resolve("/hades1/[section]", { section: "pact" })}
              class="rounded-md border border-[#7d2536] bg-[#120b0f] px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
            >
              Adjust Heat
            </a>
          {/if}
        </div>

        {#if pactLines.length}
          <div class="flex flex-wrap gap-1.5">
            {#each pactLines as line (line)}
              <span
                class="rounded-md border border-[#8f6514]/80 bg-[#1a100b] px-2 py-1 font-sans text-xs text-[#ffdfb8]"
              >
                {line}
              </span>
            {/each}
          </div>
        {:else if preview}
          <p class="m-0 font-sans text-xs text-[#c4b3a3]">No ranks selected.</p>
        {:else}
          <p class="m-0 font-sans text-xs text-[#c4b3a3]">
            No Pact conditions active.
          </p>
        {/if}
      </article>
    </div>
  </div>
{/if}

<div class={section === "build" ? "flex flex-wrap items-center gap-2" : "bar"}>
  <button
    type="button"
    onclick={() => copy("Build link")}
    class={section === "build"
      ? "cursor-pointer rounded-md border border-[#7d2536] bg-[#120b0f] px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
      : ""}
  >
    Copy build link
  </button>
  <button
    type="button"
    onclick={() => copy("Summary")}
    class={section === "build"
      ? "cursor-pointer rounded-md border border-[#7d2536] bg-[#120b0f] px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
      : ""}
  >
    Copy summary
  </button>
  <button
    type="button"
    onclick={image}
    class={section === "build"
      ? "cursor-pointer rounded-md border border-[#ffd15c]/70 bg-[#4a0e1b] px-3 py-1.5 font-sans text-[0.65rem] font-semibold uppercase tracking-widest text-[#ffe184] transition-colors hover:border-[#ffd15c] hover:bg-[#611122]"
      : ""}
  >
    Save image
  </button>
</div>
{#if status}
  <p
    role="status"
    aria-live="polite"
    class={section === "build"
      ? "mt-2 mb-0 rounded-md border border-[#7d2536] bg-[#0a0709] px-3 py-1.5 font-sans text-xs text-[#f5e6c8]"
      : ""}
    style="overflow-wrap:anywhere"
  >
    {status}
  </p>
{/if}
{#if manualCopy}
  <textarea
    readonly
    aria-label={manualCopy}
    rows={manualCopy === "Summary" ? 6 : 3}
    value={manualCopy === "Summary" ? summary : link}
    onfocus={(e) => e.currentTarget.select()}
    class={section === "build"
      ? "mt-2 w-full rounded-md border border-[#e6b84d] bg-[#0a0709] p-2.5 font-mono text-xs text-[#ffe184] focus:outline-none"
      : ""}
    style="width:100%"
  ></textarea>
{/if}
