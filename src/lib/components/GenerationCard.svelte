<script lang="ts" module>
  // a way of using a generation, a button on a card and a menu item on a row
  export type GenerationAction = {
    readonly label: string;
    readonly title?: string;
    readonly disabled?: boolean;
    // drawn as a plain ghost button on a card
    readonly quiet?: boolean;
    readonly onclick: () => void;
  };
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ScrollArea } from '$lib/components/ui/scroll-area/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import type { Resolution } from '$lib/presets';

  let {
    src,
    size,
    favourite = null,
    onfavourite,
    placeholder,
    tags,
    actions,
  }: {
    src: string | null;
    // null leaves out the image area, for a prompt that has no image yet
    size: Resolution | null;
    favourite?: 0 | 1 | null;
    onfavourite?: () => void;
    // shown in place of the image while there's none
    placeholder?: Snippet;
    tags: Snippet;
    actions: readonly GenerationAction[];
  } = $props();
</script>

<div class="flex min-w-0 flex-col gap-2 rounded-lg bg-card p-2">
  {#if size}
    <div class="relative grid w-full place-items-center overflow-hidden rounded-lg bg-muted" style:aspect-ratio="{size.width} / {size.height}">
      {#if src}
        <img {src} alt="" loading="lazy" class="size-full object-cover" />
      {:else if placeholder}
        {@render placeholder()}
      {:else}
        <span class="text-sm opacity-60">No image</span>
      {/if}
      {#if favourite !== null && onfavourite}
        <button
          class={['absolute right-2 bottom-2 text-lg leading-none', !favourite && 'opacity-60 grayscale']}
          title={favourite ? 'Remove from favourites' : 'Add to favourites'}
          onclick={onfavourite}
        >
          💖
        </button>
      {/if}
    </div>
  {/if}
  <!-- phones hide the native scrollbar until it scrolls, this one shows whenever there's more. the viewport fills
       its root, so the height limit goes on the viewport -->
  <ScrollArea type="auto" class="pr-3 text-sm leading-6 break-words whitespace-pre-wrap [&>[data-slot=scroll-area-viewport]]:max-h-24">
    {@render tags()}
  </ScrollArea>
  <div class="mt-auto flex flex-wrap gap-1">
    {#each actions as action (action.label)}
      <Button variant={action.quiet ? 'ghost' : 'outline'} size="xs" title={action.title} disabled={action.disabled} onclick={action.onclick}>
        {action.label}
      </Button>
    {/each}
  </div>
</div>
