<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import type { ClassValue } from 'svelte/elements';

  let {
    open = $bindable(),
    title,
    class: boxClass,
    headerActions,
    focusesField = true,
    children,
  }: {
    open: boolean;
    title: string;
    class?: ClassValue;
    headerActions?: Snippet;
    // off where the fields are only sometimes changed, so a phone's keyboard doesn't pop up on every open
    focusesField?: boolean;
    children: Snippet;
  } = $props();

  let dialog = $state<HTMLDialogElement>();

  async function show(element: HTMLDialogElement) {
    element.showModal();
    if (!focusesField) return;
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
  <!-- daisyUI's own transitions plus margin, a plain transition-[margin] replaced them and the box stopped animating closed -->
  <div class={['modal-box mb-(--keyboard-inset,0px) max-h-[calc(100dvh-2rem)] [transition:translate_.3s_ease-out,scale_.3s_ease-out,opacity_.2s_ease-out_50ms,box-shadow_.3s_ease-out,margin_.15s_ease-out]', boxClass]}>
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
