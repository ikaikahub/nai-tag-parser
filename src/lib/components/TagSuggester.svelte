<script lang="ts">
  import { untrack } from 'svelte';
  import SelectMenu from './SelectMenu.svelte';
  import { prompt } from '$lib/state/generate.svelte';
  import { RELATED_TAG_SORTS, settings, type RelatedTagSort } from '$lib/state/settings.svelte';
  import { getLastCompletedTag, getTagQuery } from '$lib/tagQuery';
  import { RELATED_TAG_TYPES, suggestRelatedTags, type RelatedTag, type RelatedTagType, type TagCategory } from '$lib/tagSuggestions';

  let { open, selection }: { open: boolean; selection: { start: number; end: number } } = $props();

  const SEARCH_DELAY_MS = 300;
  const TYPE_LABELS: Record<RelatedTagType, string> = {
    general: 'General',
    character: 'Character',
    copyright: 'Copyright',
    artist: 'Artist',
    meta: 'Meta',
  };
  // the same colours dbtagger uses for each tag type
  const TYPE_COLOURS: Record<TagCategory, { button: string; text: string }> = {
    tag: { button: 'btn-success', text: 'text-success' },
    character: { button: 'btn-error', text: 'text-error' },
    copyright: { button: 'btn-info', text: 'text-info' },
    artist: { button: 'btn-warning', text: 'text-warning' },
    meta: { button: 'btn-neutral', text: '' },
  };
  const typeCategory = (type: RelatedTagType): TagCategory => (type === 'general' ? 'tag' : type);
  const SCORE_LABELS: Record<RelatedTagSort, string> = {
    balance: 'Balance',
    focus: 'Focus',
    novelty: 'Novelty',
    common: 'Shared',
    coverage: 'Coverage',
    overlap: 'Overlap',
    affinity: 'Affinity',
    conflict: 'Conflict',
    utility: 'Utility',
  };

  const uid = $props.id();

  let query = $state('');
  let types = $state<RelatedTagType[]>(['general', 'character', 'copyright', 'artist']);
  let results = $state<RelatedTag[]>([]);
  let hasMore = $state(false);
  let loading = $state(false);
  let error = $state('');
  let copiedValue = $state<string | null>(null);
  // bumped by each new search so a slower older one can't overwrite its results
  let searchVersion = 0;

  // starts from the tag the prompt cursor is on, or the one it just finished
  $effect(() => {
    if (!open) return;
    untrack(() => {
      const tag = getTagQuery(prompt.text, selection.start);
      query = tag?.query ?? getLastCompletedTag(prompt.text, selection.start) ?? '';
    });
  });

  async function load(replace: boolean) {
    const version = replace ? ++searchVersion : searchVersion;
    if (!query.trim() || !types.length) {
      results = [];
      hasMore = false;
      return;
    }
    loading = true;
    error = '';
    try {
      const page = await suggestRelatedTags(query, types, settings.relatedTagSort, replace ? 0 : results.length);
      if (version !== searchVersion) return;
      results = replace ? page.items : [...results, ...page.items];
      hasMore = page.hasMore;
    } catch (loadError) {
      if (version !== searchVersion) return;
      error = `Couldn't load related tags: ${loadError instanceof Error ? loadError.message : loadError}`;
    } finally {
      if (version === searchVersion) loading = false;
    }
  }

  $effect(() => {
    void query;
    void types.length;
    void settings.relatedTagSort;
    const timer = setTimeout(() => load(true), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  });

  function toggleType(type: RelatedTagType) {
    types = types.includes(type) ? types.filter((selected) => selected !== type) : [...types, type];
  }

  function formatScore(sort: RelatedTagSort, value: number) {
    if (sort === 'common') return value.toLocaleString();
    // affinity and novelty are lift, how many times more often the tags meet than chance
    if (sort === 'affinity' || sort === 'novelty') return `×${value.toFixed(2)}`;
    return `${(value * 100).toFixed(1)}%`;
  }

  async function copy(tag: RelatedTag) {
    // NovelAI tags use spaces, emoticons like ^_^ keep their underscores
    const text = /[a-z0-9]{2}/i.test(tag.value) ? tag.value.replaceAll('_', ' ') : tag.value;
    await navigator.clipboard.writeText(text);
    copiedValue = tag.value;
    setTimeout(() => {
      if (copiedValue === tag.value) copiedValue = null;
    }, 1500);
  }
</script>

<div class="flex flex-col gap-4 md:flex-row">
  <div class="flex flex-col gap-3 md:w-80 md:shrink-0">
    <label class="flex flex-col gap-1">
      <span class="text-sm">Tag</span>
      <input class="input w-full" bind:value={query} placeholder="1girl" data-autofocus />
    </label>

    <div class="flex flex-col gap-1">
      <span class="text-sm">Types</span>
      <div class="flex flex-wrap gap-1">
        {#each RELATED_TAG_TYPES as type (type)}
          {@const selected = types.includes(type)}
          <button
            class={['btn btn-xs', selected && ['btn-soft', TYPE_COLOURS[typeCategory(type)].button]]}
            aria-pressed={selected}
            onclick={() => toggleType(type)}
          >
            {selected ? '✓ ' : ''}{TYPE_LABELS[type]}
          </button>
        {/each}
      </div>
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-sm">Choose tags</span>
      <SelectMenu bind:value={settings.relatedTagSort} options={RELATED_TAG_SORTS} buttonClass="btn-sm w-full" />
    </div>

    <span class="text-xs opacity-60">Click a tag to copy it. Related tags and stats come from dbtagger's Danbooru data.</span>
  </div>

  <div class="flex min-w-0 flex-1 flex-col gap-1">
    {#if results.length}
      <div class="grid grid-cols-[minmax(0,1fr)_5rem_5.5rem_5rem_1.5rem] gap-2 px-2 text-xs font-semibold opacity-60">
        <span>Tag</span>
        <span class="text-right">Posts</span>
        <span>Type</span>
        <span class="text-right">{SCORE_LABELS[settings.relatedTagSort]}</span>
      </div>
    {/if}

    {#each results as tag, index (tag.value)}
      {@const colour = TYPE_COLOURS[tag.category]}
      <div class="flex items-center rounded-box hover:bg-base-200">
        <button
          class="grid min-w-0 flex-1 cursor-pointer grid-cols-[minmax(0,1fr)_5rem_5.5rem_5rem] items-center gap-2 px-2 py-1 text-left text-sm"
          title="Copy {tag.label}"
          onclick={() => copy(tag)}
        >
          <span class={['truncate', colour.text]}>{copiedValue === tag.value ? '✅ Copied' : tag.label}</span>
          <span class="text-right tabular-nums opacity-70">{tag.postCount.toLocaleString()}</span>
          <span class="opacity-70">{tag.category === 'tag' ? 'general' : tag.category}</span>
          <span class="text-right tabular-nums">{formatScore(settings.relatedTagSort, tag.scores[settings.relatedTagSort])}</span>
        </button>
        <button
          class="btn btn-ghost btn-xs btn-square shrink-0"
          title="Stats"
          popovertarget="stats-{uid}-{index}"
          style:anchor-name="--stats-{uid}-{index}"
        >
          ℹ️
        </button>
        <div
          id="stats-{uid}-{index}"
          popover
          class="dropdown dropdown-end rounded-box bg-base-100 p-3 text-xs shadow"
          style:position-anchor="--stats-{uid}-{index}"
        >
          <div class="grid grid-cols-[auto_auto] gap-x-4 gap-y-1">
            <span class="opacity-60">Shared posts</span><span class="text-right tabular-nums">{tag.sharedPosts.toLocaleString()}</span>
            {#each RELATED_TAG_SORTS.filter((sort) => sort.value !== 'common') as sort (sort.value)}
              <span class="opacity-60">{SCORE_LABELS[sort.value]}</span>
              <span class="text-right tabular-nums">{formatScore(sort.value, tag.scores[sort.value])}</span>
            {/each}
          </div>
        </div>
      </div>
    {:else}
      {#if !loading}
        <p class="text-sm opacity-50">
          {query.trim() ? (types.length ? 'No related tags found.' : 'Pick at least one tag type.') : 'Type a tag to see what goes with it.'}
        </p>
      {/if}
    {/each}

    {#if error}<span class="text-sm text-error">⚠️ {error}</span>{/if}
    {#if loading}<span class="loading loading-spinner self-center"></span>{/if}
    {#if hasMore && !loading}
      <button class="btn btn-sm self-center" onclick={() => load(false)}>Show more</button>
    {/if}
  </div>
</div>
