<script lang="ts">
  import { GALLERY_SORTS, type GallerySort } from '$lib/db/images';
  import PromptGenerator from '$lib/components/PromptGenerator.svelte';
  import CandidateTags from '$lib/components/CandidateTags.svelte';
  import * as Popover from '$lib/components/ui/popover/index.js';
  import ToggleButton from '$lib/components/ToggleButton.svelte';
  import { Input } from '$lib/components/ui/input/index.js';
  import { Slider } from '$lib/components/ui/slider/index.js';
  import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
  import { Spinner } from '$lib/components/ui/spinner/index.js';
  import { page } from '$app/state';
  import GenerationCard from '$lib/components/GenerationCard.svelte';
  import GenerationRow, { TABLE_COLUMNS } from '$lib/components/GenerationRow.svelte';
  import PromptText from '$lib/components/PromptText.svelte';
  import { getGenerationDetails } from '$lib/db/generations';
  import { deleteImageRows, selectedImages, setFavourite, toggleFavourite } from '$lib/db/images';
  import { estimateSetupSeconds, recordSettings, restoreGenerationSettings, runGeneration, withRecordLoras } from '$lib/generation';
  import type { RestoreMode } from '$lib/state/favourites.svelte';
  import { deleteImages, gallery, galleryDirty, galleryFilter, galleryQuery, galleryTarget, galleryView, refreshHistory, sortGalleryBy, type GalleryItem } from '$lib/state/history.svelte';
  import { allPicked, clearSelection, currentSelection, isSelected, selectAll, selectedCount, selectRange, toggleMany } from '$lib/state/gallerySelection.svelte';
  import ImageViewer from '$lib/components/ImageViewer.svelte';
  import { copyImage, saveImage } from '$lib/images';
  import { referenceActions } from '$lib/components/ImageMenu.svelte';
  import { tick, untrack } from 'svelte';
  import { fade } from 'svelte/transition';
  import { ANIMATION_MS } from '$lib/theme';
  import { buildPrompt } from '$lib/prompt';
  import { groupSameTags, joinTags, parseTags, tagKey } from '$lib/tags';
  import { tagCategories, type TagCategory } from '$lib/tagSuggestions';
  import { SvelteMap } from 'svelte/reactivity';
  import { usePrompt } from '$lib/state/mainPage.svelte';
  import { candidateActions, previewProgress, promptPage, type CandidateTag } from '$lib/state/promptGenerator.svelte';
  import { GenerationProgress } from '$lib/state/generationTimes.svelte';
  import { generationSettings, setupFor } from '$lib/state/generate.svelte';
  import { comfyModel } from '$lib/comfy';
  import { anyComfyServerReachable, comfyUnavailable, handleUnreachable } from '$lib/state/comfy.svelte';
  import { settings } from '$lib/state/settings.svelte';

  const SEARCH_DELAY_MS = 200;
  const images = gallery.feed;
  const visible = $derived(page.route.id === '/history');

  // reloads only when filters/sort change, or on first visit / when a new generation arrived while away
  let filtersInitial = true;
  $effect(() => {
    void galleryFilter.include;
    void galleryFilter.exclude;
    void galleryFilter.favourites;
    void galleryView.sortBy;
    void galleryView.sortDescending;
    if (filtersInitial) {
      filtersInitial = false;
      return;
    }
    // a selection made under other filters would pick different images
    untrack(clearSelection);
    const timer = setTimeout(() => {
      galleryDirty.value = false;
      gallery.reload();
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    if (!visible) return;
    if (!images.items.length && !images.loading && !images.done) {
      galleryDirty.value = false;
      untrack(gallery.reload);
    } else if (galleryDirty.value) {
      galleryDirty.value = false;
      untrack(gallery.refresh);
    }
  });

  // an unfavourited image keeps its card until the list reloads, so a misclick can be undone right there
  async function toggle(image: GalleryItem) {
    await toggleFavourite(image);
    refreshHistory();
  }

  // every way of using an image's prompt also goes to it on the Generate tab
  async function use(image: GalleryItem, mode: RestoreMode) {
    const record = mode === 'text' ? null : (await getGenerationDetails(image.generation_id)).record;
    // one without an image isn't in the Generate tab's history. the prompt goes in first, since it picks the LoRAs
    await usePrompt(record ? withRecordLoras(record, image.prompt_text) : image.prompt_text, image.src ? image.entry_id : null);
    if (record) restoreGenerationSettings(record, mode === 'seed', image.seed);
  }

  // ticks while previews run, for their progress
  const localPreviewProgress = new SvelteMap<number, GenerationProgress>();
  let previewError = $state('');
  let now = $state(performance.now());
  $effect(() => {
    if (!previewProgress.size && !localPreviewProgress.size) return;
    const timer = setInterval(() => (now = performance.now()), 100);
    return () => clearInterval(timer);
  });

  const progressFor = (image: GalleryItem) =>
    (image.candidate_id !== null ? previewProgress.get(image.candidate_id) : undefined) ?? localPreviewProgress.get(image.id);

  async function generateItemPreview(image: GalleryItem) {
    if (image.candidate_id !== null) {
      candidateActions.generatePreview?.(image.candidate_id);
      return;
    }
    if (localPreviewProgress.has(image.id)) return;
    const setup = promptPage.previewSetup ?? setupFor(generationSettings.model);
    const size = promptPage.previewSize ?? { ...generationSettings.size };
    if (comfyModel(setup.model) && !(await anyComfyServerReachable())) {
      comfyUnavailable.open = true;
      return;
    }
    const progress = new GenerationProgress(estimateSetupSeconds(setup, size, 1), setup.params.steps);
    progress.start(performance.now());
    localPreviewProgress.set(image.id, progress);
    previewError = '';
    try {
      const result = await runGeneration(
        { onstage: progress.onstage, onprogress: progress.onprogress },
        { promptText: image.prompt_text, size, samples: 1, setup },
      );
      if (image.favourite && result.images[0]) await setFavourite(result.images[0].id, true);
      await deleteImageRows([image.id]);
      await Promise.all([gallery.refresh(), refreshHistory()]);
    } catch (error) {
      if (!handleUnreachable(error)) previewError = `Preview failed: ${error instanceof Error ? error.message : error}`;
    } finally {
      localPreviewProgress.delete(image.id);
    }
  }

  const download = (image: GalleryItem) => saveImage(image.relative_path, image.relative_path.split('/').pop() ?? 'image.png');

  let copiedId = $state<number | null>(null);

  async function copy(image: GalleryItem) {
    await navigator.clipboard.writeText(image.prompt_text);
    copiedId = image.id;
    setTimeout(() => {
      if (copiedId === image.id) copiedId = null;
    }, 1500);
  }

  // the ways of using an image, as its buttons or context menu
  const actionsFor = (image: GalleryItem) => [
    ...(!image.src && !progressFor(image)
      ? [{ label: '🖼️ Gen. preview', title: 'Uses the preview settings showing now', quiet: true, onclick: () => generateItemPreview(image) }]
      : []),
    { label: copiedId === image.id ? '✅ Copied' : '📋 Copy', quiet: true, onclick: () => copy(image) },
    { label: 'Text', title: 'Replaces the prompt, Ctrl+Z brings the old one back', onclick: () => use(image, 'text') },
    { label: 'Text + settings', onclick: () => use(image, 'settings') },
    { label: 'Text + settings + seed', onclick: () => use(image, 'seed') },
  ];

  const menuFor = (image: GalleryItem) => [
    ...actionsFor(image),
    ...(image.src ? [{ label: '🖼️ Copy image', onclick: () => copyImage(image.relative_path) }, ...referenceActions(image.relative_path)] : []),
  ];

  const candidateTagCache = new WeakMap<GalleryItem, CandidateTag[]>();
  function parsedCandidateTags(image: GalleryItem) {
    let parsed = candidateTagCache.get(image);
    if (!parsed) {
      parsed = JSON.parse(image.candidate_tags!) as CandidateTag[];
      candidateTagCache.set(image, parsed);
    }
    return parsed;
  }

  const settingsCache = new WeakMap<GalleryItem, string>();
  function formattedSettings(image: GalleryItem) {
    let label = settingsCache.get(image);
    if (label === undefined) {
      label = recordSettings(JSON.parse(image.parameters_json), image.seed);
      settingsCache.set(image, label);
    }
    return label;
  }

  // Danbooru's categories for the tags of entries that aren't TIPO candidates, looked up as pages load, so they're
  // coloured the same way
  const tagCategoryMap = new SvelteMap<string, TagCategory>();
  const scannedTagItems = new WeakSet<GalleryItem>();
  $effect(() => {
    const unknown = images.items
      .filter((item) => item.candidate_tags === null && !scannedTagItems.has(item))
      .flatMap((item) => {
        scannedTagItems.add(item);
        return promptTags(item);
      })
      .map((tag) => tag.replace(/[{}[\]]|-?[\d.]+::|::/g, '').trim())
      .filter((tag) => tag && !untrack(() => tagCategoryMap.has(tagKey(tag))));
    if (!unknown.length) return;
    tagCategories(unknown).then((found) => {
      for (const [key, category] of found) tagCategoryMap.set(key, category);
    });
  });

  // what merging compares, the tags that get sent without the markers
  function promptTags(image: GalleryItem) {
    const built = buildPrompt(image.prompt_text);
    return parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
  }

  // each row with the images merged into it, every image on its own unless merging is on
  const rows = $derived(
    galleryView.merge ? groupSameTags(images.items, promptTags) : images.items.map((item) => [{ item, reordered: false }]),
  );

  const selecting = $derived(selectedCount() > 0);

  // the list's scrolling part, and whether it's far enough down for the button back to the top
  let list = $state<HTMLElement>();
  // the selection bar and toolbar's height, which the table's header sits under
  let stickyHeight = $state(0);
  let scrolledAway = $state(false);

  // a click opens the viewer, unless it's picking: Shift picks everything from the last pick, Ctrl picks one, and
  // once anything is picked every click does. a merged row's images go together
  function pick(event: MouseEvent, image: GalleryItem, ids: readonly number[]) {
    if (event.shiftKey) selectRange(image.id);
    else if (event.ctrlKey || event.metaKey || selecting) toggleMany(ids);
    else viewerId = image.id;
  }

  let deleteSelectionArmed = $state(false);

  async function deleteSelection() {
    if (!deleteSelectionArmed) {
      deleteSelectionArmed = true;
      return;
    }
    deleteSelectionArmed = false;
    await deleteImages(currentSelection());
    clearSelection();
  }

  // favourites them all, or takes it away when every one already is
  async function favouriteSelection() {
    const picked = await selectedImages(currentSelection(), galleryQuery());
    const loaded = images.items.filter((item) => picked.some((each) => each.id === item.id));
    const favourite = !loaded.every((item) => item.favourite);
    for (const { id } of picked) await setFavourite(id, favourite);
    gallery.refresh();
    refreshHistory();
  }

  function onkeydown(e: KeyboardEvent) {
    if (visible && e.key === 'Escape' && selecting && viewerId === null && !e.defaultPrevented) clearSelection();
  }

  // the image open in the viewer, found by id so it stays put while more pages load
  let viewerId = $state<number | null>(null);
  const listed = $derived(rows.flat().map(({ item }) => item));
  const viewerIndex = $derived(listed.findIndex((item) => item.id === viewerId));
  const viewerImage = $derived(listed[viewerIndex]);
  const viewerRowIndex = $derived(rows.findIndex((row) => row.some(({ item }) => item.id === viewerId)));
  const viewerRow = $derived(rows[viewerRowIndex]);

  // steps through every listed image in order, merged ones included, loading the next page at the end
  async function stepViewer(direction: 1 | -1) {
    let next = listed[viewerIndex + direction];
    if (!next && direction === 1 && !images.done) {
      await gallery.loadMore();
      next = listed[viewerIndex + direction];
    }
    if (next) viewerId = next.id;
  }

  async function stepViewerPrompt(direction: 1 | -1) {
    let next = rows[viewerRowIndex + direction];
    if (!next && direction === 1 && !images.done) {
      await gallery.loadMore();
      next = rows[viewerRowIndex + direction];
    }
    if (next) viewerId = next[0].item.id;
  }

  // the next image takes its place, or the one before when it was the last
  async function deleteViewerImage() {
    const image = viewerImage;
    if (!image) return;
    viewerId = (listed[viewerIndex + 1] ?? listed[viewerIndex - 1])?.id ?? null;
    await deleteImages({ all: false, ids: [image.id] });
  }

  // a merged image is shown by its row, which is listed under the first image of its prompt
  let highlightedId = $state<number | null>(null);
  const HIGHLIGHT_MS = 1500;

  async function goToViewerImage() {
    const rowId = viewerRow?.[0].item.id;
    viewerId = null;
    if (rowId !== undefined) await scrollToRow(rowId);
  }

  async function scrollToRow(rowId: number) {
    await tick();
    document.querySelector(`[data-image="${rowId}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    highlightedId = rowId;
    setTimeout(() => highlightedId === rowId && (highlightedId = null), HIGHLIGHT_MS);
  }

  // an image picked elsewhere can be far down, so pages load until it shows up. it waits out the reload that showing
  // the tab starts
  async function showImage(imageId: number) {
    viewerId = null;
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    await wait(SEARCH_DELAY_MS * 2);
    for (let attempt = 0; attempt < 500 && !images.items.some((item) => item.id === imageId); attempt++) {
      if (images.loading) await wait(50);
      else if (images.done) return;
      else await gallery.loadMore();
    }
    const row = rows.find((each) => each.some(({ item }) => item.id === imageId));
    if (row) await scrollToRow(row[0].item.id);
  }

  $effect(() => {
    const imageId = galleryTarget.imageId;
    if (!visible || imageId === null) return;
    galleryTarget.imageId = null;
    untrack(() => showImage(imageId));
  });

  const filtered = $derived(!!galleryFilter.include.trim() || !!galleryFilter.exclude.trim());

  let gridWidth = $state(0);
  const autoColumns = (width: number) => Math.max(1, Math.min(6, Math.round(width / 260)));
  const effectiveColumns = $derived(galleryView.columns ?? autoColumns(gridWidth || 960));

  $effect(() => {
    if (galleryView.columns === null && gridWidth > 0) galleryView.columns = autoColumns(gridWidth);
  });

  // shortest-column-first masonry so newest entries stay near the top and infinite scroll never reshuffles earlier cards
  const masonryColumns = $derived.by(() => {
    const columns: (typeof rows)[number][][] = Array.from({ length: effectiveColumns }, () => []);
    const heights = new Array<number>(effectiveColumns).fill(0);
    for (const row of rows) {
      let shortest = 0;
      for (let index = 1; index < effectiveColumns; index++) {
        if (heights[index] < heights[shortest]) shortest = index;
      }
      columns[shortest].push(row);
      const first = row[0].item;
      const aspectHeight = first.src && first.width && first.height ? first.height / first.width : 0.45;
      heights[shortest] += aspectHeight + 0.12;
    }
    return columns;
  });

  // the active sort's direction, after its label
  const sortArrow = (column: GallerySort) => (galleryView.sortBy === column ? (galleryView.sortDescending ? ' ↓' : ' ↑') : '');

  function loadWhenVisible(sentinel: HTMLElement) {
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && gallery.loadMore());
    observer.observe(sentinel);
    return () => observer.disconnect();
  }
</script>

<svelte:window {onkeydown} />

<!-- a card, or a row with the rows merged into it under it -->
{#snippet entry(image: GalleryItem, reordered: boolean, others: readonly { item: GalleryItem; reordered: boolean }[], nested = false)}
  {@const ids = [image.id, ...others.map(({ item }) => item.id)]}
  {#snippet tags()}
    {#if image.candidate_tags !== null}
      <CandidateTags
        tags={parsedCandidateTags(image)}
        text={image.candidate_text}
        appended={image.prompt_text !== image.candidate_text}
      />
    {:else}
      <PromptText text={image.prompt_text} categories={tagCategoryMap} />
    {/if}
  {/snippet}
  {@const progress = progressFor(image)}
  <!-- a preview being made shows its progress where the image will be -->
  {#snippet placeholder()}
    {#if progress}
      {@const status = progress.status(now)}
      {@const done = progress.fraction(now)}
      <div class="flex flex-col items-center gap-2 px-2 text-center text-sm opacity-70">
        <Spinner class={galleryView.rows ? '' : 'size-6'} />
        {#if status && !galleryView.rows}<span>{status}</span>{/if}
      </div>
      {#if done != null}
        <span class="absolute bottom-0 left-0 h-1 bg-primary/60 transition-[width] duration-100 ease-linear" style:width="{done * 100}%"></span>
      {/if}
    {:else}
      <span class={['opacity-60', galleryView.rows ? 'text-xs' : 'text-sm']}>No image</span>
    {/if}
  {/snippet}
  {@const actions = actionsFor(image)}
  {@const menu = menuFor(image)}
  {#snippet merged()}
    {#each others as other (other.item.id)}{@render entry(other.item, other.reordered, [], true)}{/each}
  {/snippet}
  {#if galleryView.rows}
    <GenerationRow
      onopen={(event) => pick(event, image, ids)}
      {menu}
      selected={isSelected(image.id)}
      {selecting}
      onselect={(event) => (event.shiftKey ? selectRange(image.id) : toggleMany(ids))}
      onlongpress={() => toggleMany(ids)}
      ondownload={image.src ? () => download(image) : undefined}
      oncopy={image.src ? () => copyImage(image.relative_path) : undefined}
      ondelete={() => deleteImages({ all: false, ids: [image.id] })}
      {placeholder}
      src={image.src || null}
      date={new Date(image.created_at)}
      settings={formattedSettings(image)}
      favourite={image.favourite}
      onfavourite={() => toggle(image)}
      {reordered}
      mergedCount={others.length}
      mergedReordered={others.some((other) => other.reordered)}
      merged={others.length ? merged : undefined}
      tags={nested ? undefined : tags}
      table
      sizeLabel="{image.width}×{image.height}"
      promptCount={image.prompt_count}
      tagCount={image.tag_count}
      tagList={image.prompt_text}
      {actions}
    />
  {:else}
    <GenerationCard
      onopen={(event) => pick(event, image, ids)}
      {menu}
      selected={isSelected(image.id)}
      {selecting}
      onselect={(event) => (event.shiftKey ? selectRange(image.id) : toggleMany(ids))}
      onlongpress={() => toggleMany(ids)}
      ondownload={image.src ? () => download(image) : undefined}
      oncopy={image.src ? () => copyImage(image.relative_path) : undefined}
      ondelete={() => deleteImages({ all: false, ids: [image.id] })}
      {placeholder}
      src={image.src || null}
      size={image}
      favourite={image.favourite}
      onfavourite={() => toggle(image)}
      {tags}
      onpreview={!image.src && !progress ? () => generateItemPreview(image) : undefined}
    />
  {/if}
{/snippet}

<div class="flex h-full">
  <PromptGenerator {visible} />

  <!-- the viewer covers the content next to the sidebar, outside the scrolling part so it stays in place -->
  <div class="relative min-w-0 flex-1">
    <section
      bind:this={list}
      class={['isolate h-full overflow-y-auto pb-3 max-md:pb-15', galleryView.rows ? 'px-3' : 'px-1.5']}
      onscroll={(e) => (scrolledAway = e.currentTarget.scrollTop > e.currentTarget.clientHeight / 2)}
    >
      <!-- the selection bar and the toolbar stay at the top while the list scrolls, the table's header goes under them -->
      <div bind:clientHeight={stickyHeight} class={['sticky top-0 z-20 mb-2 border-b border-border/60 bg-background/85 backdrop-blur-md', galleryView.rows ? '-mx-3' : '-mx-1.5']}>
      {#if selecting}
        <!-- what can be done with the picked images -->
        <div class="flex items-center gap-2 border-b bg-card px-3 py-2">
          <Button variant="ghost" size="icon-sm" title="Clear the selection (Esc)" onclick={clearSelection}>✕</Button>
          <span class="text-sm">{selectedCount()} selected</span>
          {#if allPicked()}
            <Button variant="outline" size="sm" onclick={clearSelection}>Deselect all</Button>
          {:else}
            <Button variant="outline" size="sm" title="Every image the filters show" onclick={selectAll}>Select all</Button>
          {/if}
          <div class="ml-auto flex gap-1">
            <Button variant="ghost" size="sm" title="Favourite them" onclick={favouriteSelection}>💖</Button>
            <Button
              variant={deleteSelectionArmed ? 'destructive' : 'ghost'}
              size="sm"
              title="Delete them"
              onclick={deleteSelection}
              onblur={() => (deleteSelectionArmed = false)}
            >
              {deleteSelectionArmed ? `Delete ${selectedCount()}?` : '🗑️'}
            </Button>
          </div>
        </div>
      {/if}
    <!-- the list's filters, sort and view, the first two open as small panels -->
    <!-- the left padding clears the sidebar's ◀ tab -->
    <div class="flex flex-wrap items-center gap-1 px-3 py-2.5 md:pl-8">
      <Popover.Root>
        <Popover.Trigger class={buttonVariants({ variant: filtered ? 'secondary' : 'outline', size: 'sm' })}>
          🔍 Filter{filtered ? ' ·' : ''} ▾
        </Popover.Trigger>
        <Popover.Content align="start" class="flex w-80 flex-col gap-1">
          <span class="text-sm">Tags</span>
          <div class="flex gap-1">
            <Input name="galleryInclude" title="Include, parts of tags work too" bind:value={galleryFilter.include} placeholder="Include" />
            <Input name="galleryExclude" title="Exclude, parts of tags work too" bind:value={galleryFilter.exclude} placeholder="Exclude" />
          </div>
          <span class="text-xs opacity-60">Separated by commas, hair finds long hair</span>
        </Popover.Content>
      </Popover.Root>
      {#if filtered}
        <Button
          variant="ghost"
          size="icon-sm"
          title="Clear tag filters"
          onclick={() => {
            galleryFilter.include = '';
            galleryFilter.exclude = '';
          }}
        >
          ✕
        </Button>
      {/if}
      <Popover.Root>
        <Popover.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
          ↕ {GALLERY_SORTS.find((option) => option.value === galleryView.sortBy)?.label}{sortArrow(galleryView.sortBy)} ▾
        </Popover.Trigger>
        <Popover.Content align="start" class="flex w-auto flex-col gap-1 p-1">
          {#each GALLERY_SORTS as option (option.value)}
            <Button
              variant={galleryView.sortBy === option.value ? 'secondary' : 'ghost'}
              size="sm"
              class="justify-start"
              title={galleryView.sortBy === option.value ? 'Flip the order' : undefined}
              onclick={() => sortGalleryBy(option.value)}
            >
              {option.label}{sortArrow(option.value)}
            </Button>
          {/each}
        </Popover.Content>
      </Popover.Root>
      <ToggleButton bind:checked={galleryFilter.favourites} title="Favourites only">💖</ToggleButton>
      <div class="ml-auto flex gap-1">
        {#if galleryView.rows}
          <ToggleButton bind:checked={galleryView.merge} title="Shows images with the same tags in any order as one row">🔗 Merge</ToggleButton>
        {:else}
          <div class="flex items-center gap-2 px-1.5" title="Number of columns">
            <Slider
              type="single"
              class="w-24"
              min={1}
              max={6}
              step={1}
              value={effectiveColumns}
              onValueChange={(value) => (galleryView.columns = value)}
            />
            <span class="w-10 text-xs tabular-nums text-muted-foreground">{effectiveColumns} col{effectiveColumns === 1 ? '' : 's'}</span>
          </div>
        {/if}
        <!-- shows the view it switches to -->
        <Button
          variant="outline"
          size="sm"
          onclick={() => {
            galleryView.rows = !galleryView.rows;
            if (galleryView.rows) gallery.refresh();
          }}
        >
          {galleryView.rows ? '▦ Cards' : '☰ Rows'}
        </Button>
      </div>
    </div>
      </div>

      {#if previewError}
        <div class="mb-2 flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/15 px-3 py-2 text-sm text-destructive">
          <span>{previewError}</span>
          <button type="button" class="cursor-pointer opacity-70 hover:opacity-100" title="Dismiss" onclick={() => (previewError = '')}>✕</button>
        </div>
      {/if}

      {#if galleryView.rows}
        <div class="flex flex-col gap-1.5">
          {#if rows.length}
            <!-- the same columns as the rows, clicking a sortable one sorts by it and clicking it again flips the order -->
            <div
              class="sticky z-10 -mt-2 flex items-center gap-3 border-b bg-background px-2 pt-1 pb-2 text-sm max-md:hidden"
              style:top="{stickyHeight}px"
            >
              {#snippet heading(label: string, width: string, column?: GallerySort)}
                {#if column}
                  <!-- the column keeps its width, the button inside is only as wide as its label -->
                  <div class={['shrink-0', width]}>
                    <Button
                      variant={galleryView.sortBy === column ? 'secondary' : 'ghost'}
                      size="sm"
                      class="-ml-2.5"
                      title={galleryView.sortBy === column ? 'Flip the order' : `Sort by ${label.toLowerCase()}`}
                      onclick={() => sortGalleryBy(column)}
                    >
                      {label}<span class={['opacity-60', galleryView.sortBy !== column && 'invisible']}>{galleryView.sortDescending ? '↓' : '↑'}</span>
                    </Button>
                  </div>
                {:else}
                  <span class={['shrink-0 font-medium opacity-60', width]}>{label}</span>
                {/if}
              {/snippet}
              {@render heading('', TABLE_COLUMNS.thumbnail)}
              {@render heading('Settings', 'min-w-0 flex-1', 'settings')}
              {@render heading('Tags', TABLE_COLUMNS.tags, 'tags')}
              {@render heading('Size', TABLE_COLUMNS.size, 'size')}
              {@render heading('Images', TABLE_COLUMNS.prompts, 'prompts')}
              {@render heading('Date', TABLE_COLUMNS.date, 'date')}
              {@render heading('', TABLE_COLUMNS.actions)}
            </div>
          {/if}
          {#each rows as [{ item: first }, ...others] (first.id)}
            <!-- Go to in the viewer finds the row by this and briefly rings it -->
            <div data-image={first.id} class={['min-w-0 rounded-lg transition-shadow', highlightedId === first.id && 'ring-2 ring-primary']}>
              {@render entry(first, false, others)}
            </div>
          {/each}
        </div>
      {:else}
        <div bind:clientWidth={gridWidth}>
          {#if rows.length}
            <div class="flex items-start gap-1.5">
              {#each masonryColumns as column, columnIndex (columnIndex)}
                <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                  {#each column as [{ item: first }, ...others] (first.id)}
                    <div data-image={first.id} class={['min-w-0 transition-shadow', highlightedId === first.id && 'ring-2 ring-primary']}>
                      {@render entry(first, false, others)}
                    </div>
                  {/each}
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/if}

      {#if !rows.length && !images.loading}
        <p class="py-8 text-center text-sm opacity-50">
          {galleryFilter.include.trim() || galleryFilter.exclude.trim()
            ? 'No images match those tags.'
            : galleryFilter.favourites
              ? 'Press 💖 on an image to keep it here.'
              : 'No generations yet!'}
        </p>
      {/if}

      {#if images.loading}
        <Spinner class="size-6 mx-auto mt-3 block" />
      {:else if !images.done}
        <!-- the next page loads as this comes into view -->
        <div class="h-px" {@attach loadWhenVisible}></div>
      {/if}
    </section>
    <!-- the same as the Generate page's way back to the newest -->
    {#if scrolledAway}
      <div class="absolute left-1/2 z-30 -translate-x-1/2" style:top="{stickyHeight + 8}px" transition:fade={{ duration: ANIMATION_MS }}>
        <Button variant="outline" size="sm" onclick={() => list?.scrollTo({ top: 0, behavior: 'smooth' })}>⬆️ Top</Button>
      </div>
    {/if}
    {#if viewerImage && visible}
      <ImageViewer
        src={viewerImage.src || null}
        size={viewerImage}
        favourite={viewerImage.favourite}
        position="{viewerIndex + 1} / {listed.length}{images.done ? '' : '+'}"
        promptPosition={viewerRow && viewerRow.length > 1
          ? `${viewerRow.findIndex(({ item }) => item.id === viewerId) + 1} / ${viewerRow.length}`
          : null}
        onclose={() => (viewerId = null)}
        onstep={stepViewer}
        onstepprompt={stepViewerPrompt}
        onfavourite={() => toggle(viewerImage)}
        ondownload={() => download(viewerImage)}
      oncopy={() => copyImage(viewerImage.relative_path)}
        ondelete={deleteViewerImage}
        menu={menuFor(viewerImage) ?? []}
      ongoto={goToViewerImage}
      />
    {/if}
  </div>
</div>
