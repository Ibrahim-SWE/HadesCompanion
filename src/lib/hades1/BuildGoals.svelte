<script lang="ts">
  import { boons, gifts, mirror } from "./catalog.ts";
  import {
    plannedRequirements,
    missingRequirements,
    boonConflict,
    type Plan,
  } from "./plan.ts";
  import { maskRef, isHiddenRef } from "./spoilers.ts";
  import { resolve } from "$app/paths";

  let {
    plan = $bindable(),
    spoilers,
    preview,
  }: { plan: Plan; spoilers: boolean; preview: boolean } = $props();
  const planned = $derived(plannedRequirements(plan));
  const goals = $derived(
    boons
      .filter((b) => plan.boons.includes(b.id))
      .map((boon) => ({
        boon,
        groups: missingRequirements(boon, planned),
        conflict: boonConflict(boon, plan),
      })),
  );
  const byName = new Map(boons.map((b) => [b.name, b]));
  function destination(name: string) {
    if (gifts.some((g) => g.name === name)) return "keepsakes";
    if (mirror.some((m) => m.name === name)) return "mirror";
    return "weapons";
  }
</script>

<article class="tile">
  <div class="heading">
    <h2>Boons · {goals.length}</h2>
    {#if !preview}<a href={resolve("/hades1/[section]", { section: "boons" })}>
        Browse boons
      </a>{/if}
  </div>
  {#each goals as { boon, groups, conflict } (boon.id)}
    {const concealed = $derived(!spoilers && isHiddenRef(boon.name))}
    {const label = $derived(maskRef(boon.name, spoilers))}
    <section>
      <div class="heading">
        <div>
          {#if !concealed}<small>
              {boon.gods.join(" × ")} · {boon.kind}
            </small>{/if}
          <h3>{label}</h3>
        </div>
        <button
          type="button"
          aria-label={"Remove " + label}
          onclick={() =>
            (plan.boons = plan.boons.filter((id) => id !== boon.id))}
        >
          Remove
        </button>
      </div>
      {#if !concealed}
        {#if boon.condition}<p>{boon.condition}</p>{/if}
        {#if conflict}<p class="warning">
            Conflicts with {maskRef(conflict, spoilers)}
          </p>{/if}
        {#if !groups.length && boon.needs.length && !conflict && !boon.condition}
          <p class="complete">✓ All prerequisite groups planned</p>
        {/if}
        {#each groups as { remaining, choices }, index (index)}
          <p>
            {index ? "Also choose" : "Choose"}
            {remaining}
            {remaining === 1 ? "more option" : "more options"}
          </p>
          <div class="choices">
            {#each choices as name (name)}
              {const option = $derived(byName.get(name))}
              {#if !spoilers && isHiddenRef(name)}
                <span>{maskRef(name, false)}</span>
              {:else if option}
                {const blocked = $derived(boonConflict(option, plan))}
                <button
                  type="button"
                  disabled={!!blocked}
                  onclick={() => (plan.boons = [...plan.boons, option.id])}
                >
                  {blocked
                    ? name + " · conflicts with " + maskRef(blocked, spoilers)
                    : "+ " + name}
                </button>
              {:else if preview}
                <span>{name}</span>
              {:else}
                <a
                  href={resolve("/hades1/[section]", {
                    section: destination(name),
                  })}
                >
                  {name}
                </a>
              {/if}
            {/each}
          </div>
        {/each}
      {/if}
    </section>
  {:else}
    <p>Choose a Duo or Legendary boon to see which combinations you need.</p>
    {#if !preview}
      <div class="bar">
        {#each ["Duo", "Legendary"] as kind (kind)}
          <a
            class="link"
            href={resolve(`/hades1/[section]?kind=${kind}`, {
              section: "boons",
            })}
          >
            {kind} boons
          </a>
        {/each}
      </div>
    {/if}
  {/each}
</article>

<style>
  .heading,
  .choices {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.6rem;
  }
  .heading {
    justify-content: space-between;
  }
  section {
    padding: 0.85rem 0;
    border-top: 1px solid #58352b;
    margin-top: 0.65rem;
  }
  h3 {
    font-size: 1.18rem;
  }
  .choices :is(button, span) {
    font-size: 0.84rem;
    text-align: left;
  }
  .choices span {
    color: #c5a895;
  }
  .choices button:disabled {
    opacity: 0.75;
  }
  p.complete {
    color: #ace2ac;
  }
  p.warning {
    color: #ffad94;
  }
</style>
