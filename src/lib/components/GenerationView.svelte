<script lang="ts">
  import { untrack } from 'svelte';
  import { ANIMATION_MS } from '$lib/theme';
  import { Spinner } from '$lib/components/ui/spinner/index.js';
  import ImageIcons from './ImageIcons.svelte';
  import ImageMenu, { savedImageActions } from './ImageMenu.svelte';
  import ZoomableImage from './ZoomableImage.svelte';
  import type { Resolution } from '$lib/presets';
  import { settings } from '$lib/state/settings.svelte';
  import { copyImage, saveImage } from '$lib/images';
  import { toggleFavourite } from '$lib/db/images';
  import { deleteImages } from '$lib/state/history.svelte';

  // saved images have a favourite flag, the previews of a generation in progress don't
  type Image = { id: number; src: string | null; fileName?: string; relative_path?: string; favourite?: 0 | 1 };
  type Box = { left: number; top: number; width: number; height: number };

  let {
    images,
    size,
    prompt,
    pending = false,
    focusedId = null,
    slideDirection = 0,
    onfocus,
    onswipe,
  }: {
    images: Image[];
    size: Resolution;
    // shown in full when the mouse rests on an image
    prompt?: string;
    pending?: boolean;
    // in a batch, the image shown alone at full size, which the page keeps so stepping can move it between batches
    focusedId?: number | null;
    // which side the focused image came in from, 0 when it was tapped
    slideDirection?: 1 | -1 | 0;
    onfocus?: (imageId: number | null) => void;
    // a sideways swipe on a focused image that isn't zoomed, 1 for the next image
    onswipe?: (direction: 1 | -1) => void;
  } = $props();

  const GAP = 8;
  // further than this sideways between press and release is a swipe
  const SWIPE_DISTANCE = 40;
  const SLIDE_PX = 48;

  let containerWidth = $state(0);
  let containerHeight = $state(0);

  const showsOne = $derived(images.length === 1 || images.some((image) => image.id === focusedId));

  // the largest grid of cells that fits, centred, with any short row first
  const cells = $derived.by(() => {
    const aspect = size.width / size.height;
    const availableWidth = containerWidth - 2 * GAP;
    const availableHeight = containerHeight - 2 * GAP;
    let best = { columns: 1, cellWidth: 0 };
    for (let columns = 1; columns <= images.length; columns++) {
      const rowCount = Math.ceil(images.length / columns);
      const cellWidth = Math.min(
        (availableWidth - GAP * (columns - 1)) / columns,
        ((availableHeight - GAP * (rowCount - 1)) / rowCount) * aspect,
      );
      if (cellWidth > best.cellWidth) best = { columns, cellWidth };
    }
    const cellWidth = Math.max(Math.floor(best.cellWidth), 0);
    const cellHeight = Math.floor(cellWidth / aspect);
    const rowCount = Math.ceil(images.length / best.columns);
    const firstRowSize = images.length - (rowCount - 1) * best.columns;
    const gridTop = (containerHeight - rowCount * cellHeight - (rowCount - 1) * GAP) / 2;

    const boxes = new Map<number, Box>();
    images.forEach((image, index) => {
      const row = index < firstRowSize ? 0 : 1 + Math.floor((index - firstRowSize) / best.columns);
      const column = row === 0 ? index : (index - firstRowSize) % best.columns;
      const rowSize = row === 0 ? firstRowSize : Math.min(best.columns, images.length - firstRowSize - (row - 1) * best.columns);
      const rowLeft = (containerWidth - rowSize * cellWidth - (rowSize - 1) * GAP) / 2;
      boxes.set(image.id, {
        left: rowLeft + column * (cellWidth + GAP),
        top: gridTop + row * (cellHeight + GAP),
        width: cellWidth,
        height: cellHeight,
      });
    });
    return boxes;
  });

  // a single or focused image gets the whole area, so zooming can spread over it
  const fullBox = $derived({ left: GAP, top: GAP, width: containerWidth - 2 * GAP, height: containerHeight - 2 * GAP });

  function boxOf(image: Image) {
    if (pending || !showsOne) return cells.get(image.id);
    return images.length === 1 || image.id === focusedId ? fullBox : undefined;
  }

  let zoomables: Record<number, ZoomableImage> = $state({});
  let boxElements: Record<number, HTMLElement> = $state({});

  // any tap on a focused image closes it, zoomed or not, and it goes back into the grid unzoomed
  function toggleFocus(image: Image) {
    if (images.length === 1) return;
    if (focusedId === image.id) {
      zoomables[image.id]?.resetZoom();
      onfocus?.(null);
    } else {
      onfocus?.(image.id);
    }
  }

  // a stepped-to image slides in from the side it came from, like a gallery app
  $effect(() => {
    const id = focusedId;
    const direction = untrack(() => slideDirection);
    if (id === null || !direction) return;
    boxElements[id]?.animate(
      [{ transform: `translateX(${direction * SLIDE_PX}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: ANIMATION_MS * 2, easing: 'ease-out' },
    );
  });

  // a zoomed image takes the pointer itself to pan, so a swipe only reaches here when it isn't zoomed
  let swipeStart: { x: number; y: number } | null = null;

  function endSwipe(e: PointerEvent) {
    if (!swipeStart) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) onswipe?.(dx < 0 ? 1 : -1);
  }
</script>

<div bind:clientWidth={containerWidth} bind:clientHeight={containerHeight} class="relative size-full">
  {#each images as image (image.id)}
    {@const box = boxOf(image)}
    {@const focused = image.id === focusedId}
    <div
      bind:this={boxElements[image.id]}
      class={['group absolute', !box && 'hidden', focused && 'touch-none']}
      onpointerdown={(e) => focused && e.isPrimary && (swipeStart = { x: e.clientX, y: e.clientY })}
      onpointerup={endSwipe}
      onpointercancel={() => (swipeStart = null)}
      role="presentation"
      style:left="{box?.left ?? 0}px"
      style:top="{box?.top ?? 0}px"
      style:width="{box?.width ?? 0}px"
      style:height="{box?.height ?? 0}px"
    >
      {#if pending}
        <div class="grid size-full place-items-center overflow-hidden" title={prompt}>
          {#if image.src}
            <img src={image.src} alt="" draggable="false" decoding="async" class={['size-full object-contain', settings.blurStreamed && 'blur-lg']} />
          {:else}
            <Spinner class="size-6" />
          {/if}
        </div>
      {:else if image.src}
        <!-- a batch's grid image opens it on its own, which a tap closes again. a single image has nothing to tap for -->
        <ImageMenu actions={image.relative_path ? savedImageActions(image.id, image.relative_path) : undefined}>
        <div class={['size-full', images.length > 1 && (image.id === focusedId ? 'cursor-zoom-out' : 'cursor-zoom-in')]} title={prompt}>
          <ZoomableImage
            bind:this={zoomables[image.id]}
            src={image.src}
            {size}
            ontap={() => toggleFocus(image)}
            onzoomstart={() => images.length > 1 && focusedId !== image.id && onfocus?.(image.id)}
          >
            {#snippet overlay()}
              <ImageIcons
                favourite={image.favourite}
                shown={showsOne}
                onfavourite={() => toggleFavourite(image as Image & { favourite: 0 | 1 })}
                ondownload={image.relative_path && image.fileName ? () => saveImage(image.relative_path!, image.fileName!) : undefined}
                oncopy={image.relative_path ? () => copyImage(image.relative_path!) : undefined}
                ondelete={image.favourite !== undefined ? () => deleteImages({ all: false, ids: [image.id] }) : undefined}
              />
            {/snippet}
          </ZoomableImage>
        </div>
        </ImageMenu>
      {/if}
    </div>
  {/each}
</div>
