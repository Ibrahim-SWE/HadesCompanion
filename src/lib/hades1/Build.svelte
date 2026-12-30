<script lang="ts">
  import { summarizeBuild } from "./build-summary.ts";
  import { exportPlanImage } from "./export-plan-image.ts";
  import { copyToClipboard } from "#lib/share.ts";
  import { slugHades1Asset } from "#lib/assets/hades1Assets.ts";
  import { mirrorIconId, pactIconId } from "./icons.ts";
  import ArtImg from "./ArtImg.svelte";
  import { cost, encode, type Plan } from "./plan.ts";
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

  const build = $derived(summarizeBuild(plan, spoilers));
  const selectedWeapon = $derived(build.selectedWeapon);
  const weaponLabel = $derived(build.weaponLabel);
  const keepsakeItem = $derived(build.keepsakeItem);
  const keepsakeLine = $derived(build.keepsakeLine);
  const companionItem = $derived(build.companionItem);
  const companionLine = $derived(build.companionLine);
  const chosenHammers = $derived(build.chosenHammers);
  const hammerLines = $derived(build.hammerLines);
  const coveredCurses = $derived(build.coveredCurses);
  const activeMirrorEntries = $derived(build.activeMirrorEntries);
  const disabledMirrorEntries = $derived(build.disabledMirrorEntries);
  const disabledMirrorCount = $derived(build.disabledMirrorCount);
  const pactEntries = $derived(build.pactEntries);
  const heatTotal = $derived(build.heatTotal);
  const darknessTotal = $derived(build.darknessTotal);
  const lines = $derived(build.lines);
  const summary = $derived(lines.join("\n") + "\n" + link);

  const showInsights = $derived(
    coveredCurses.length > 0 || disabledMirrorCount > 0,
  );

  async function copy(label: "Summary" | "Build link") {
    manualCopy = null;
    const text = label === "Summary" ? summary : link;
    if (await copyToClipboard(text)) {
      setStatus(`${label} copied to clipboard.`);
    } else {
      manualCopy = label;
      setStatus("Select the text below to copy it manually.");
    }
  }

  async function image() {
    setStatus(await exportPlanImage(lines));
  }
</script>

{#if section === "build"}
  <!-- Compact Command Bar: Title + KPIs + Share/Export actions -->
  <div
    class="mb-2.5 flex flex-col gap-2 rounded-md border border-frame border-l-[3px] bg-linear-to-r from-danger-start via-panel-middle to-inset-end p-2.5 shadow-[0_2px_14px_rgba(0,0,0,0.55)] sm:p-3"
    style="border-left-color: #ffd15c;"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0">
        <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2
            class="m-0 font-serif text-lg font-normal uppercase tracking-widest text-title drop-shadow-[0_0_8px_rgba(255,190,112,0.25)] sm:text-xl"
          >
            Escape plan
          </h2>
          <p class="metric m-0 font-mono text-xs tracking-wide text-danger">
            {lines[0]}
          </p>
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <div
          class="flex items-center gap-1.5 rounded border border-warning-edge bg-panel px-2 py-1"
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
            class="font-sans text-[0.58rem] uppercase tracking-wider text-muted"
            >Heat</span
          >
          <strong class="font-mono text-xs text-accent">{heatTotal}</strong>
        </div>

        <div
          class="flex items-center gap-1.5 rounded border border-frame bg-panel px-2 py-1"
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
            class="font-sans text-[0.58rem] uppercase tracking-wider text-muted"
            >Darkness</span
          >
          <strong class="font-mono text-xs text-title"
            >{darknessTotal.toLocaleString("en-US")}</strong
          >
        </div>

        <div
          class="flex items-center gap-1.5 rounded border border-success-edge bg-panel px-2 py-1"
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
            class="font-sans text-[0.58rem] uppercase tracking-wider text-muted"
            >Boons</span
          >
          <strong class="font-mono text-xs text-title"
            >{plan.boons.length}</strong
          >
        </div>

        <div
          class="flex items-center gap-1.5 rounded border border-frame bg-panel px-2 py-1"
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
            class="font-sans text-[0.58rem] uppercase tracking-wider text-muted"
            >Hammers</span
          >
          <strong class="font-mono text-xs text-title"
            >{plan.hammers.length}</strong
          >
        </div>
      </div>
    </div>

    <!-- Action row right in the command bar -->
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-t border-divider pt-2"
    >
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onclick={() => copy("Build link")}
          class="cursor-pointer rounded border border-edge-strong bg-surface px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-label transition-colors hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover"
        >
          Copy build link
        </button>
        <button
          type="button"
          onclick={() => copy("Summary")}
          class="cursor-pointer rounded border border-edge-strong bg-surface px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-label transition-colors hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover"
        >
          Copy summary
        </button>
        <button
          type="button"
          onclick={image}
          class="cursor-pointer rounded border border-selected-edge bg-selected px-2.5 py-1 font-sans text-[0.62rem] font-semibold uppercase tracking-widest text-title transition-colors hover:border-accent-outline hover:bg-selected-hover"
        >
          Save image
        </button>
      </div>

      {#if status}
        <p
          role="status"
          aria-live="polite"
          class="m-0 font-sans text-xs text-title"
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
        class="w-full rounded border border-gold-edge bg-inset p-2 font-mono text-xs text-title focus:outline-none"
        style="width:100%"
      ></textarea>
    {/if}

    <!-- Smart run insights strip (only shown when relevant) -->
    {#if showInsights}
      <div
        class="flex flex-wrap items-center gap-1.5 border-t border-divider pt-2 font-sans"
      >
        {#if coveredCurses.length}
          <span
            class="text-[0.58rem] font-semibold uppercase tracking-widest text-caption"
          >
            Curses
          </span>
          {#each coveredCurses as { curse, color } (curse)}
            <a
              href={resolve(
                `/hades1/[section]#curse-${encodeURIComponent(curse)}`,
                { section: "curses" },
              )}
              class="inline-flex items-center gap-1 rounded-sm border border-separator bg-overlay px-1.5 py-0.5 text-[0.65rem] font-medium transition-colors hover:border-edge-hover-soft"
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

        {#if disabledMirrorCount}
          <a
            href={resolve("/hades1/[section]", { section: "pact" })}
            class="rounded-sm border border-danger-edge bg-danger-surface px-1.5 py-0.5 text-[0.62rem] font-semibold text-warning hover:border-remove-outline"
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
        class="flex flex-col gap-2 rounded-md border border-edge border-l-[3px] bg-linear-to-br from-card-start to-card-end p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-3"
        style="border-left-color: #e63946;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-edge pb-1.5"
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
              class="m-0 font-serif text-base uppercase tracking-wide text-title"
            >
              Equipment
            </h2>
          </div>
          <span
            class="font-sans text-[0.58rem] uppercase tracking-widest text-caption"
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
            class="flex items-center gap-2 rounded border border-edge-muted bg-inset p-1.5 transition-colors {preview
              ? ''
              : 'hover:border-edge-hover-soft hover:bg-well-hover'}"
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
                class="block font-sans text-[0.54rem] uppercase tracking-widest text-caption"
              >
                Infernal Arm
              </span>
              <span
                class="block truncate font-sans text-xs font-medium {weaponLabel
                  ? 'text-title'
                  : 'text-accent'}"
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
                class="flex min-w-0 items-center gap-2 rounded border border-edge-muted bg-inset p-1.5 transition-colors {preview
                  ? ''
                  : 'hover:border-edge-hover-soft hover:bg-well-hover'}"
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
                    class="block font-sans text-[0.54rem] uppercase tracking-widest text-caption"
                  >
                    Keepsake
                  </span>
                  <span
                    class="block truncate font-sans text-xs font-medium {keepsakeLine
                      ? 'text-title'
                      : 'text-muted'}"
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
                class="flex min-w-0 items-center gap-2 rounded border border-edge-muted bg-inset p-1.5 transition-colors {preview
                  ? ''
                  : 'hover:border-edge-hover-soft hover:bg-well-hover'}"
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
                    class="block font-sans text-[0.54rem] uppercase tracking-widest text-caption"
                  >
                    Companion
                  </span>
                  <span
                    class="block truncate font-sans text-xs font-medium {companionLine
                      ? 'text-title'
                      : 'text-muted'}"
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
          <p class="m-0 font-sans text-xs text-muted">
            No equipment selected.
          </p>
        {/if}

        <!-- Daedalus Hammers -->
        <div class="border-t border-edge pt-2">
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
                class="font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-accent"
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
                class="font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-accent underline decoration-accent/45 underline-offset-2 hover:text-link-hover"
              >
                Browse
              </a>
            {/if}
          </div>

          {#if chosenHammers.length}
            <div class="flex flex-wrap gap-1.5">
              {#each chosenHammers as hammer, i (hammer.id)}
                <div
                  class="inline-flex items-center gap-1.5 rounded border border-edge-muted bg-inset py-0.5 pr-1 pl-1"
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
                  <span class="font-sans text-xs text-strong"
                    >{hammerLines[i]}</span
                  >
                  <button
                    type="button"
                    aria-label={"Remove " + hammerLines[i]}
                    onclick={() =>
                      (plan.hammers = plan.hammers.filter(
                        (id) => id !== hammer.id,
                      ))}
                    class="cursor-pointer rounded px-1 font-sans text-xs leading-none text-caption transition-colors hover:bg-button-hover hover:text-alert-hover"
                  >
                    ×
                  </button>
                </div>
              {/each}
            </div>
          {:else}
            <p class="m-0 font-sans text-xs text-muted">
              No hammer upgrades selected.
            </p>
          {/if}
        </div>
      </article>

      <!-- Mirror of Night with official talent icons -->
      <article
        class="flex flex-col gap-2 rounded-md border border-edge border-l-[3px] bg-linear-to-br from-card-start to-card-end p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-3"
        style="border-left-color: #92e7ad;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-edge pb-1.5"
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
                class="m-0 font-serif text-sm uppercase tracking-wide text-title sm:text-base"
              >
                Mirror of Night
              </h2>
              <p class="m-0 font-mono text-[0.62rem] text-muted">
                {darknessTotal.toLocaleString("en-US")} Darkness · {activeMirrorEntries.length}
                active
              </p>
            </div>
          </div>
          {#if !preview}
            <a
              href={resolve("/hades1/[section]", { section: "mirror" })}
              class="shrink-0 rounded border border-edge-strong bg-surface px-2 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-label transition-colors hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover"
            >
              Edit
            </a>
          {/if}
        </div>

        {#if activeMirrorEntries.length || disabledMirrorEntries.length}
          <div class="flex flex-wrap gap-1">
            {#each activeMirrorEntries as entry (entry.id)}
              <span
                class="inline-flex items-center gap-1 rounded border border-edge-muted bg-inset px-1.5 py-0.5 font-sans text-[0.72rem] text-plan-ink"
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
                <strong class="font-mono text-[0.68rem] text-title"
                  >{plan.ranks[entry.id]}</strong
                >
              </span>
            {/each}
            {#each disabledMirrorEntries as entry (entry.id)}
              <span
                class="inline-flex items-center gap-1 rounded border border-button-edge bg-curse-badge px-1.5 py-0.5 font-sans text-[0.72rem] text-disabled line-through opacity-85"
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
                <strong class="font-mono text-[0.68rem] text-warning"
                  >{plan.ranks[entry.id]}</strong
                >
              </span>
            {/each}
          </div>
        {:else}
          <p class="m-0 font-sans text-xs text-muted">
            {preview ? "No ranks selected." : "No active Mirror talents yet."}
          </p>
        {/if}
      </article>

      <!-- Pact of Punishment with official condition icons -->
      <article
        class="flex flex-col gap-2 rounded-md border border-edge border-l-[3px] bg-linear-to-br from-card-start to-card-end p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:p-3"
        style="border-left-color: #ff4d5e;"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-edge pb-1.5"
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
                class="m-0 font-serif text-sm uppercase tracking-wide text-title sm:text-base"
              >
                Pact of Punishment
              </h2>
              <p class="m-0 font-mono text-[0.62rem] text-accent">
                {heatTotal} Heat · {pactEntries.length} active
              </p>
            </div>
          </div>
          {#if !preview}
            <a
              href={resolve("/hades1/[section]", { section: "pact" })}
              class="shrink-0 rounded border border-edge-strong bg-surface px-2 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-widest text-label transition-colors hover:border-accent-outline hover:bg-surface-hover hover:text-link-hover"
            >
              Adjust
            </a>
          {/if}
        </div>

        {#if pactEntries.length}
          <div class="flex flex-wrap gap-1">
            {#each pactEntries as entry (entry.id)}
              <span
                class="inline-flex items-center gap-1 rounded border border-warning-outline bg-hint-surface px-1.5 py-0.5 font-sans text-[0.72rem] text-label-warm"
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
                <strong class="font-mono text-[0.65rem] text-accent"
                  >+{cost([entry], plan.ranks)}</strong
                >
              </span>
            {/each}
          </div>
        {:else}
          <p class="m-0 font-sans text-xs text-muted">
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
