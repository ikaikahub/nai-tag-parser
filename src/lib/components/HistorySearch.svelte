<script lang="ts">
  import { tick } from 'svelte';
  import Modal from './Modal.svelte';
  import PromptText from './PromptText.svelte';
  import { searchGenerations, type SearchResult } from '$lib/db/generations';
  import { imageUrl } from '$lib/images';
  import { parseTags } from '$lib/tags';
  import type { RestoreMode } from '$lib/state/favourites.svelte';

  let {
    open = $bindable(),
    onuse,
    ongoto,
  }: {
    open: boolean;
    onuse: (text: string, generationId: number, mode: RestoreMode) => void;
    ongoto: (entryId: number) => void;
  } = $props();

  const PAGE_SIZE = 30;
  const SEARCH_DELAY_MS = 200;

  let query = $state('');
  let results = $state<(SearchResult & { src: string })[]>([]);
  let hasMore = $state(false);
  let loading = $state(false);
  let copiedId = $state<number | null>(null);
  // bumped by each new search so a slower older one can't overwrite its results
  let searchVersion = 0;

  async function load(replace: boolean) {
    const version = replace ? ++searchVersion : searchVersion;
    loading = true;
    try {
      const rows = await searchGenerations(parseTags(query), replace ? 0 : results.length, PAGE_SIZE);
      const withSrc = await Promise.all(rows.map(async (row) => ({ ...row, src: await imageUrl(row.relative_path) })));
      if (version !== searchVersion) return;
      results = replace ? withSrc : [...results, ...withSrc];
      hasMore = rows.length === PAGE_SIZE;
    } finally {
      if (version === searchVersion) loading = false;
    }
  }

  // searches as you type, and again each time the screen opens so new generations show up
  $effect(() => {
    if (!open) return;
    void query;
    const timer = setTimeout(() => load(true), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  });

  async function copy(result: SearchResult) {
    await navigator.clipboard.writeText(result.prompt_text);
    copiedId = result.id;
    setTimeout(() => {
      if (copiedId === result.id) copiedId = null;
    }, 1500);
  }

  // the dialog has to close first so focus and scrolling go back to the page
  async function closeThen(action: () => void) {
    open = false;
    await tick();
    action();
  }
</script>

<Modal bind:open title="🔍 Search history" class="w-[calc(100vw-2rem)] max-w-none">
  <div class="flex flex-col gap-3">
    <input
      class="input w-full"
      bind:value={query}
      placeholder="Tags separated by commas, parts of tags work too (hair finds long hair)"
      data-autofocus
    />

    <div class="grid gap-3 lg:grid-cols-2">
      {#each results as result (result.id)}
        <div class="flex min-w-0 gap-3 rounded-box bg-base-200 p-2">
          <img
            src={result.src}
            alt=""
            loading="lazy"
            width={result.width}
            height={result.height}
            class="h-32 w-auto shrink-0 rounded-box object-contain"
          />
          <div class="flex min-w-0 flex-1 flex-col gap-2">
            <div class="max-h-32 overflow-y-auto text-sm leading-6 break-words whitespace-pre-wrap [scrollbar-width:thin]">
              <PromptText text={result.prompt_text} />
            </div>
            <div class="mt-auto flex flex-wrap justify-end gap-2">
              <button class="btn btn-ghost btn-xs" onclick={() => copy(result)}>
                {copiedId === result.id ? '✅ Copied' : '📋 Copy'}
              </button>
              <button
                class="btn btn-xs"
                title="Replaces the prompt, Ctrl+Z brings the old one back"
                onclick={() => closeThen(() => onuse(result.prompt_text, result.id, 'text'))}
              >
                Text
              </button>
              <button class="btn btn-xs" onclick={() => closeThen(() => onuse(result.prompt_text, result.id, 'settings'))}>
                Text + settings
              </button>
              <button class="btn btn-xs" onclick={() => closeThen(() => onuse(result.prompt_text, result.id, 'seed'))}>
                Text + settings + seed
              </button>
              <button class="btn btn-xs" onclick={() => closeThen(() => ongoto(result.entry_id))}>Go to image</button>
            </div>
          </div>
        </div>
      {:else}
        {#if !loading}<p class="text-sm opacity-50">No generations have all of those tags.</p>{/if}
      {/each}
    </div>

    {#if hasMore}
      <button class="btn btn-sm self-center" disabled={loading} onclick={() => load(false)}>Show more</button>
    {/if}
  </div>
</Modal>
