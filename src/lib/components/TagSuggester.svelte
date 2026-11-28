<script lang="ts">
  import { untrack } from 'svelte';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import SelectMenu from './SelectMenu.svelte';
  import { RELATED_TAG_SORTS, settings, type RelatedTagSort } from '$lib/state/settings.svelte';
  import { RELATED_TAG_TYPES, suggestRelatedTags, type RelatedTag, type RelatedTagType, type TagCategory } from '$lib/tagSuggestions';

  let { visible, initialQuery }: { visible: boolean; initialQuery: string } = $props();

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
    rating: { button: 'btn-neutral', text: '' },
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


  let query = $state('');
  let types = $state<RelatedTagType[]>(['general', 'character', 'copyright', 'artist']);
  let results = $state<RelatedTag[]>([]);
  let hasMore = $state(false);
  let loading = $state(false);
  let error = $state('');
  let copiedKey = $state<string | null>(null);
  // bumped by each new search so a slower older one can't overwrite its results
  let searchVersion = 0;

  // the first time it's shown it starts from the parent's pick, after that it keeps what was typed
  let prefilled = false;
  $effect(() => {
    if (!visible || prefilled) return;
    prefilled = true;
    const startingQuery = untrack(() => initialQuery);
    query = startingQuery;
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

  // NovelAI tags use spaces, emoticons like ^_^ keep their underscores
  const promptTag = (tag: RelatedTag) => (/[a-z0-9]{2}/i.test(tag.value) ? tag.value.replaceAll('_', ' ') : tag.value);

  // which button last copied, so only that one shows the tick
  async function copy(text: string, copied: string) {
    await navigator.clipboard.writeText(text);
    copiedKey = copied;
    setTimeout(() => {
      if (copiedKey === copied) copiedKey = null;
    }, 1500);
  }

  function statsTooltip(tag: RelatedTag) {
    const scores = RELATED_TAG_SORTS.filter((sort) => sort.value !== 'common').map(
      (sort) => `${SCORE_LABELS[sort.value]}: ${formatScore(sort.value, tag.scores[sort.value])}`,
    );
    return [`Copy ${tag.label}`, '', `Shared posts: ${tag.sharedPosts.toLocaleString()}`, ...scores].join('\n');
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

    <span class="text-xs opacity-60">Click a tag to copy it, or 📋 to copy it with every tag above it. Hover a tag for its stats. Related tags and stats come from dbtagger's Danbooru data.</span>
  </div>

  <div class="flex min-w-0 flex-1 flex-col gap-1">
    {#if results.length}
      <div class="flex gap-1 text-xs font-semibold opacity-60">
        <span class="w-6 shrink-0"></span>
        <div class="grid flex-1 grid-cols-[minmax(0,1fr)_5rem_5.5rem_5rem] gap-2 px-2">
          <span>Tag</span>
          <span class="text-right">Posts</span>
          <span>Type</span>
          <span class="text-right">{SCORE_LABELS[settings.relatedTagSort]}</span>
        </div>
        <span class="w-13 shrink-0"></span>
      </div>
    {/if}

    {#each results as tag, index (tag.value)}
      {@const upToKey = `up-to:${tag.value}`}
      <div class="flex items-center gap-1 rounded-box hover:bg-base-200">
        <button
          class="btn btn-ghost btn-xs btn-square shrink-0"
          title="Copy this tag and every tag above it"
          onclick={() => copy(results.slice(0, index + 1).map(promptTag).join(', '), upToKey)}
        >
          {copiedKey === upToKey ? '✅' : '📋'}
        </button>
        <button
          class="grid min-w-0 flex-1 cursor-pointer grid-cols-[minmax(0,1fr)_5rem_5.5rem_5rem] items-center gap-2 px-2 py-1 text-left text-sm"
          title={statsTooltip(tag)}
          onclick={() => copy(promptTag(tag), tag.value)}
        >
          <span class={['truncate', TYPE_COLOURS[tag.category].text]}>{copiedKey === tag.value ? '✅ Copied' : tag.label}</span>
          <span class="text-right tabular-nums opacity-70">{tag.postCount.toLocaleString()}</span>
          <span class="opacity-70">{tag.category === 'tag' ? 'general' : tag.category}</span>
          <span class="text-right tabular-nums">{formatScore(settings.relatedTagSort, tag.scores[settings.relatedTagSort])}</span>
        </button>
        <button
          class="btn btn-ghost btn-xs btn-square shrink-0"
          title="Open the Danbooru wiki page"
          onclick={() => openUrl(`https://danbooru.donmai.us/wiki_pages/${encodeURIComponent(tag.value)}`)}
        >
          ↗
        </button>
        <button
          class="btn btn-ghost btn-xs btn-square shrink-0"
          title="Search Gelbooru for this tag"
          onclick={() => openUrl(`https://gelbooru.com/index.php?page=post&s=list&tags=${encodeURIComponent(tag.value)}`)}
        >
          🔎
        </button>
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
