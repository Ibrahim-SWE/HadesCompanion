<script lang="ts">
  let {
    name,
    unlocked,
    disabled,
    toggle,
  }: {
    name: string;
    unlocked: boolean;
    disabled: boolean;
    toggle: () => void;
  } = $props();
</script>

<h2>
  <button
    type="button"
    class="unlock-toggle"
    aria-pressed={unlocked}
    aria-label={`Toggle unlock for ${name}`}
    {disabled}
    onclick={toggle}
  >{name}</button>
</h2>

<style>
  /* Keep the heading's typography and extend the click target across the tile. */
  .unlock-toggle {
    font: inherit;
    letter-spacing: inherit;
    text-align: inherit;
    color: inherit;
    background: transparent;
    border: 0;
    min-height: 0;
    padding: 0;
  }
  .unlock-toggle::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
  }
</style>
