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
</script>

<script lang="ts">
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
  import { Badge } from '$lib/components/ui/badge/index.js';
  import { buttonVariants } from '$lib/components/ui/button/index.js';
  import type { Snippet } from 'svelte';
  import type { GenerationAction } from './GenerationCard.svelte';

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
  } = $props();

  let expanded = $state(false);

  // tapping anywhere on a merged row that isn't a button opens it
  function toggleFromRow(e: MouseEvent) {
    if (mergedCount && !(e.target as HTMLElement).closest('button, a, [role="button"]')) expanded = !expanded;
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class={['flex items-center gap-3 rounded-lg bg-card p-2 max-md:flex-wrap', mergedCount && 'cursor-pointer']}
  onclick={toggleFromRow}
>
  <!-- as tall as the row and as wide as the image's shape needs, so nothing is cropped -->
  <div class={['relative grid h-16 shrink-0 place-items-center overflow-hidden rounded-md', !src && 'min-w-16 bg-muted']}>
    {#if src}
      <!-- an explicit height, a percentage one doesn't resolve inside the grid and the image overflowed instead -->
      <img {src} alt="" loading="lazy" class="block h-16 w-auto max-w-32 object-contain" />
    {:else if placeholder}
      {@render placeholder()}
    {:else}
      <span class="text-xs opacity-60">No image</span>
    {/if}
    {#if reordered}
      <Badge variant="secondary" class="absolute top-0.5 right-0.5 px-1" title="Same tags in another order">⇄</Badge>
    {/if}
    {#if mergedCount}
      <Badge
        variant="secondary"
        class="absolute right-0.5 bottom-0.5"
        title={mergedReordered ? 'Prompts with the same tags, some in another order. Tap to show them' : 'Prompts with the same tags. Tap to show them'}
      >
        +{mergedCount}{mergedReordered ? ' ⇄' : ''}
      </Badge>
    {/if}
  </div>
  <div class="flex min-w-0 flex-1 flex-col">
    {#if tags}<div class="line-clamp-2 text-sm leading-6 break-words">{@render tags()}</div>{/if}
    {#if settings}<span class="truncate text-xs opacity-60" title={settings}>{settings}</span>{/if}
  </div>
  <span class="shrink-0 text-xs opacity-60" title={date.toLocaleString()}>{relativeDate(date)}</span>
  {#if favourite !== null && onfavourite}
    <button
      class={['shrink-0 text-lg leading-none', !favourite && 'opacity-60 grayscale']}
      title={favourite ? 'Remove from favourites' : 'Add to favourites'}
      onclick={onfavourite}
    >
      💖
    </button>
  {/if}
  <DropdownMenu.Root>
    <DropdownMenu.Trigger class={[buttonVariants({ variant: 'outline', size: 'sm' }), 'shrink-0 max-md:ml-auto']}>Use ▾</DropdownMenu.Trigger>
    <DropdownMenu.Content align="end" class="min-w-44">
      {#each actions as action (action.label)}
        <DropdownMenu.Item disabled={action.disabled} title={action.title} onSelect={action.onclick}>{action.label}</DropdownMenu.Item>
      {/each}
    </DropdownMenu.Content>
  </DropdownMenu.Root>
</div>
{#if expanded && merged}
  <div class="-mt-1 flex flex-col gap-2 border-l-2 border-border pl-3">{@render merged()}</div>
{/if}
