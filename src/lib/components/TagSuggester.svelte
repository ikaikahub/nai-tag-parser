<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import { Spinner } from '$lib/components/ui/spinner/index.js';
  import { untrack } from 'svelte';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import BaseSidebar from './BaseSidebar.svelte';
  import PromptEditor from './PromptEditor.svelte';
  import SelectMenu from './SelectMenu.svelte';
  import TagTypeToggles from './TagTypeToggles.svelte';
  import { promptPage } from '$lib/state/promptGenerator.svelte';
  import { RELATED_TAG_SORTS, settings, type RelatedTagSort } from '$lib/state/settings.svelte';
  import { suggestRelatedTags, TAG_COLOURS, type RelatedTag, type RelatedTagType } from '$lib/tagSuggestions';

  let { visible, initialQuery }: { visible: boolean; initialQuery: string } = $props();

  const SEARCH_DELAY_MS = 300;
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


  let query = $state(promptPage.suggestQuery);
  let querySelection = $state({ start: 0, end: 0 });
  let types = $state<RelatedTagType[]>($state.snapshot(promptPage.suggestTypes));
  let results = $state<RelatedTag[]>([]);
  let hasMore = $state(false);
  let loading = $state(false);
  let error = $state('');
  let copiedKey = $state<string | null>(null);
  // the sidebar's drawer on phones
  let drawerOpen = $state(false);
  // bumped by each new search so a slower older one can't overwrite its results
  let searchVersion = 0;

  // an empty Tag starts from the given tag the first time it's shown, after that it keeps what was typed
  let prefilled = false;
  $effect(() => {
    if (!visible || prefilled) return;
    prefilled = true;
    untrack(() => !query.trim() && (query = initialQuery));
  });

  // kept between launches with the rest of the Prompts page
  $effect(() => {
    promptPage.suggestQuery = query;
    promptPage.suggestTypes = [...types];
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

<div class="flex h-full">
  <BaseSidebar bind:open={drawerOpen} icon="🔎" title="tag search">
    <div class="flex flex-col gap-1">
      <span class="text-sm">Tag</span>
      <PromptEditor bind:value={query} bind:selection={querySelection} placeholder="1girl" singleTag />
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-sm">Types</span>
      <TagTypeToggles bind:types />
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-sm">Choose tags</span>
      <SelectMenu bind:value={settings.relatedTagSort} options={RELATED_TAG_SORTS} class="w-full" />
    </div>

    <span class="text-xs opacity-60">Click a tag to copy it, or 📋 to copy it with every tag above it. Hover a tag for its stats. Related tags and stats come from dbtagger's Danbooru data.</span>
  </BaseSidebar>

  <section class="flex min-w-0 flex-1 flex-col gap-1 overflow-y-auto p-3 max-md:pb-15">
    {#if results.length}
      <div class="flex gap-1 text-xs font-semibold opacity-60">
        <span class="w-6 shrink-0"></span>
        <div class="grid flex-1 grid-cols-[minmax(0,1fr)_4.5rem_4rem] gap-2 px-2 md:grid-cols-[minmax(0,1fr)_5rem_5.5rem_5rem]">
          <span>Tag</span>
          <span class="text-right">Posts</span>
          <span class="max-md:hidden">Type</span>
          <span class="text-right">{SCORE_LABELS[settings.relatedTagSort]}</span>
        </div>
        <span class="w-13 shrink-0"></span>
      </div>
    {/if}

    {#each results as tag, index (tag.value)}
      {@const upToKey = `up-to:${tag.value}`}
      <div class="flex items-center gap-1 rounded-lg hover:bg-card">
        <Button variant="ghost" size="icon-xs" class="shrink-0"
         
          title="Copy this tag and every tag above it"
          onclick={() => copy(results.slice(0, index + 1).map(promptTag).join(', '), upToKey)}
        >
          {copiedKey === upToKey ? '✅' : '📋'}
        </Button>
        <button
          class="grid min-w-0 flex-1 cursor-pointer grid-cols-[minmax(0,1fr)_4.5rem_4rem] items-center md:grid-cols-[minmax(0,1fr)_5rem_5.5rem_5rem] gap-2 px-2 py-1 text-left text-sm"
          title={statsTooltip(tag)}
          onclick={() => copy(promptTag(tag), tag.value)}
        >
          <span class="truncate" style:color={TAG_COLOURS[tag.category]}>{copiedKey === tag.value ? '✅ Copied' : tag.label}</span>
          <span class="text-right tabular-nums opacity-70">{tag.postCount.toLocaleString()}</span>
          <span class="opacity-70 max-md:hidden">{tag.category === 'tag' ? 'general' : tag.category}</span>
          <span class="text-right tabular-nums">{formatScore(settings.relatedTagSort, tag.scores[settings.relatedTagSort])}</span>
        </button>
        <Button variant="ghost" size="icon-xs" class="shrink-0"
         
          title="Open the Danbooru wiki page"
          onclick={() => openUrl(`https://danbooru.donmai.us/wiki_pages/${encodeURIComponent(tag.value)}`)}
        >
          ↗
        </Button>
        <Button variant="ghost" size="icon-xs" class="shrink-0"
         
          title="Search Gelbooru for this tag"
          onclick={() => openUrl(`https://gelbooru.com/index.php?page=post&s=list&tags=${encodeURIComponent(tag.value)}`)}
        >
          🔎
        </Button>
      </div>
    {:else}
      {#if !loading}
        <p class="text-sm opacity-50">
          {query.trim() ? (types.length ? 'No related tags found.' : 'Pick at least one tag type.') : 'Type a tag to see what goes with it.'}
        </p>
      {/if}
    {/each}

    {#if error}<span class="text-sm text-destructive">⚠️ {error}</span>{/if}
    {#if loading}<Spinner class="size-6 self-center" />{/if}
    {#if hasMore && !loading}
      <Button variant="outline" size="sm" class="self-center" onclick={() => load(false)}>Show more</Button>
    {/if}
  </section>
</div>
