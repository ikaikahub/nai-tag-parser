<script lang="ts">
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import PromptText from '$lib/components/PromptText.svelte';
  import { getGenerationDetails } from '$lib/db/generations';
  import { toggleFavourite } from '$lib/db/images';
  import { restoreGenerationSettings } from '$lib/generation';
  import type { RestoreMode } from '$lib/state/favourites.svelte';
  import { prompt } from '$lib/state/generate.svelte';
  import { gallery, galleryFilter, refreshHistory, resetGalleryFilter, type GalleryItem } from '$lib/state/history.svelte';

  const favourites = gallery.feed;

  onMount(() => {
    resetGalleryFilter();
    galleryFilter.favourites = true;
    gallery.reload();
  });

  // an unfavourited image keeps its card until the page is left, so a misclick can be undone right there
  async function toggle(image: GalleryItem) {
    await toggleFavourite(image);
    refreshHistory();
  }

  // the prompt editor isn't on this page, so the text goes straight into the saved prompt
  async function use(image: GalleryItem, mode: RestoreMode) {
    prompt.text = image.prompt_text;
    if (mode !== 'text') restoreGenerationSettings((await getGenerationDetails(image.generation_id)).record, mode === 'seed', image.seed);
    goto('/');
  }
</script>

<div class="flex h-full flex-col">
  <div class="flex items-center gap-2 border-b border-base-300 p-2">
    <button class="btn btn-ghost btn-sm" onclick={() => goto('/')}>← Back</button>
    <h1 class="font-semibold">💖 Favourites</h1>
  </div>

  <div class="flex-1 overflow-y-auto p-3 [scrollbar-width:thin]">
    <div class="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
      {#each favourites.items as image (image.id)}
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
            <button class="btn btn-xs" onclick={() => use(image, 'text')}>Text</button>
            <button class="btn btn-xs" onclick={() => use(image, 'settings')}>Text + settings</button>
            <button class="btn btn-xs" onclick={() => use(image, 'seed')}>Text + settings + seed</button>
            <button class="btn btn-xs" onclick={() => goto(`/?entry=${image.entry_id}`)}>Go to image</button>
          </div>
        </div>
      {:else}
        {#if !favourites.loading}<p class="text-sm opacity-50">Press 💖 on an image to keep it here.</p>{/if}
      {/each}
    </div>

    {#if favourites.loading}
      <span class="loading loading-spinner mx-auto mt-3 block"></span>
    {:else if !favourites.done}
      <button class="btn btn-sm mx-auto mt-3 block" onclick={gallery.loadMore}>Show more</button>
    {/if}
  </div>
</div>
