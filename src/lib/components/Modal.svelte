<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import type { ClassValue } from 'svelte/elements';

  let {
    open = $bindable(),
    title,
    class: boxClass,
    headerActions,
    children,
  }: { open: boolean; title: string; class?: ClassValue; headerActions?: Snippet; children: Snippet } = $props();

  let dialog = $state<HTMLDialogElement>();

  async function show(element: HTMLDialogElement) {
    element.showModal();
    await tick();
    await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
    // fields in a hidden part of the dialog, like the other tab of the 🍆 window, can't take focus
    const firstVisible = (selector: string) =>
      [...element.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(selector)].find((field) => field.getClientRects().length > 0);
    const field = firstVisible('[data-autofocus]') ?? firstVisible('input, textarea');
    field?.focus();
    field?.select();
  }

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) show(dialog);
    if (!open && dialog.open) dialog.close();
  });
</script>

<!-- close and backdrop set open themselves, the close event is only relied on for Escape -->
<dialog bind:this={dialog} class="modal" onclose={() => (open = false)}>
  <div class={['modal-box mb-(--keyboard-inset,0px) max-h-[calc(100dvh-2rem)] transition-[margin]', boxClass]}>
    <div class="mb-4 flex items-start justify-between gap-2">
      <h3 class="text-lg font-bold">{title}</h3>
      <div class="-mt-1 -mr-2 flex items-center gap-2">
        {@render headerActions?.()}
        <button class="btn btn-ghost btn-sm btn-square" title="Close" onclick={() => (open = false)}>✕</button>
      </div>
    </div>
    {@render children()}
  </div>
  <button class="modal-backdrop" aria-label="Close" onclick={() => (open = false)}></button>
</dialog>
