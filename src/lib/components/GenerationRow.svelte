<script lang="ts" module>
  const UNITS = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ] as const;
  const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

  // like "3 hours ago", in the largest unit it has a whole one of
  function relativeDate(date: Date) {
    const seconds = (date.getTime() - Date.now()) / 1000;
    const [unit, unitSeconds] = UNITS.find(([, unitSeconds]) => Math.abs(seconds) >= unitSeconds) ?? [];
    return unit ? relativeFormat.format(Math.round(seconds / unitSeconds), unit) : 'just now';
  }

  // the table's column widths, which its header uses too so the columns line up. the settings fill what's left, and
  // phones only show the thumbnail and date columns, with the rest on one line between them
  export const TABLE_COLUMNS = {
    thumbnail: 'w-24',
    tags: 'w-20',
    size: 'w-24',
    prompts: 'w-20',
    date: 'w-28',
    actions: 'w-28',
  } as const;
</script>

<script lang="ts">
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
  import { Badge } from '$lib/components/ui/badge/index.js';
  import { buttonVariants } from '$lib/components/ui/button/index.js';
  import type { Snippet } from 'svelte';
  import type { GenerationAction } from './GenerationCard.svelte';
  import ImageIcons from './ImageIcons.svelte';
  import ImageMenu from './ImageMenu.svelte';
  import { longPress } from '$lib/state/gallerySelection.svelte';

  let {
    src,
    date,
    settings,
    favourite = null,
    onfavourite,
    placeholder,
    tags,
    actions,
    reordered = false,
    mergedCount = 0,
    mergedReordered = false,
    merged,
    table = false,
    sizeLabel = '',
    promptCount = 0,
    tagCount = 0,
    tagList = '',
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
    date: Date;
    // what it ran with, like the model, size and steps
    settings: string | null;
    favourite?: 0 | 1 | null;
    onfavourite?: () => void;
    // shown in place of the thumbnail while there's none
    placeholder?: Snippet;
    // left out on a row merged into another, which already shows them
    tags?: Snippet;
    // the ways of using it, in a menu behind the Use button
    actions: readonly GenerationAction[];
    // a merged row whose tags come in another order than the row it's merged into
    reordered?: boolean;
    // how many others share its tags, and whether any of them has them in another order
    mergedCount?: number;
    mergedReordered?: boolean;
    // their rows, shown under this one once it's expanded
    merged?: Snippet;
    // lays it out in the table's columns, with its size and how many generations its prompt has
    table?: boolean;
    sizeLabel?: string;
    promptCount?: number;
    // a table shows how many tags there are, with the tags themselves as the tooltip
    tagCount?: number;
    tagList?: string;
    // clicking the thumbnail opens it in a viewer, or picks it while picking
    onopen?: (event: MouseEvent) => void;
    // picking entries, with the circle, Ctrl or Shift click, or a long press on phones
    selected?: boolean;
    // the right click menu on the image
    menu?: readonly GenerationAction[];
    selecting?: boolean;
    onselect?: (event: MouseEvent) => void;
    onlongpress?: () => void;
    ondownload?: () => Promise<boolean>;
    oncopy?: () => Promise<void>;
    ondelete?: () => void;
  } = $props();

  let expanded = $state(false);
  const mergedTitle = $derived(
    mergedReordered ? 'Prompts with the same tags, some in another order. Tap to show them' : 'Prompts with the same tags. Tap to show them',
  );

  // tapping anywhere on a merged row that isn't a button opens it
  function toggleFromRow(e: MouseEvent) {
    if (mergedCount && !(e.target as HTMLElement).closest('button, a, [role="button"]')) expanded = !expanded;
  }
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

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class={['group flex items-center gap-3 rounded-lg bg-card p-2 transition-colors hover:bg-muted/50 pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]', !table && 'max-md:flex-wrap', mergedCount && 'cursor-pointer', selected && 'ring-2 ring-primary']}
  onclick={toggleFromRow}
  {@attach longPress(() => onlongpress?.())}
>
  <div class="relative shrink-0">
    <!-- as tall as the row and as wide as the image's shape needs, so nothing is cropped. a table keeps the column
         the same width and centres it -->
    <ImageMenu actions={menu} mouseOnly>
    <svelte:element
      this={onopen ? 'button' : 'div'}
      class={[
        'relative grid h-16 shrink-0 place-items-center overflow-hidden rounded-md',
        table && TABLE_COLUMNS.thumbnail,
        !src && ['bg-muted', !table && 'min-w-16'],
        onopen && (selecting ? 'cursor-pointer' : 'cursor-zoom-in'),
      ]}
      title={onopen ? (selecting ? (selected ? 'Deselect' : 'Select') : 'Open') : undefined}
      onclick={onopen}
    >
      {#if src}
        <!-- an explicit height, a percentage one doesn't resolve inside the grid and the image overflowed instead -->
        <img {src} alt="" draggable="false" loading="lazy" class="block h-16 w-auto max-w-32 rounded-md object-contain" />
      {:else if placeholder}
        {@render placeholder()}
      {:else}
        <span class="text-xs opacity-60">No image</span>
      {/if}
      {#if reordered}
        <Badge variant="secondary" class="absolute top-0.5 right-0.5 px-1" title="Same tags in another order">⇄</Badge>
      {/if}
      {#if mergedCount && !table}
        <Badge variant="secondary" class="absolute right-0.5 bottom-0.5" title={mergedTitle}>
          +{mergedCount}{mergedReordered ? ' ⇄' : ''}
        </Badge>
      {/if}
    </svelte:element>
    </ImageMenu>
    {@render selectCircle()}
  </div>
  {#if table}
    {@const tagLabel = `${tagCount} tag${tagCount === 1 ? '' : 's'}`}
    <span class="min-w-0 flex-1 truncate text-sm" title={settings}>
      <span class="md:hidden" title={tagList}>{tagLabel} · </span>{settings}<span class="md:hidden"> · {sizeLabel}</span>
    </span>
    <span class={['shrink-0 cursor-help text-xs tabular-nums opacity-60 max-md:hidden', TABLE_COLUMNS.tags]} title={tagList}>{tagLabel}</span>
    <span class={['shrink-0 text-xs tabular-nums opacity-60 max-md:hidden', TABLE_COLUMNS.size]}>{sizeLabel}</span>
    <span class={['shrink-0 text-xs tabular-nums max-md:hidden', TABLE_COLUMNS.prompts]} title={mergedCount ? mergedTitle : undefined}>
      ×{promptCount}{mergedCount ? ` ${expanded ? '▴' : '▾'}` : ''}{mergedReordered ? ' ⇄' : ''}
    </span>
  {:else}
    <div class="flex min-w-0 flex-1 flex-col">
      {#if tags}<div class="line-clamp-2 text-sm leading-6 break-words">{@render tags()}</div>{/if}
      {#if settings}<span class="truncate text-xs opacity-60" title={settings}>{settings}</span>{/if}
    </div>
  {/if}
  <span class={['shrink-0 text-xs opacity-60', table && TABLE_COLUMNS.date]} title={date.toLocaleString()}>{relativeDate(date)}</span>
  <div class={['flex shrink-0 items-center justify-end gap-2', table && TABLE_COLUMNS.actions, !table && 'max-md:ml-auto']}>
    <ImageIcons inline shown favourite={favourite ?? undefined} {onfavourite} {ondownload} {oncopy} {ondelete} />
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>Use ▾</DropdownMenu.Trigger>
      <DropdownMenu.Content align="end" class="min-w-44">
        {#each actions as action (action.label)}
          <DropdownMenu.Item disabled={action.disabled} title={action.title} onSelect={action.onclick}>{action.label}</DropdownMenu.Item>
        {/each}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </div>
</div>
{#if expanded && merged}
  <div class="-mt-1 flex flex-col gap-2 border-l-2 border-border pl-3">{@render merged()}</div>
{/if}
