<script lang="ts">
  import { slug } from "#lib/reference.ts";
  import { resolve } from "$app/paths";
  import ArtImg from "./ArtImg.svelte";
  import BoonHover from "./BoonHover.svelte";
  import UnlockHeading from "./UnlockHeading.svelte";
  import { gifts, reverse } from "./catalog.ts";
  import { equipmentConflict, type Plan } from "./plan.ts";
  import { isHiddenRef, maskRef } from "./spoilers.ts";

  let {
    plan = $bindable(),
    section,
    spoilers,
    unlocked,
    revealed = $bindable(),
    unlockDisabled,
    onToggleUnlock,
    onResetSection,
  }: {
    plan: Plan;
    section: "keepsakes" | "companions";
    spoilers: boolean;
    unlocked: string[];
    revealed: string[];
    unlockDisabled: boolean;
    onToggleUnlock: (id: string) => void;
    onResetSection: () => void;
  } = $props();

  let giftSearch = $state("");
  let giftFilter = $state<"all" | "locked" | "unlocked">("all");
  let confirmingGiftReset = $state(false);

  $effect(() => {
    void section;
    giftSearch = "";
    giftFilter = "all";
    confirmingGiftReset = false;
  });

  const sectionGifts = $derived(
    gifts.filter((x) => {
      if (x.companion !== (section === "companions")) return false;
      const isUnlocked = unlocked.includes(x.id);
      if (giftFilter === "locked" && isUnlocked) return false;
      if (giftFilter === "unlocked" && !isUnlocked) return false;
      const needle = giftSearch.trim().toLowerCase();
      if (!needle) return true;
      if (x.hidden && !spoilers && !revealed.includes(x.id)) return false;
      return `${x.name} ${x.giver} ${x.effect}`.toLowerCase().includes(needle);
    }),
  );

  const giftTotal = $derived(
    gifts.filter((x) => x.companion === (section === "companions")).length,
  );
  const giftUnlockedCount = $derived(
    gifts.filter(
      (x) =>
        x.companion === (section === "companions") && unlocked.includes(x.id),
    ).length,
  );
</script>

{#if section === "companions"}
  <p>
    Raise a summon from one to five uses per run with 1, 2, 3 and 4 Ambrosia.
  </p>
{/if}

<div class="bar">
  <input
    type="search"
    bind:value={giftSearch}
    placeholder="Search {section}"
    aria-label="Search {section}"
  />
  {#each [["all", "All"], ["unlocked", "Unlocked"], ["locked", "Locked"]] as [value, label] (value)}
    <button
      type="button"
      aria-pressed={giftFilter === value}
      onclick={() => (giftFilter = value as "all" | "locked" | "unlocked")}
    >
      {label}
    </button>
  {/each}
  <span class="metric">{giftUnlockedCount} / {giftTotal} unlocked</span>
  {#if confirmingGiftReset}
    <button
      type="button"
      onclick={() => {
        onResetSection();
        confirmingGiftReset = false;
      }}
    >
      Confirm reset
    </button>
    <button type="button" onclick={() => (confirmingGiftReset = false)}>
      Cancel
    </button>
  {:else}
    <button
      type="button"
      disabled={!giftUnlockedCount || unlockDisabled}
      onclick={() => (confirmingGiftReset = true)}
    >
      Reset unlocked
    </button>
  {/if}
</div>

<div class="tiles">
  {#each sectionGifts as gift (gift.id)}
    {const slot = $derived(gift.companion ? "companion" : "keepsake")}
    {const interactions = $derived(
      (reverse.get(gift.name) ?? []).filter(
        (name) => spoilers || !isHiddenRef(name),
      ),
    )}
    {const conflict = $derived(
      slot === "keepsake"
        ? equipmentConflict(plan, { keepsake: gift.id })
        : undefined,
    )}
    {const isUnlocked = $derived(unlocked.includes(gift.id))}
    {const isRevealed = $derived(
      !gift.hidden || spoilers || revealed.includes(gift.id),
    )}
    {const canToggle = $derived(isRevealed && !unlockDisabled)}
    <article
      id={isRevealed ? "keepsake-" + slug(gift.name) : undefined}
      class={[
        "tile unlock-tile transition-all",
        canToggle && "cursor-pointer",
        isRevealed && isUnlocked
          ? "border-l-[3px] border-l-[#ffd15c] bg-linear-to-r from-alert-start to-well-end shadow-[0_0_12px_rgba(255,190,112,0.12)]"
          : isRevealed
            ? "opacity-90 hover:border-danger-outline"
            : "",
      ]}
    >
      {#if !isRevealed}
        <button type="button" onclick={() => revealed.push(gift.id)}>
          Reveal {slot}
        </button>
      {:else}
        <div class="flex items-start gap-3">
          <ArtImg
            category="keepsakes"
            id={gift.id}
            alt={gift.name}
            sizeClass="h-16 w-16 sm:h-18 sm:w-18"
            fit="contain"
            bgClass="bg-black/70"
            sizes="72px"
          />
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <small>{gift.giver}</small>
              <span
                class="rounded-sm border px-1.5 py-0.5 font-sans text-[0.58rem] font-semibold uppercase tracking-widest {isUnlocked
                  ? 'border-selected-edge bg-selected text-title'
                  : 'border-frame bg-well text-subtle'}"
              >
                {isUnlocked ? "✓ Unlocked" : "Locked"}
              </span>
            </div>
            <UnlockHeading
              name={gift.name}
              unlocked={isUnlocked}
              disabled={!canToggle}
              toggle={() => onToggleUnlock(gift.id)}
            />
            <p>{gift.effect}</p>
            {#if !gift.hidden && !gift.companion}
              <a
                class="relative z-10 text-xs underline underline-offset-2"
                href={resolve("/[game]/[category]/[slug]", {
                  game: "hades1",
                  category: "keepsakes",
                  slug: slug(gift.name),
                })}
                aria-label={"Compare " + gift.name}
              >
                Compare keepsakes ↗
              </a>
            {/if}
          </div>
        </div>
        {#if interactions.length}
          <details>
            <summary>Boon interactions</summary>
            <p>
              {#each interactions as name, i (name)}
                {#if i}
                  ·
                {/if}
                <BoonHover {name} {spoilers}>
                  <a
                    href={resolve(
                      `/hades1/[section]?q=${encodeURIComponent(name)}`,
                      { section: "boons" },
                    )}
                  >
                    {name}
                  </a>
                </BoonHover>
              {/each}
            </p>
          </details>
        {/if}
        <div class="bar">
          <button
            type="button"
            aria-pressed={plan[slot] === gift.id}
            disabled={!!conflict}
            onclick={() => (plan[slot] = plan[slot] === gift.id ? "" : gift.id)}
          >
            {plan[slot] === gift.id
              ? "Unequip"
              : conflict
                ? "Remove " + maskRef(conflict, spoilers) + " first"
                : "Equip"}
          </button>
          {#if gift.hidden && !spoilers}
            <button
              type="button"
              onclick={() => (revealed = revealed.filter((x) => x !== gift.id))}
            >
              Hide
            </button>
          {/if}
        </div>
      {/if}
    </article>
  {:else}
    <p>No matching {section}.</p>
  {/each}
</div>
