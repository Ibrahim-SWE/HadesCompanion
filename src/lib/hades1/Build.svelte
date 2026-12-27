<script lang="ts">
  import {
    weapons,
    boons,
    gods,
    hammers,
    gifts,
    mirror,
    pact,
  } from "./catalog.ts";
  import { slugHades1Asset } from "#lib/assets/hades1Assets.ts";
  import { mirrorIconId, pactIconId } from "./icons.ts";
  import ArtImg from "./ArtImg.svelte";
  import { activeMirrorTalents, cost, encode, type Plan } from "./plan.ts";
  import { isHiddenAspect, isHiddenBoon, maskRef } from "./spoilers.ts";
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

  const chosenBoons = $derived(boons.filter((x) => plan.boons.includes(x.id)));
  const boonLines = $derived(
    chosenBoons.map((x) =>
      x.kind === "Duo"
        ? `${maskRef(x.name, spoilers)} (${x.gods.join(" × ")})`
        : maskRef(x.name, spoilers),
    ),
  );

  // Live curse coverage derived from visible planned boons
  const CURSE_COLORS: Record<string, string> = {
    Weak: "light-dark(#9a1358, #ff85c0)",
    Doom: "light-dark(#941220, #ff6b78)",
    Marked: "light-dark(#0e6334, #5cf09d)",
    Exposed: "light-dark(#7d5400, #ffe184)",
    Chill: "light-dark(#085985, #7dd3fc)",
    Hangover: "light-dark(#581c87, #d09bff)",
    Ruptured: "light-dark(#0d5c56, #5eead4)",
    Jolted: "light-dark(#735000, #fde047)",
  };
  const coveredCurses = $derived.by(() => {
    const visiblePlanned = chosenBoons.filter(
      (b) => spoilers || !isHiddenBoon(b),
    );
    return gods
      .filter((g) => g.curse)
      .filter((g) => {
        const needle = g.curse.toLowerCase();
        return visiblePlanned.some(
          (b) =>
            b.gods.includes(g.name) &&
            `${b.name} ${b.effect} ${b.stat}`.toLowerCase().includes(needle),
        );
      })
      .map((g) => ({
        curse: g.curse,
        color: CURSE_COLORS[g.curse] ?? "#ffe184",
      }));
  });

  const activeMirrorEntries = $derived(
    activeMirrorTalents(plan).filter((x) => plan.ranks[x.id]),
  );
  const activeMirrorLines = $derived(
    activeMirrorEntries.map((x) => `${x.name} ${plan.ranks[x.id]}`),
  );

  const hasPrivilegedStatus = $derived(
    activeMirrorEntries.some((x) => x.id === "privileged-status"),
  );

  const disabledMirrorEntries = $derived(
    mirror.filter(
      (x) =>
        x.side === Number(plan.green.includes(x.row)) &&
        plan.ranks[x.id] &&
        x.row > 12 - lockedRows,
    ),
  );
  const disabledMirrorCount = $derived(disabledMirrorEntries.length);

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

  const showInsights = $derived(
    coveredCurses.length > 0 || hasPrivilegedStatus || disabledMirrorCount > 0,
  );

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
  <!-- Compact Command Bar: Title + KPIs + Share/Export actions -->
  <div
    class="mb-2.5 flex flex-col gap-2 rounded-md border border-[#591d2a] border-l-[3px] bg-linear-to-r from-[#2e0812] via-[#12090d] to-[#0a0709] p-2.5 shadow-[0_2px_14px_rgba(0,0,0,0.55)] sm:p-3"
    style="border-left-color: #ffd15c;"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0">
        <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2
            class="m-0 font-serif text-lg font-normal uppercase tracking-widest text-[#ffe184] drop-shadow-[0_0_8px_rgba(255,190,112,0.25)] sm:text-xl"
          >
            Escape plan
          </h2>
          <p class="metric m-0 font-mono text-xs tracking-wide text-[#ff5f6d]">
            {lines[0]}
          </p>
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <div
          class="flex items-center gap-1.5 rounded border border-[#8f6514] bg-[#090608]/90 px-2 py-1"
        >
          <ArtImg
            category="icons"
            id="heat"
            alt=""
            sizeClass="h-5 w-5"
            paddingClass=""
            bgClass="bg-transparent"
            borderClass=""
            sizes="20px"
          />
          <span
            class="font-sans text-[0.58rem] uppercase tracking-wider text-[#c4b3a3]"
            >Heat</span
          >
          <strong class="font-mono text-xs text-[#ffd15c]">{heatTotal}</strong>
        </div>

        <div
          class="flex items-center gap-1.5 rounded border border-[#591d2a] bg-[#090608]/90 px-2 py-1"
        >
          <ArtImg
            category="icons"
            id="darkness"
            alt=""
            sizeClass="h-5 w-5"
            paddingClass=""
            bgClass="bg-transparent"
            borderClass=""
            sizes="20px"
          />
          <span
            class="font-sans text-[0.58rem] uppercase tracking-wider text-[#c4b3a3]"
            >Darkness</span
          >
          <strong class="font-mono text-xs text-[#ffe184]"
            >{darknessTotal.toLocaleString("en-US")}</strong
          >
        </div>

        <div
          class="flex items-center gap-1.5 rounded border border-[#1e7a46] bg-[#090608]/90 px-2 py-1"
        >
          <ArtImg
            category="icons"
            id="boon"
            alt=""
            sizeClass="h-5 w-5"
            paddingClass=""
            bgClass="bg-transparent"
            borderClass=""
            sizes="20px"
          />
          <span
            class="font-sans text-[0.58rem] uppercase tracking-wider text-[#c4b3a3]"
            >Boons</span
          >
          <strong class="font-mono text-xs text-[#ffe184]"
            >{plan.boons.length}</strong
          >
        </div>

        <div
          class="flex items-center gap-1.5 rounded border border-[#591d2a] bg-[#090608]/90 px-2 py-1"
        >
          <ArtImg
            category="icons"
            id="hammer"
            alt=""
            sizeClass="h-5 w-5"
            paddingClass=""
            bgClass="bg-transparent"
            borderClass=""
            sizes="20px"
          />
          <span
            class="font-sans text-[0.58rem] uppercase tracking-wider text-[#c4b3a3]"
            >Hammers</span
          >
          <strong class="font-mono text-xs text-[#ffe184]"
            >{plan.hammers.length}</strong
          >
        </div>
      </div>
    </div>

    <!-- Action row right in the command bar -->
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2"
    >
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onclick={() => copy("Build link")}
          class="cursor-pointer rounded border border-[#7d2536] bg-[#120b0f] px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
        >
          Copy build link
        </button>
        <button
          type="button"
          onclick={() => copy("Summary")}
          class="cursor-pointer rounded border border-[#7d2536] bg-[#120b0f] px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
        >
          Copy summary
        </button>
        <button
          type="button"
          onclick={image}
          class="cursor-pointer rounded border border-[#ffd15c]/70 bg-[#4a0e1b] px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-[#ffe184] transition-colors hover:border-[#ffd15c] hover:bg-[#611122]"
        >
          Save image
        </button>
      </div>

      {#if status}
        <p
          role="status"
          aria-live="polite"
          class="m-0 font-sans text-xs text-[#ffe184]"
          style="overflow-wrap:anywhere"
        >
          {status}
        </p>
      {/if}
    </div>

    {#if manualCopy}
      <textarea
        readonly
        aria-label={manualCopy}
        rows={manualCopy === "Summary" ? 6 : 3}
        value={manualCopy === "Summary" ? summary : link}
        onfocus={(e) => e.currentTarget.select()}
        class="w-full rounded border border-[#e6b84d] bg-[#0a0709] p-2 font-mono text-xs text-[#ffe184] focus:outline-none"
        style="width:100%"
      ></textarea>
    {/if}

    <!-- Smart run insights strip (only shown when relevant) -->
    {#if showInsights}
      <div
        class="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2 font-sans"
      >
        {#if coveredCurses.length}
          <span
            class="text-[0.58rem] font-semibold uppercase tracking-widest text-[#b5a395]"
          >
            Curses
          </span>
          {#each coveredCurses as { curse, color } (curse)}
            <a
              href={resolve(
                `/hades1/[section]#curse-${encodeURIComponent(curse)}`,
                { section: "curses" },
              )}
              class="inline-flex items-center gap-1 rounded-sm border border-white/15 bg-black/60 px-1.5 py-0.5 text-[0.65rem] font-medium transition-colors hover:border-[#ffd15c]/60"
              style="color: {color};"
            >
              <span
                class="h-1.5 w-1.5 rounded-full"
                style="background: {color};"
                aria-hidden="true"
              ></span>
              {curse}
            </a>
          {/each}
        {/if}

        {#if coveredCurses.length >= 2}
          <span
            class="rounded-sm border border-[#3e7a48] bg-[#102415] px-1.5 py-0.5 text-[0.62rem] font-semibold text-[#a8ebb3]"
          >
            ✓ Privileged Status ready
          </span>
        {:else if hasPrivilegedStatus}
          <span
            class="rounded-sm border border-[#8f6514] bg-[#211703] px-1.5 py-0.5 text-[0.62rem] font-semibold text-[#ffe184]"
          >
            {coveredCurses.length}/2 curses for Privileged Status
          </span>
        {/if}

        {#if disabledMirrorCount}
          <a
            href={resolve("/hades1/[section]", { section: "pact" })}
            class="rounded-sm border border-[#a8324a] bg-[#2a0913] px-1.5 py-0.5 text-[0.62rem] font-semibold text-[#ffb3be] hover:border-[#ff5f6d]"
          >
            {disabledMirrorCount} Mirror talent{disabledMirrorCount === 1
              ? ""
              : "s"} disabled by Routine Inspection
          </a>
        {/if}
      </div>
    {/if}
  </div>

  <!-- Tight 2-column workspace -->
  <div
    class="mb-2 grid grid-cols-1 items-start gap-2.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
  >
    <BuildGoals bind:plan {spoilers} {preview} />

    <div class="flex min-w-0 flex-col gap-2.5">
      <!-- Equipment: Weapon full width, Keepsake + Companion side-by-side, compact Hammers -->
      <article
        class="flex flex-col gap-2 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-br from-[#11090d] to-[#060406] p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-3"
        style="border-left-color: #e63946;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-[#4a1723] pb-1.5"
        >
          <div class="flex items-center gap-2">
            <ArtImg
              category="weapons"
              id={selectedWeapon?.id ?? "stygius"}
              alt=""
              sizeClass="h-7 w-7"
              paddingClass="p-0.5"
              bgClass="bg-black/70"
              sizes="28px"
            />
            <h2
              class="m-0 font-serif text-base uppercase tracking-wide text-[#ffe184]"
            >
              Equipment
            </h2>
          </div>
          <span
            class="font-sans text-[0.58rem] uppercase tracking-widest text-[#b5a395]"
          >
            Arms, gifts &amp; hammers
          </span>
        </div>

        <!-- Infernal Arm row -->
        {#if weaponLabel || !preview}
          <a
            href={preview
              ? undefined
              : resolve("/hades1/[section]", { section: "weapons" })}
            class="flex items-center gap-2 rounded border border-[#3d141f] bg-[#0a0709] p-1.5 transition-colors {preview
              ? ''
              : 'hover:border-[#ffd15c]/60 hover:bg-[#1a0b10]'}"
          >
            {#if selectedWeapon && (!plan.aspect || spoilers || !isHiddenAspect(selectedWeapon.id, plan.aspect))}
              <ArtImg
                category={plan.aspect ? "aspects" : "weapons"}
                id={plan.aspect
                  ? `${selectedWeapon.id}-${slugHades1Asset(plan.aspect)}`
                  : selectedWeapon.id}
                alt={selectedWeapon.name}
                sizeClass="h-9 w-9"
                paddingClass="p-0.5"
                bgClass="bg-black/70"
                sizes="36px"
              />
            {:else}
              <ArtImg
                category="weapons"
                id="stygius"
                alt=""
                sizeClass="h-9 w-9 opacity-35"
                paddingClass="p-0.5"
                bgClass="bg-black/70"
                sizes="36px"
              />
            {/if}
            <div class="min-w-0 flex-1 leading-tight">
              <span
                class="block font-sans text-[0.54rem] uppercase tracking-widest text-[#b5a395]"
              >
                Infernal Arm
              </span>
              <span
                class="block truncate font-sans text-xs font-medium {weaponLabel
                  ? 'text-[#ffe184]'
                  : 'text-[#ffd15c]'}"
              >
                {weaponLabel || "Choose a weapon"}
              </span>
            </div>
          </a>
        {/if}

        <!-- Keepsake + Companion 2-col compact tiles -->
        {#if keepsakeLine || companionLine || !preview}
          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {#if keepsakeLine || !preview}
              <a
                href={preview
                  ? undefined
                  : resolve("/hades1/[section]", { section: "keepsakes" })}
                class="flex min-w-0 items-center gap-2 rounded border border-[#3d141f] bg-[#0a0709] p-1.5 transition-colors {preview
                  ? ''
                  : 'hover:border-[#ffd15c]/60 hover:bg-[#1a0b10]'}"
              >
                {#if plan.keepsake && (spoilers || !keepsakeItem?.hidden)}
                  <ArtImg
                    category="keepsakes"
                    id={plan.keepsake}
                    alt=""
                    sizeClass="h-8 w-8"
                    paddingClass="p-0.5"
                    bgClass="bg-black/70"
                    sizes="32px"
                  />
                {:else}
                  <ArtImg
                    category="icons"
                    id="keepsake"
                    alt=""
                    sizeClass="h-8 w-8 opacity-35"
                    paddingClass="p-0.5"
                    bgClass="bg-black/70"
                    sizes="32px"
                  />
                {/if}
                <div class="min-w-0 flex-1 leading-tight">
                  <span
                    class="block font-sans text-[0.54rem] uppercase tracking-widest text-[#b5a395]"
                  >
                    Keepsake
                  </span>
                  <span
                    class="block truncate font-sans text-xs font-medium {keepsakeLine
                      ? 'text-[#ffe184]'
                      : 'text-[#c4b3a3]'}"
                  >
                    {keepsakeItem
                      ? maskRef(keepsakeItem.name, spoilers)
                      : "Choose"}
                  </span>
                </div>
              </a>
            {/if}

            {#if companionLine || !preview}
              <a
                href={preview
                  ? undefined
                  : resolve("/hades1/[section]", { section: "companions" })}
                class="flex min-w-0 items-center gap-2 rounded border border-[#3d141f] bg-[#0a0709] p-1.5 transition-colors {preview
                  ? ''
                  : 'hover:border-[#ffd15c]/60 hover:bg-[#1a0b10]'}"
              >
                {#if plan.companion && (spoilers || !companionItem?.hidden)}
                  <ArtImg
                    category="keepsakes"
                    id={plan.companion}
                    alt=""
                    sizeClass="h-8 w-8"
                    paddingClass="p-0.5"
                    bgClass="bg-black/70"
                    sizes="32px"
                  />
                {:else}
                  <ArtImg
                    category="keepsakes"
                    id="companion-battie"
                    alt=""
                    sizeClass="h-8 w-8 opacity-35"
                    paddingClass="p-0.5"
                    bgClass="bg-black/70"
                    sizes="32px"
                  />
                {/if}
                <div class="min-w-0 flex-1 leading-tight">
                  <span
                    class="block font-sans text-[0.54rem] uppercase tracking-widest text-[#b5a395]"
                  >
                    Companion
                  </span>
                  <span
                    class="block truncate font-sans text-xs font-medium {companionLine
                      ? 'text-[#ffe184]'
                      : 'text-[#c4b3a3]'}"
                  >
                    {companionItem
                      ? maskRef(companionItem.name, spoilers)
                      : "Choose"}
                  </span>
                </div>
              </a>
            {/if}
          </div>
        {/if}

        {#if preview && !weaponLabel && !keepsakeLine && !companionLine}
          <p class="m-0 font-sans text-xs text-[#c4b3a3]">
            No equipment selected.
          </p>
        {/if}

        <!-- Daedalus Hammers -->
        <div class="border-t border-[#4a1723] pt-2">
          <div class="mb-1.5 flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
              <ArtImg
                category="icons"
                id="hammer"
                alt=""
                sizeClass="h-5 w-5"
                paddingClass=""
                bgClass="bg-transparent"
                borderClass=""
                sizes="20px"
              />
              <span
                class="font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-[#ffd15c]"
              >
                Hammers ({chosenHammers.length})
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
                class="font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-[#ffd15c] underline decoration-[#ffd15c]/45 underline-offset-2 hover:text-[#ffe184]"
              >
                Browse
              </a>
            {/if}
          </div>

          {#if chosenHammers.length}
            <div class="flex flex-wrap gap-1.5">
              {#each chosenHammers as hammer, i (hammer.id)}
                <div
                  class="inline-flex items-center gap-1.5 rounded border border-[#3d141f] bg-[#0a0709] py-0.5 pr-1 pl-1"
                >
                  {#if spoilers || hammerLines[i] === hammer.name}
                    <ArtImg
                      category="hammers"
                      id={hammer.id}
                      alt=""
                      sizeClass="h-6 w-6"
                      fit="cover"
                      paddingClass=""
                      bgClass="bg-black"
                      sizes="24px"
                    />
                  {/if}
                  <span class="font-sans text-xs text-[#faf3e6]"
                    >{hammerLines[i]}</span
                  >
                  <button
                    type="button"
                    aria-label={"Remove " + hammerLines[i]}
                    onclick={() =>
                      (plan.hammers = plan.hammers.filter(
                        (id) => id !== hammer.id,
                      ))}
                    class="cursor-pointer rounded px-1 font-sans text-xs leading-none text-[#b5a395] transition-colors hover:bg-[#3f0c17] hover:text-[#ffd1c7]"
                  >
                    ×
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

      <!-- Mirror of Night with official talent icons -->
      <article
        class="flex flex-col gap-2 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-br from-[#11090d] to-[#060406] p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-3"
        style="border-left-color: #92e7ad;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-[#4a1723] pb-1.5"
        >
          <div class="flex items-center gap-2">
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
              <h2
                class="m-0 font-serif text-sm uppercase tracking-wide text-[#ffe184] sm:text-base"
              >
                Mirror of Night
              </h2>
              <p class="m-0 font-mono text-[0.62rem] text-[#c4b3a3]">
                {darknessTotal.toLocaleString("en-US")} Darkness · {activeMirrorEntries.length}
                active
              </p>
            </div>
          </div>
          {#if !preview}
            <a
              href={resolve("/hades1/[section]", { section: "mirror" })}
              class="shrink-0 rounded border border-[#7d2536] bg-[#120b0f] px-2 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
            >
              Edit
            </a>
          {/if}
        </div>

        {#if activeMirrorEntries.length || disabledMirrorEntries.length}
          <div class="flex flex-wrap gap-1">
            {#each activeMirrorEntries as entry (entry.id)}
              <span
                class="inline-flex items-center gap-1 rounded border border-[#3d141f] bg-[#0a0709] px-1.5 py-0.5 font-sans text-[0.72rem] text-[#f0e4d0]"
              >
                <ArtImg
                  category="icons"
                  id={mirrorIconId(entry.id)}
                  alt=""
                  sizeClass="h-4 w-4"
                  paddingClass=""
                  bgClass="bg-transparent"
                  borderClass=""
                  sizes="16px"
                />
                <span>{entry.name}</span>
                <strong class="font-mono text-[0.68rem] text-[#ffe184]"
                  >{plan.ranks[entry.id]}</strong
                >
              </span>
            {/each}
            {#each disabledMirrorEntries as entry (entry.id)}
              <span
                class="inline-flex items-center gap-1 rounded border border-[#7d2c3b] bg-[#220715] px-1.5 py-0.5 font-sans text-[0.72rem] text-[#d48b99] line-through opacity-85"
                title="Disabled by Routine Inspection"
              >
                <ArtImg
                  category="icons"
                  id={mirrorIconId(entry.id)}
                  alt=""
                  sizeClass="h-4 w-4 opacity-60"
                  paddingClass=""
                  bgClass="bg-transparent"
                  borderClass=""
                  sizes="16px"
                />
                <span>{entry.name}</span>
                <strong class="font-mono text-[0.68rem] text-[#ffb3be]"
                  >{plan.ranks[entry.id]}</strong
                >
              </span>
            {/each}
          </div>
        {:else}
          <p class="m-0 font-sans text-xs text-[#c4b3a3]">
            {preview ? "No ranks selected." : "No active Mirror talents yet."}
          </p>
        {/if}
      </article>

      <!-- Pact of Punishment with official condition icons -->
      <article
        class="flex flex-col gap-2 rounded-md border border-[#4a1723] border-l-[3px] bg-linear-to-br from-[#11090d] to-[#060406] p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-3"
        style="border-left-color: #ff4d5e;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-[#4a1723] pb-1.5"
        >
          <div class="flex items-center gap-2">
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
              <h2
                class="m-0 font-serif text-sm uppercase tracking-wide text-[#ffe184] sm:text-base"
              >
                Pact of Punishment
              </h2>
              <p class="m-0 font-mono text-[0.62rem] text-[#ffd15c]">
                {heatTotal} Heat · {pactEntries.length} active
              </p>
            </div>
          </div>
          {#if !preview}
            <a
              href={resolve("/hades1/[section]", { section: "pact" })}
              class="shrink-0 rounded border border-[#7d2536] bg-[#120b0f] px-2 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-[#f5e6c8] transition-colors hover:border-[#ffd15c] hover:bg-[#4a0e1b] hover:text-[#ffe184]"
            >
              Adjust
            </a>
          {/if}
        </div>

        {#if pactEntries.length}
          <div class="flex flex-wrap gap-1">
            {#each pactEntries as entry (entry.id)}
              <span
                class="inline-flex items-center gap-1 rounded border border-[#8f6514]/80 bg-[#1a100b] px-1.5 py-0.5 font-sans text-[0.72rem] text-[#ffdfb8]"
              >
                <ArtImg
                  category="icons"
                  id={pactIconId(entry.id)}
                  alt=""
                  sizeClass="h-4 w-4"
                  paddingClass=""
                  bgClass="bg-transparent"
                  borderClass=""
                  sizes="16px"
                />
                <span>{entry.name} {plan.ranks[entry.id]}</span>
                <strong class="font-mono text-[0.65rem] text-[#ffd15c]"
                  >+{cost([entry], plan.ranks)}</strong
                >
              </span>
            {/each}
          </div>
        {:else}
          <p class="m-0 font-sans text-xs text-[#c4b3a3]">
            {preview ? "No ranks selected." : "No Pact conditions active."}
          </p>
        {/if}
      </article>
    </div>
  </div>
{:else}
  <div class="bar">
    <button type="button" onclick={() => copy("Build link")}>
      Copy build link
    </button>
    <button type="button" onclick={() => copy("Summary")}>
      Copy summary
    </button>
    <button type="button" onclick={image}>Save image</button>
  </div>
  {#if status}
    <p role="status" aria-live="polite" style="overflow-wrap:anywhere">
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
      style="width:100%"
    ></textarea>
  {/if}
{/if}
