<script lang="ts">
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
  {#snippet actions()}
    <button class="btn btn-ghost btn-xs" onclick={() => copy(image)}>
      {copiedId === image.id ? '✅ Copied' : '📋 Copy'}
    </button>
    <button class="btn btn-xs" title="Replaces the prompt, Ctrl+Z brings the old one back" onclick={() => use(image, 'text')}>Text</button>
    <button class="btn btn-xs" onclick={() => use(image, 'settings')}>Text + settings</button>
    <button class="btn btn-xs" onclick={() => use(image, 'seed')}>Text + settings + seed</button>
  {/snippet}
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

<div class="flex h-full flex-col">
  <div class="flex flex-wrap items-center gap-2 border-b border-base-300 p-2">
    <input
      class="input input-sm min-w-48 flex-1"
      name="historySearch"
      bind:value={galleryFilter.include}
      placeholder="Tags separated by commas, parts of tags work too (hair finds long hair)"
    />
    <button
      class={['btn btn-sm', galleryFilter.favourites && 'btn-primary']}
      aria-pressed={galleryFilter.favourites}
      onclick={() => (galleryFilter.favourites = !galleryFilter.favourites)}
    >
      💖 Favourites only
    </button>
    {#if galleryView.rows}
      <button
        class={['btn btn-sm', galleryView.merge && 'btn-primary']}
        aria-pressed={galleryView.merge}
        title="Shows images with the same tags in any order as one row"
        onclick={() => (galleryView.merge = !galleryView.merge)}
      >
        🔗 Merge same prompts
      </button>
    {/if}
    <button class="btn btn-sm" onclick={() => (galleryView.rows = !galleryView.rows)}>
      {galleryView.rows ? '▦ Cards' : '☰ Rows'}
    </button>
  </div>

  <div class="flex-1 overflow-y-auto p-3 [scrollbar-width:thin]">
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
      <span class="loading loading-spinner mx-auto mt-3 block"></span>
    {:else if !images.done}
      <!-- the next page loads as this comes into view -->
      <div class="h-px" {@attach loadWhenVisible}></div>
    {/if}
  </div>
</div>
