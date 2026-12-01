<script lang="ts">
  import * as ShadcnDialog from '$lib/components/ui/dialog/index.js';
  import type { Snippet } from 'svelte';

  let {
    open = $bindable(),
    title,
    focusesField = true,
    children,
  }: {
    open: boolean;
    title: string;
    // off where the fields are only sometimes changed, so a phone's keyboard doesn't pop up on every open
    focusesField?: boolean;
    children: Snippet;
  } = $props();
</script>

<ShadcnDialog.Root bind:open>
  <!-- moves up by half the phone keyboard's height, so it stays centred in the space left above it -->
  <ShadcnDialog.Content
    class="top-[calc(50%-var(--keyboard-inset,0px)/2)] max-h-[calc(100dvh-2rem-var(--keyboard-inset,0px))] overflow-y-auto"
    onOpenAutoFocus={(e) => !focusesField && e.preventDefault()}
  >
    <ShadcnDialog.Header>
      <ShadcnDialog.Title>{title}</ShadcnDialog.Title>
    </ShadcnDialog.Header>
    {@render children()}
  </ShadcnDialog.Content>
</ShadcnDialog.Root>
