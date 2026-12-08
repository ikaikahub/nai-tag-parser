<script lang="ts" module>
  // a way of using a generation, in the context menu on a card and a menu item on a row
  export type GenerationAction = {
    readonly label: string;
    readonly title?: string;
    readonly disabled?: boolean;
    readonly quiet?: boolean;
    readonly onclick: () => void;
  };
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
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
    onpreview,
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
    onpreview?: () => void;
    // clicking the image opens it in a viewer, or picks it while picking
    onopen?: (event: MouseEvent) => void;
    // the right click menu on the card
    menu?: readonly GenerationAction[];
    // picking entries, with the circle, Ctrl or Shift click, or a long press on phones
    selected?: boolean;
    selecting?: boolean;
    onselect?: (event: MouseEvent) => void;
    onlongpress?: () => void;
    ondownload?: () => Promise<boolean>;
    oncopy?: () => Promise<void>;
    ondelete?: () => void;
  } = $props();

  let expanded = $state(false);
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

<ImageMenu actions={menu} mouseOnly>
  <div
    class={[
      'flex min-w-0 flex-col pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]',
      selected && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
    ]}
    {@attach longPress(() => onlongpress?.())}
  >
    {#if size}
      <div class="group relative w-full overflow-hidden">
        {#if src && onopen}
          <button
            class={['block w-full', selecting ? 'cursor-pointer' : 'cursor-zoom-in']}
            title={selecting ? (selected ? 'Deselect' : 'Select') : 'Open'}
            onclick={onopen}
          >
            <img {src} alt="" width={size.width} height={size.height} draggable="false" loading="lazy" class="block h-auto w-full" />
          </button>
        {:else if src}
          <img {src} alt="" width={size.width} height={size.height} draggable="false" loading="lazy" class="block h-auto w-full" />
        {:else}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <div
            class={[
              'relative grid min-h-28 w-full place-items-center bg-muted/40 py-6',
              (selecting || onopen) && 'cursor-pointer',
            ]}
            onclick={(e) => (selecting ? onopen?.(e) : (expanded = !expanded))}
          >
            {#if placeholder}
              {@render placeholder()}
            {:else}
              <span class="text-sm opacity-60">No image</span>
            {/if}
          </div>
        {/if}
        <ImageIcons favourite={favourite ?? undefined} {onfavourite} {ondownload} {oncopy} {ondelete} />
        {@render selectCircle()}
      </div>
    {/if}

    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div
      class={[
        'cursor-pointer px-1 py-1 text-xs leading-5 break-words whitespace-pre-wrap text-foreground/90',
        expanded ? 'max-h-48 overflow-y-auto' : 'line-clamp-2',
      ]}
      title={expanded ? 'Click to collapse' : 'Click to expand'}
      onclick={(e) => !(e.target as HTMLElement).closest('button, a') && (expanded = !expanded)}
    >
      {@render tags()}
    </div>
    {#if !src && onpreview}
      <div class="px-1 pb-1">
        <Button
          variant="outline"
          size="xs"
          class="h-5 px-1.5 text-[11px]"
          title="Uses the preview settings showing now"
          onclick={onpreview}
        >
          Gen. preview
        </Button>
      </div>
    {/if}
  </div>
</ImageMenu>
