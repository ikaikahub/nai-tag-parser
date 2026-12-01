<script lang="ts">
  // the favourite, download and delete icons in an image's bottom right corner, the same on every page. inside a
  // group they only show on hover until the image is picked, a favourite's heart always shows
  let {
    favourite,
    shown = false,
    inline = false,
    onfavourite,
    ondownload,
    oncopy,
    ondelete,
  }: {
    favourite?: 0 | 1;
    // always shown, for an image that's on its own
    shown?: boolean;
    // in a row of its own instead of over an image's corner
    inline?: boolean;
    onfavourite?: () => void;
    ondownload?: () => void;
    oncopy?: () => Promise<void>;
    // the first press asks to confirm
    ondelete?: () => void;
  } = $props();

  let deleteArmed = $state(false);
  let copied = $state(false);

  async function copy() {
    await oncopy?.();
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }

  // written out in full so Tailwind finds the classes
  const FADED = { 60: 'opacity-0 pointer-coarse:opacity-60 group-hover:opacity-60 focus-visible:opacity-60', 80: 'opacity-0 pointer-coarse:opacity-80 group-hover:opacity-80 focus-visible:opacity-80' };
  const SHOWN = { 60: 'opacity-60', 80: 'opacity-80' };
  const hidden = (opacity: 60 | 80) => (shown ? SHOWN : FADED)[opacity];

  function pressDelete() {
    if (deleteArmed) ondelete?.();
    deleteArmed = !deleteArmed;
  }
</script>

<!-- a press here isn't a tap or a swipe on the image under it -->
<div
  class={['flex items-center gap-2 text-lg leading-none', !inline && 'absolute right-2 bottom-2 z-10']}
  role="presentation"
  onpointerdown={(e) => e.stopPropagation()}
>
  {#if favourite !== undefined && onfavourite}
    <button
      class={['transition-opacity', favourite ? 'opacity-100' : ['grayscale', hidden(60)]]}
      title={favourite ? 'Remove from favourites' : 'Add to favourites'}
      onclick={onfavourite}
    >
      💖
    </button>
  {/if}
  {#if ondownload}
    <button class={['transition-opacity', hidden(80)]} title="Download" onclick={ondownload}>💾</button>
  {/if}
  {#if oncopy}
    <button class={['transition-opacity', copied ? 'opacity-100' : hidden(80)]} title="Copy image" onclick={copy}>{copied ? '✅' : '📋'}</button>
  {/if}
  {#if ondelete}
    <button
      class={['transition-opacity', deleteArmed ? 'rounded-md bg-destructive px-1.5 py-0.5 text-sm text-white' : hidden(80)]}
      title="Delete this image"
      onclick={pressDelete}
      onblur={() => (deleteArmed = false)}
    >
      {deleteArmed ? 'Delete?' : '🗑️'}
    </button>
  {/if}
</div>
