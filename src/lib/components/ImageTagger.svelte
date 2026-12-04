<script lang="ts">
  import { getCurrentWebview } from '@tauri-apps/api/webview';
  import { writeText } from '@tauri-apps/plugin-clipboard-manager';
  import BaseSidebar from './BaseSidebar.svelte';
  import ToggleButton from './ToggleButton.svelte';
  import * as Popover from '$lib/components/ui/popover/index.js';
  import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  import { Checkbox } from '$lib/components/ui/checkbox/index.js';
  import { toast } from 'svelte-sonner';
  import { candidateActions, type CandidateTag } from '$lib/state/promptGenerator.svelte';
  import { Progress } from '$lib/components/ui/progress/index.js';
  import { Slider } from '$lib/components/ui/slider/index.js';
  import { Spinner } from '$lib/components/ui/spinner/index.js';
  import {
    checkTaggerDownloads,
    deleteTagger,
    downloadTagger,
    fetchLinkedImage,
    readDroppedFile,
    runTagger,
    TAGGER_MODELS,
    taggerDownloads,
    taggerPage,
    type TaggerModel,
    type TagScore,
  } from '$lib/state/tagger.svelte';
  import { TAG_COLOURS, type TagCategory } from '$lib/tagSuggestions';

  let { visible }: { visible: boolean } = $props();

  const CATEGORIES: readonly { value: TagCategory; label: string }[] = [
    { value: 'tag', label: 'General' },
    { value: 'character', label: 'Character' },
    { value: 'copyright', label: 'Copyright' },
    { value: 'artist', label: 'Artist' },
    { value: 'meta', label: 'Meta' },
    { value: 'rating', label: 'Rating' },
  ];
  const COPIED_MS = 1500;
  // ONNX Runtime isn't built for phones yet
  // iPadOS calls itself a Mac, the touch screen gives it away
  const onPhone = /Android|iPhone|iPad/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  // the sidebar's drawer on phones
  let drawerOpen = $state(false);
  let image = $state<Uint8Array<ArrayBuffer> | null>(null);
  let preview = $state<string | null>(null);
  let fileInput = $state<HTMLInputElement>();
  // a post link typed or pasted in, fetched by Rust since the sites don't allow the page to
  let link = $state('');
  let fetching = $state(false);
  let linkError = $state('');

  async function openLink(url: string) {
    fetching = true;
    linkError = '';
    try {
      useImage(await fetchLinkedImage(url));
      link = '';
    } catch (error) {
      linkError = String(error);
    } finally {
      fetching = false;
    }
  }
  // each model's tags for the image showing, or why it failed
  let results = $state<Partial<Record<TaggerModel, { tags: TagScore[]; seconds: number } | { error: string }>>>({});
  let running = $state<TaggerModel | null>(null);
  let copiedKey = $state<string | null>(null);
  let deleteArmed = $state<TaggerModel | null>(null);
  let downloadErrors = $state<Partial<Record<TaggerModel, string>>>({});

  function startDownload(model: TaggerModel) {
    delete downloadErrors[model];
    downloadTagger(model).catch((error) => (downloadErrors[model] = String(error)));
  }

  $effect(() => {
    if (visible) checkTaggerDownloads();
  });

  const downloadedModels = $derived(TAGGER_MODELS.filter(({ value }) => taggerDownloads[value].downloaded));
  const shownModels = $derived(downloadedModels.filter(({ value }) => taggerPage.models.includes(value)));

  function toggleModel(model: TaggerModel) {
    taggerPage.models = taggerPage.models.includes(model) ? taggerPage.models.filter((each) => each !== model) : [...taggerPage.models, model];
  }

  // each model's tags above the threshold, without rating tags, for an image each made with the gallery's preview
  // settings. the gallery shows them coming in, where its cancel button stops them
  const tagLists = $derived(
    shownModels.flatMap(({ value }) => {
      const result = results[value];
      if (!result || !('tags' in result)) return [];
      const list = shownTags(result.tags)
        .filter((tag) => tag.category !== 'rating')
        .map((tag): CandidateTag => ({ value: plainName(tag), category: tag.category, generated: true }));
      return list.length ? [list] : [];
    }),
  );

  async function generate() {
    if (!candidateActions.generateFromTags) return;
    await candidateActions.generateFromTags(tagLists);
    toast.success('Generations started in gallery');
  }

  function useImage(bytes: Uint8Array<ArrayBuffer>) {
    if (preview) URL.revokeObjectURL(preview);
    image = bytes;
    preview = URL.createObjectURL(new Blob([bytes]));
    results = {};
  }

  $effect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  });

  // a new image, model or comparison runs every model showing that hasn't tagged this image yet, one at a time
  $effect(() => {
    const current = image;
    const models = shownModels.map(({ value }) => value).filter((model) => !(model in results));
    if (!current || !models.length || running) return;
    (async () => {
      for (const model of models) {
        running = model;
        const startedAt = performance.now();
        try {
          const tags = await runTagger(model, current);
          if (image === current) results[model] = { tags, seconds: (performance.now() - startedAt) / 1000 };
        } catch (error) {
          if (image === current) results[model] = { error: String(error) };
        }
      }
      running = null;
    })();
  });

  async function pickFile(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    if (file) useImage(new Uint8Array(await file.arrayBuffer()));
    e.currentTarget.value = '';
  }

  // an image pasted anywhere while the tab shows, unless it's going into a field
  function onpaste(e: ClipboardEvent) {
    if (!visible || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const file = [...(e.clipboardData?.files ?? [])].find((each) => each.type.startsWith('image/'));
    const text = e.clipboardData?.getData('text').trim() ?? '';
    if (file) {
      e.preventDefault();
      file.arrayBuffer().then((buffer) => useImage(new Uint8Array(buffer)));
    } else if (/^https?:\/\//.test(text)) {
      e.preventDefault();
      openLink(text);
    }
  }

  // Tauri takes files dropped on the window before the page sees them, so they come as paths
  $effect(() => {
    if (!visible) return;
    const listening = getCurrentWebview().onDragDropEvent(async (event) => {
      if (event.payload.type !== 'drop' || !event.payload.paths[0]) return;
      useImage(await readDroppedFile(event.payload.paths[0]));
    });
    return () => void listening.then((unlisten) => unlisten());
  });

  // tags use spaces, emoticons like ^_^ keep their underscores
  const plainName = (tag: TagScore) => (/[a-z0-9]{2}/i.test(tag.name) ? tag.name.replaceAll('_', ' ') : tag.name);
  const label = (tag: TagScore) => (tag.category === 'artist' ? `@${plainName(tag)}` : plainName(tag));
  const shownTags = (tags: TagScore[]) =>
    tags.filter((tag) => tag.score >= taggerPage.threshold && taggerPage.categories.includes(tag.category));

  async function copy(text: string, key: string) {
    await writeText(text);
    copiedKey = key;
    setTimeout(() => copiedKey === key && (copiedKey = null), COPIED_MS);
  }

  function toggleCategory(category: TagCategory) {
    taggerPage.categories = taggerPage.categories.includes(category)
      ? taggerPage.categories.filter((each) => each !== category)
      : [...taggerPage.categories, category];
  }

  function pressDelete(model: TaggerModel) {
    if (deleteArmed !== model) {
      deleteArmed = model;
      return;
    }
    deleteArmed = null;
    delete results[model];
    deleteTagger(model).catch((error) => (downloadErrors[model] = String(error)));
  }
</script>

<svelte:window {onpaste} />

<div class="flex h-full">
  <BaseSidebar bind:open={drawerOpen} icon="🏷️" title="image">
    <input bind:this={fileInput} type="file" accept="image/*" class="hidden" onchange={pickFile} />
    <button
      class={[
        'grid w-full place-items-center overflow-hidden rounded-lg border border-dashed border-foreground/30 bg-background hover:border-foreground/60',
        !preview && 'aspect-square',
      ]}
      title="Choose an image"
      onclick={() => fileInput?.click()}
    >
      {#if preview}
        <!-- its own shape, not fitted into a square, so none of it is cut off -->
        <img src={preview} alt="" class="block h-auto max-h-[60vh] w-full object-contain" />
      {:else}
        <span class="px-4 text-center text-sm opacity-60">Drop, paste or click to choose an image, or paste a post link</span>
      {/if}
    </button>
    <form
      class="flex gap-1"
      onsubmit={(e) => {
        e.preventDefault();
        if (link.trim()) openLink(link);
      }}
    >
      <Input name="taggerLink" placeholder="Danbooru, Gelbooru or Pixiv link" bind:value={link} />
      <Button type="submit" variant="outline" size="sm" class="h-9" disabled={fetching || !link.trim()} title="Fetch the image">
        {#if fetching}<Spinner />{:else}↵{/if}
      </Button>
    </form>
    {#if linkError}<span class="text-xs text-destructive">⚠️ {linkError}</span>{/if}

    <div class="flex flex-col gap-2">
      <span class="text-sm">Models</span>
      {#if onPhone}
        <span class="text-xs opacity-60">The image taggers only run on desktop for now</span>
      {/if}
      {#each TAGGER_MODELS as model (model.value)}
        {@const download = taggerDownloads[model.value]}
        <div class="flex flex-col gap-1 rounded-lg border p-2 text-sm">
          <div class="flex items-center gap-2">
            <span class="min-w-0 flex-1 truncate">{model.label}</span>
            {#if download.downloaded}
              <Button variant={deleteArmed === model.value ? 'destructive' : 'ghost'} size="xs" title="Delete its download" onclick={() => pressDelete(model.value)}>
                {deleteArmed === model.value ? 'Delete?' : '🗑️'}
              </Button>
            {:else if download.downloaded === false && !download.progress}
              <Button variant="outline" size="xs" disabled={onPhone} onclick={() => startDownload(model.value)}>⬇️ {model.size}</Button>
            {/if}
          </div>
          {#if downloadErrors[model.value]}<span class="text-xs text-destructive">⚠️ {downloadErrors[model.value]}</span>{/if}
          {#if download.progress}
            <Progress value={download.progress.total ? download.progress.downloaded : null} max={download.progress.total ?? 100} />
            <span class="text-xs opacity-60">
              {Math.round(download.progress.downloaded / 1e6)}{download.progress.total ? ` / ${Math.round(download.progress.total / 1e6)}` : ''} MB
            </span>
          {/if}
        </div>
      {/each}
    </div>
    {#snippet footer()}
      <Button
        disabled={!tagLists.length || !candidateActions.generateFromTags}
        title="An image for each model's tags with the gallery's preview settings"
        onclick={generate}
      >
        Generate {tagLists.length || ''}
      </Button>
    {/snippet}
  </BaseSidebar>

  <section class="isolate flex min-w-0 flex-1 flex-col overflow-y-auto px-3 pb-3 max-md:pb-15">
    <!-- which model, how sure a tag has to be, and which kinds show, like the gallery's toolbar -->
    <div class="sticky top-0 z-10 -mx-3 mb-3 flex flex-wrap items-center gap-1 bg-background px-3 py-3 md:pl-8">
      <Popover.Root>
        <Popover.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
          🤖 {taggerPage.models.length === 1
            ? TAGGER_MODELS.find((model) => model.value === taggerPage.models[0])?.label
            : `${taggerPage.models.length} models`} ▾
        </Popover.Trigger>
        <Popover.Content align="start" class="flex w-auto flex-col gap-1 p-2">
          {#each TAGGER_MODELS as model (model.value)}
            <label class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
              <Checkbox checked={taggerPage.models.includes(model.value)} onCheckedChange={() => toggleModel(model.value)} />
              {model.label}{taggerDownloads[model.value].downloaded ? '' : ' (not downloaded)'}
            </label>
          {/each}
        </Popover.Content>
      </Popover.Root>
      <Popover.Root>
        <Popover.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
          🎚️ {Math.round(taggerPage.threshold * 100)}% ▾
        </Popover.Trigger>
        <Popover.Content align="start" class="flex w-64 flex-col gap-2">
          <span class="text-sm">Shows tags the model is at least this sure of</span>
          <Slider type="single" min={0.05} max={0.95} step={0.01} bind:value={taggerPage.threshold} />
        </Popover.Content>
      </Popover.Root>
      <Popover.Root>
        <Popover.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>🗂️ Categories ▾</Popover.Trigger>
        <Popover.Content align="start" class="flex w-auto flex-col gap-1 p-1">
          {#each CATEGORIES as category (category.value)}
            <Button
              variant={taggerPage.categories.includes(category.value) ? 'secondary' : 'ghost'}
              size="sm"
              class="justify-start"
              style="color: {TAG_COLOURS[category.value] ?? 'inherit'}"
              onclick={() => toggleCategory(category.value)}
            >
              {taggerPage.categories.includes(category.value) ? '✓ ' : ''}{category.label}
            </Button>
          {/each}
        </Popover.Content>
      </Popover.Root>
    </div>

    {#if !image}
      <p class="m-auto text-sm opacity-60">Drop, paste or choose an image, or paste a Danbooru, Gelbooru or Pixiv link to tag it</p>
    {:else if !shownModels.length}
      <p class="m-auto text-sm opacity-60">Download a model in the sidebar to tag the image</p>
    {:else}
      <!-- a column per model when comparing -->
      <div class="grid gap-3" style:grid-template-columns="repeat({shownModels.length}, minmax(12rem, 1fr))">
        {#each shownModels as model (model.value)}
          {@const result = results[model.value]}
          <div class="flex min-w-0 flex-col gap-1">
            <div class="flex items-center gap-2">
              <span class="min-w-0 flex-1 truncate text-sm font-semibold">{model.label}</span>
              {#if result && 'tags' in result}
                <span class="text-xs tabular-nums opacity-60">{result.seconds.toFixed(1)}s</span>
                <Button variant="outline" size="xs" onclick={() => copy(shownTags(result.tags).map(label).join(', '), `all:${model.value}`)}>
                  {copiedKey === `all:${model.value}` ? '✅ Copied' : '📋 Copy all'}
                </Button>
              {/if}
            </div>
            {#if !result}
              <Spinner class="mt-4 size-6 self-center" />
              <span class="self-center text-xs opacity-60">{running === model.value ? 'Tagging…' : 'Waiting…'}</span>
            {:else if 'error' in result}
              <span class="text-sm break-words text-destructive">⚠️ {result.error}</span>
            {:else}
              {#each shownTags(result.tags) as tag (tag.name)}
                {@const key = `${model.value}:${tag.name}`}
                <!-- the bar behind each tag shows how sure the model is -->
                <button
                  class="relative flex items-center gap-2 overflow-hidden rounded-md px-2 py-1 text-left text-sm hover:bg-card"
                  title="Copy this tag"
                  onclick={() => copy(label(tag), key)}
                >
                  <span class="absolute inset-y-0 left-0 bg-muted/60" style:width="{tag.score * 100}%"></span>
                  <span class="relative min-w-0 flex-1 truncate" style:color={TAG_COLOURS[tag.category]}>
                    {copiedKey === key ? '✅ Copied' : label(tag)}
                  </span>
                  <span class="relative text-xs tabular-nums opacity-60">{Math.round(tag.score * 100)}%</span>
                </button>
              {:else}
                <span class="text-sm opacity-60">Nothing above the threshold</span>
              {/each}
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </section>
</div>
