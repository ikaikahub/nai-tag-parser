<script lang="ts">
  import { fade } from 'svelte/transition';
  import { Button } from '$lib/components/ui/button/index.js';
  import ImageIcons from './ImageIcons.svelte';
  import ImageMenu from './ImageMenu.svelte';
  import type { GenerationAction } from './GenerationCard.svelte';
  import ZoomableImage from './ZoomableImage.svelte';
  import type { Resolution } from '$lib/presets';
  import { ANIMATION_MS } from '$lib/theme';

  // one image at a time over the gallery's content, stepping through them in the order they're listed
  let {
    src,
    size,
    favourite,
    position,
    promptPosition,
    onclose,
    onstep,
    onstepprompt,
    onfavourite,
    ondownload,
    oncopy,
    ondelete,
    menu,
    ongoto,
  }: {
    // null for an old favourite prompt that never had an image
    src: string | null;
    size: Resolution;
    favourite: 0 | 1;
    // like "3 / 40" across everything listed
    position: string;
    // like "2 / 5" within its prompt's images when it's merged with others, null otherwise
    promptPosition: string | null;
    onclose: () => void;
    onstep: (direction: 1 | -1) => void;
    onstepprompt: (direction: 1 | -1) => void;
    onfavourite: () => void;
    ondownload: () => Promise<boolean>;
    oncopy: () => Promise<void>;
    ondelete: () => void;
    menu: readonly GenerationAction[];
    ongoto: () => void;
  } = $props();

  // further than this sideways between press and release is a swipe
  const SWIPE_DISTANCE = 40;

  let zoomable = $state<ZoomableImage>();

  // a new image starts unzoomed
  $effect(() => {
    void src;
    zoomable?.resetZoom();
  });

  function onkeydown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      onstep(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Escape') {
      // so the gallery under it doesn't also take it as clearing its selection
      e.preventDefault();
      onclose();
    }
  }

  // a zoomed image takes the pointer itself to pan, so a swipe only reaches here when it isn't zoomed
  let swipeStart: { x: number; y: number } | null = null;

  function endSwipe(e: PointerEvent) {
    if (!swipeStart) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) onstep(dx < 0 ? 1 : -1);
  }
</script>

<svelte:window {onkeydown} />

<div class="absolute inset-0 z-30 flex flex-col bg-background/95" transition:fade={{ duration: ANIMATION_MS }}>
  <div class="flex shrink-0 flex-wrap items-center gap-1 border-b p-2">
    <Button variant="ghost" size="icon-sm" title="Close" onclick={onclose}>✕</Button>
    <span class="text-sm tabular-nums opacity-70">{position}</span>
  </div>

  <div
    class="relative min-h-0 flex-1 touch-none"
    onpointerdown={(e) => e.isPrimary && (swipeStart = { x: e.clientX, y: e.clientY })}
    onpointerup={endSwipe}
    onpointercancel={() => (swipeStart = null)}
    role="presentation"
  >
    {#snippet icons()}
      <!-- a fresh copy per image, so a delete armed on one doesn't carry over to the next -->
      {#key src}
        <ImageIcons {favourite} shown {onfavourite} ondownload={src ? ondownload : undefined} oncopy={src ? oncopy : undefined} {ondelete} />
      {/key}
    {/snippet}
    {#if src}
      <!-- a tap on the image closes the viewer, like zooming back out -->
      <ImageMenu actions={menu}>
        <div class="size-full cursor-zoom-out">
          <ZoomableImage bind:this={zoomable} {src} {size} overlay={icons} ontap={onclose} />
        </div>
      </ImageMenu>
    {:else}
      <div class="relative grid size-full place-items-center text-sm opacity-60">No image{@render icons()}</div>
    {/if}
    <Button variant="secondary" size="icon" class="absolute top-1/2 left-2 -translate-y-1/2 max-md:hidden" title="Previous image" onclick={() => onstep(-1)}>‹</Button>
    <Button variant="secondary" size="icon" class="absolute top-1/2 right-2 -translate-y-1/2 max-md:hidden" title="Next image" onclick={() => onstep(1)}>›</Button>
  </div>

  <div class="flex shrink-0 items-center justify-center gap-2 border-t p-2">
    {#if promptPosition}
      <Button variant="outline" size="sm" onclick={() => onstepprompt(-1)}>⏮ Previous prompt</Button>
      <span class="text-sm tabular-nums opacity-70" title="Images of this prompt">{promptPosition}</span>
    {/if}
    <Button variant="outline" size="sm" title="Close and show it in the list" onclick={ongoto}>Go to</Button>
    {#if promptPosition}
      <Button variant="outline" size="sm" onclick={() => onstepprompt(1)}>Next prompt ⏭</Button>
    {/if}
  </div>
</div>
