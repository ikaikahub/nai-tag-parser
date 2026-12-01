<script lang="ts">
  import BaseSidebar from '$lib/components/BaseSidebar.svelte';
  import { Switch } from '$lib/components/ui/switch/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import { Spinner } from '$lib/components/ui/spinner/index.js';
  import { page } from '$app/state';
  import GenerationCard from '$lib/components/GenerationCard.svelte';
  import GenerationRow from '$lib/components/GenerationRow.svelte';
  import PromptText from '$lib/components/PromptText.svelte';
  import { getGenerationDetails } from '$lib/db/generations';
  import { toggleFavourite } from '$lib/db/images';
  import { recordSettings, restoreGenerationSettings } from '$lib/generation';
  import type { RestoreMode } from '$lib/state/favourites.svelte';
  import { gallery, galleryFilter, galleryView, refreshHistory, type GalleryItem } from '$lib/state/history.svelte';
  import { buildPrompt } from '$lib/prompt';
  import { groupSameTags, joinTags, parseTags } from '$lib/tags';
  import { usePrompt } from '$lib/state/mainPage.svelte';

  const SEARCH_DELAY_MS = 200;
  // the sidebar's drawer on phones
  let drawerOpen = $state(false);
  const images = gallery.feed;
  const visible = $derived(page.route.id === '/history');

  // every image, newest first, reloaded each time the tab shows so new generations are there. a search or the
  // favourites filter reloads it a moment after it changes
  $effect(() => {
    if (!visible) return;
    void galleryFilter.include;
    void galleryFilter.favourites;
    const timer = setTimeout(gallery.reload, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  });

  // an unfavourited image keeps its card until the list reloads, so a misclick can be undone right there
  async function toggle(image: GalleryItem) {
    await toggleFavourite(image);
    refreshHistory();
  }

  // every way of using an image's prompt also goes to it on the Generate tab
  async function use(image: GalleryItem, mode: RestoreMode) {
    if (mode !== 'text') restoreGenerationSettings((await getGenerationDetails(image.generation_id)).record, mode === 'seed', image.seed);
    // one without an image isn't in the Generate tab's history
    usePrompt(image.prompt_text, image.src ? image.entry_id : null);
  }

  let copiedId = $state<number | null>(null);

  async function copy(image: GalleryItem) {
    await navigator.clipboard.writeText(image.prompt_text);
    copiedId = image.id;
    setTimeout(() => {
      if (copiedId === image.id) copiedId = null;
    }, 1500);
  }

  // what merging compares, the tags that get sent without the markers
  function promptTags(image: GalleryItem) {
    const built = buildPrompt(image.prompt_text);
    return parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
  }

  // each row with the images merged into it, every image on its own unless merging is on
  const rows = $derived(
    galleryView.merge ? groupSameTags(images.items, promptTags) : images.items.map((item) => [{ item, reordered: false }]),
  );

  function loadWhenVisible(sentinel: HTMLElement) {
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && gallery.loadMore());
    observer.observe(sentinel);
    return () => observer.disconnect();
  }
</script>

<!-- a card, or a row with the rows merged into it under it -->
{#snippet entry(image: GalleryItem, reordered: boolean, others: readonly { item: GalleryItem; reordered: boolean }[], nested = false)}
  {#snippet tags()}<PromptText text={image.prompt_text} />{/snippet}
  {@const actions = [
    { label: copiedId === image.id ? '✅ Copied' : '📋 Copy', quiet: true, onclick: () => copy(image) },
    { label: 'Text', title: 'Replaces the prompt, Ctrl+Z brings the old one back', onclick: () => use(image, 'text') },
    { label: 'Text + settings', onclick: () => use(image, 'settings') },
    { label: 'Text + settings + seed', onclick: () => use(image, 'seed') },
  ]}
  {#snippet merged()}
    {#each others as other (other.item.id)}{@render entry(other.item, other.reordered, [], true)}{/each}
  {/snippet}
  {#if galleryView.rows}
    <GenerationRow
      src={image.src || null}
      date={new Date(image.created_at)}
      settings={recordSettings(JSON.parse(image.parameters_json), image.seed)}
      favourite={image.favourite}
      onfavourite={() => toggle(image)}
      {reordered}
      mergedCount={others.length}
      mergedReordered={others.some((other) => other.reordered)}
      merged={others.length ? merged : undefined}
      tags={nested ? undefined : tags}
      {actions}
    />
  {:else}
    <GenerationCard src={image.src || null} size={image} favourite={image.favourite} onfavourite={() => toggle(image)} {tags} {actions} />
  {/if}
{/snippet}

<div class="flex h-full">
  <BaseSidebar bind:open={drawerOpen} icon="🔍" title="filters">
    <label class="flex flex-col gap-1">
      <span class="text-sm">Tags</span>
      <Input
        name="historySearch"
        bind:value={galleryFilter.include}
        placeholder="Separated by commas, hair finds long hair"
      />
    </label>
    <div class="flex items-center justify-between gap-2">
      <span class="text-sm">💖 Favourites only</span>
      <Switch bind:checked={galleryFilter.favourites} aria-label="Favourites only" />
    </div>
    <div class="flex flex-col gap-1">
      <span class="text-sm">View</span>
      <div class="flex gap-1">
        <Button variant={galleryView.rows ? 'outline' : 'default'} size="sm" class="flex-1" onclick={() => (galleryView.rows = false)}>
          ▦ Cards
        </Button>
        <Button variant={galleryView.rows ? 'default' : 'outline'} size="sm" class="flex-1" onclick={() => (galleryView.rows = true)}>
          ☰ Rows
        </Button>
      </div>
    </div>
    {#if galleryView.rows}
      <div class="flex items-center justify-between gap-2" title="Shows images with the same tags in any order as one row">
        <span class="text-sm">🔗 Merge same prompts</span>
        <Switch bind:checked={galleryView.merge} aria-label="Merge same prompts" />
      </div>
    {/if}
  </BaseSidebar>

  <section class="min-w-0 flex-1 overflow-y-auto p-3 max-md:pb-15">
    <div
      class={[
        'gap-3',
        galleryView.rows ? 'flex flex-col' : 'grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] items-start',
      ]}
    >
      {#each rows as [{ item: first }, ...others] (first.id)}
        {@render entry(first, false, others)}
      {:else}
        {#if !images.loading}
          <p class="text-sm opacity-50">
            {galleryFilter.include.trim()
              ? 'No images have all of those tags.'
              : galleryFilter.favourites
                ? 'Press 💖 on an image to keep it here.'
                : 'No generations yet!'}
          </p>
        {/if}
      {/each}
    </div>

    {#if images.loading}
      <Spinner class="size-6 mx-auto mt-3 block" />
    {:else if !images.done}
      <!-- the next page loads as this comes into view -->
      <div class="h-px" {@attach loadWhenVisible}></div>
    {/if}
  </section>
</div>
