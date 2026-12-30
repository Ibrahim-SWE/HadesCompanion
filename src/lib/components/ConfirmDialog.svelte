<script lang="ts">
  let {
    open = $bindable(false),
    title = "Are you sure?",
    message,
    confirmLabel = "Reset",
    cancelLabel = "Cancel",
    onConfirm,
  }: {
    open: boolean;
    title?: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    onConfirm: () => void;
  } = $props();

  let dialog = $state<HTMLDialogElement | undefined>();
  const titleId = "confirm-dialog-title";
  const bodyId = "confirm-dialog-body";

  $effect(() => {
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  });

  function choose(confirmed: boolean) {
    if (confirmed) onConfirm();
    open = false;
    if (dialog?.open) dialog.close(confirmed ? "confirm" : "cancel");
  }

  function handleClose() {
    if (!dialog) return;
    dialog.returnValue = "";
    open = false;
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={titleId}
  aria-describedby={bodyId}
  onclose={handleClose}
  class="confirm-dialog m-auto w-[min(calc(100%-2rem),24rem)] rounded-lg border border-danger-edge/40 bg-linear-to-b from-card-start to-card-end p-4 shadow-[0_0_30px_rgba(255,94,126,0.25),0_8px_30px_rgba(0,0,0,0.6)] sm:p-5"
>
  <div class="mb-3 flex items-start gap-3">
    <div
      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-danger-edge/50 bg-danger-surface font-serif text-lg text-negative"
      aria-hidden="true"
    >
      !
    </div>
    <div class="min-w-0">
      <h2
        id={titleId}
        class="m-0 font-serif text-base uppercase leading-tight tracking-widest text-warning sm:text-lg"
      >
        {title}
      </h2>
      <p
        id={bodyId}
        class="m-0 mt-1 font-sans text-xs leading-snug text-caption sm:text-sm"
      >
        {message}
      </p>
    </div>
  </div>
  <form method="dialog" class="mt-4 flex justify-end gap-2">
    <button
      type="button"
      onclick={() => choose(false)}
      class="cursor-pointer rounded border border-edge bg-surface px-3 py-1.5 font-sans text-[0.7rem] uppercase tracking-widest text-muted transition-all hover:border-edge-hover hover:text-link-hover"
    >
      {cancelLabel}
    </button>
    <button
      type="button"
      onclick={() => choose(true)}
      class="cursor-pointer rounded border border-danger-edge bg-danger-surface px-3 py-1.5 font-sans text-[0.7rem] uppercase tracking-widest text-warning transition-all hover:bg-danger-surface-hover hover:shadow-[0_0_12px_rgba(255,94,126,0.4)]"
    >
      {confirmLabel}
    </button>
  </form>
</dialog>

<style>
  .confirm-dialog:modal {
    overscroll-behavior: contain;
  }
  .confirm-dialog::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(4px);
  }
</style>
