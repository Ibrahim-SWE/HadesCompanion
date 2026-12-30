<script lang="ts">
  let {
    label,
    checked = false,
    onToggle,
  }: {
    label: string;
    checked?: boolean;
    onToggle?: () => void;
  } = $props();
</script>

<label
  class="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 select-none hover:bg-surface-hover transition-colors group"
>
  <input
    class="sr-only peer"
    type="checkbox"
    {checked}
    onchange={() => onToggle?.()}
  />
  <div
    class="w-4 h-4 flex items-center justify-center border-2 border-edge-strong rounded-sm bg-inset transition-all duration-200 peer-checked:bg-action peer-checked:border-edge-accent group-hover:border-edge-accent/60"
  >
    <svg
      class="w-2.5 h-2.5 text-action-ink scale-0 transition-transform duration-200 peer-checked:scale-100"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="4"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  </div>
  <span class="text-copy group-hover:text-ink transition-colors"
    >{label}</span
  >
</label>
