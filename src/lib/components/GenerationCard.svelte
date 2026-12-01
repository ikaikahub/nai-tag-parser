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
  import ImageIcons from './ImageIcons.svelte';
  import ImageMenu from './ImageMenu.svelte';
  import { longPress } from '$lib/state/gallerySelection.svelte';
  import type { Resolution } from '$lib/presets';

  let {
    src,
    size,
    favourite = null,
    onfavourite,
    placeholder,
    tags,
    actions,
    onopen,
    menu,
    selected = false,
    selecting = false,
    onselect,
    onlongpress,
    ondownload,
    oncopy,
    ondelete,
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
    // clicking the image opens it in a viewer, or picks it while picking
    onopen?: (event: MouseEvent) => void;
    // picking entries, with the circle, Ctrl or Shift click, or a long press on phones
    selected?: boolean;
    // the right click menu on the image
    menu?: readonly GenerationAction[];
    selecting?: boolean;
    onselect?: (event: MouseEvent) => void;
    onlongpress?: () => void;
    ondownload?: () => void;
    oncopy?: () => Promise<void>;
    ondelete?: () => void;
  } = $props();
</script>

<!-- the selection circle shows on hover, and on every entry while something is selected -->
{#snippet selectCircle()}
  {#if onselect}
    <button
      class={[
        'absolute top-1.5 left-1.5 z-10 grid size-6 place-items-center rounded-full border-2 text-xs font-bold transition-opacity',
        selected ? 'border-primary bg-primary text-primary-foreground' : 'border-white/80 bg-black/40 text-transparent hover:text-white/80',
        selected || selecting ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 pointer-coarse:hidden',
      ]}
      title={selected ? 'Deselect' : 'Select'}
      onclick={onselect}
    >
      ✓
    </button>
  {/if}
{/snippet}

<div class={['flex min-w-0 flex-col gap-2 rounded-lg bg-card p-2 pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]', selected && 'ring-2 ring-primary']} {@attach longPress(() => onlongpress?.())}>
  {#if size}
    <div class="group relative grid w-full place-items-center overflow-hidden rounded-lg bg-muted" style:aspect-ratio="{size.width} / {size.height}">
      <ImageMenu actions={menu} mouseOnly>
      {#if src && onopen}
        <button class={['size-full', selecting ? 'cursor-pointer' : 'cursor-zoom-in']} title={selecting ? (selected ? 'Deselect' : 'Select') : 'Open'} onclick={onopen}>
          <img {src} alt="" draggable="false" loading="lazy" class="size-full object-cover" />
        </button>
      {:else if src}
        <img {src} alt="" draggable="false" loading="lazy" class="size-full object-cover" />
      {:else if placeholder}
        {@render placeholder()}
      {:else}
        <span class="text-sm opacity-60">No image</span>
      {/if}
      </ImageMenu>
      <ImageIcons favourite={favourite ?? undefined} {onfavourite} {ondownload} {oncopy} {ondelete} />
      {@render selectCircle()}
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
