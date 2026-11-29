<script lang="ts">
  import { page } from '$app/state';
  import PromptText from '$lib/components/PromptText.svelte';
  import { getGenerationDetails } from '$lib/db/generations';
  import { toggleFavourite } from '$lib/db/images';
  import { restoreGenerationSettings } from '$lib/generation';
  import type { RestoreMode } from '$lib/state/favourites.svelte';
  import { gallery, galleryFilter, refreshHistory, type GalleryItem } from '$lib/state/history.svelte';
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
    usePrompt(image.prompt_text, image.entry_id);
  }

  function loadWhenVisible(sentinel: HTMLElement) {
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && gallery.loadMore());
    observer.observe(sentinel);
    return () => observer.disconnect();
  }
</script>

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
  </div>

  <div class="flex-1 overflow-y-auto p-3 [scrollbar-width:thin]">
    <div class="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] items-start gap-3">
      {#each images.items as image (image.id)}
        <div class="flex min-w-0 flex-col gap-2 rounded-box bg-base-200 p-2">
          <div class="relative">
            <img
              src={image.src}
              alt=""
              loading="lazy"
              width={image.width}
              height={image.height}
              class="h-auto w-full rounded-box"
            />
            <button
              class={['absolute right-2 bottom-2 text-lg leading-none', !image.favourite && 'opacity-60 grayscale']}
              title={image.favourite ? 'Remove from favourites' : 'Add to favourites'}
              onclick={() => toggle(image)}
            >
              💖
            </button>
          </div>
          <div class="max-h-24 overflow-y-auto text-sm leading-6 break-words whitespace-pre-wrap [scrollbar-width:thin]">
            <PromptText text={image.prompt_text} />
          </div>
          <div class="mt-auto flex flex-wrap gap-1">
            <button class="btn btn-xs" title="Replaces the prompt, Ctrl+Z brings the old one back" onclick={() => use(image, 'text')}>
              Text
            </button>
            <button class="btn btn-xs" onclick={() => use(image, 'settings')}>Text + settings</button>
            <button class="btn btn-xs" onclick={() => use(image, 'seed')}>Text + settings + seed</button>
          </div>
        </div>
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
