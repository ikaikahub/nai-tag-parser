<script lang="ts">
  import * as ShadcnDialog from '$lib/components/ui/dialog/index.js';
  import type { Snippet } from 'svelte';
  import { closeOnBack } from '$lib/backButton';

  let {
    open = $bindable(),
    title,
    focusesField = true,
    menu = false,
    children,
  }: {
    open: boolean;
    title: string;
    // off where the fields are only sometimes changed, so a phone's keyboard doesn't pop up on every open
    focusesField?: boolean;
    // a dropdown's list on a touch screen: just the list, closed by tapping outside. the title is only for screen
    // readers. focus isn't trapped, so picking something can still rewrite the prompt with Ctrl+Z kept
    menu?: boolean;
    children: Snippet;
  } = $props();

  // Android's back button closes a dialog before anything under it
  $effect(() => {
    if (open) return closeOnBack(() => (open = false));
  });
</script>

<ShadcnDialog.Root bind:open>
  <!-- moves up by half the phone keyboard's height, so it stays centred in the space left above it -->
  <ShadcnDialog.Content
    class={[
      'top-[calc(50%-var(--keyboard-inset,0px)/2)] max-h-[calc(100dvh-2rem-var(--keyboard-inset,0px))] overflow-y-auto',
      menu && 'gap-1 p-2',
    ]}
    showCloseButton={!menu}
    trapFocus={!menu}
    onOpenAutoFocus={(e) => (!focusesField || menu) && e.preventDefault()}
  >
    <ShadcnDialog.Header class={menu ? 'sr-only' : undefined}>
      <ShadcnDialog.Title>{title}</ShadcnDialog.Title>
    </ShadcnDialog.Header>
    {@render children()}
  </ShadcnDialog.Content>
</ShadcnDialog.Root>
