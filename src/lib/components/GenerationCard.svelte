<script lang="ts">
  import type { Snippet } from 'svelte';
  import ScrollArea from './ScrollArea.svelte';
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
    actions: Snippet;
  } = $props();
</script>

<div class="flex min-w-0 flex-col gap-2 rounded-box bg-base-200 p-2">
  {#if size}
    <div class="relative grid w-full place-items-center overflow-hidden rounded-box bg-base-300" style:aspect-ratio="{size.width} / {size.height}">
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
  <!-- phones hide the native scrollbar until it scrolls, this one always shows there's more -->
  <ScrollArea viewportClass="max-h-24 pr-3 text-sm leading-6 break-words whitespace-pre-wrap">
    {@render tags()}
  </ScrollArea>
  <div class="mt-auto flex flex-wrap gap-1">{@render actions()}</div>
</div>
