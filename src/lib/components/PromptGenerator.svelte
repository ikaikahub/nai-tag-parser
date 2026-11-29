<script lang="ts">
  import { Channel, invoke } from '@tauri-apps/api/core';
  import { tick, untrack } from 'svelte';
  import Modal from './Modal.svelte';
  import PromptText from './PromptText.svelte';
  import ResolutionPicker from './ResolutionPicker.svelte';
  import SelectMenu from './SelectMenu.svelte';
  import TagSuggester from './TagSuggester.svelte';
  import { animaModel } from '$lib/comfy';
  import { runGeneration } from '$lib/generation';
  import { imageUrl } from '$lib/images';
  import { RESOLUTIONS, type Orientation, type Resolution } from '$lib/presets';
  import { buildPrompt } from '$lib/prompt';
  import { getLastCompletedTag, getTagQuery } from '$lib/tagQuery';
  import { refreshAccount } from '$lib/state/account.svelte';
  import { generationSettings, prompt } from '$lib/state/generate.svelte';
  import { refreshHistory } from '$lib/state/history.svelte';
  import { settings, TIPO_MODELS } from '$lib/state/settings.svelte';
  import { formatTags, joinTags, parseTags } from '$lib/tags';

  let { open = $bindable(), onapply }: { open: boolean; onapply: (text: string) => void } = $props();

  const MODES = [
    { id: 'generate', label: 'Generate prompt' },
    { id: 'suggest', label: 'Suggest tags' },
  ] as const;

  let mode = $state<(typeof MODES)[number]['id']>('generate');
  let tagsField = $state<HTMLTextAreaElement>();
  let suggestQuery = $state('');

  // Suggest tags starts from the tag next to the cursor in the Tags box, or the last tag when it's not on screen
  function tagNearCursor() {
    const cursor = tagsField?.selectionStart ?? tags.length;
    return getTagQuery(tags, cursor)?.query ?? getLastCompletedTag(tags, cursor) ?? '';
  }

  function switchMode(next: (typeof MODES)[number]['id']) {
    if (next === 'suggest') suggestQuery = tagNearCursor();
    mode = next;
  }

  const RATINGS = [
    { value: 'general', label: 'General' },
    { value: 'sensitive', label: 'Sensitive' },
    { value: 'nsfw', label: 'NSFW' },
    { value: 'explicit', label: 'Explicit' },
  ] as const;
  const LENGTHS = [
    { value: 'very_short', label: 'Very short' },
    { value: 'short', label: 'Short' },
    { value: 'long', label: 'Long' },
    { value: 'very_long', label: 'Very long' },
  ] as const;
  // previews are quick checks of each candidate, so only the fast models are offered
  const PREVIEW_MODELS = [
    { value: 'none', label: 'None', model: null, effort: 'high' },
    { value: 'novelai', label: 'NovelAI V5 Medium', model: 'nai-diffusion-5-full', effort: 'medium' },
    { value: 'anima', label: 'Anima Turbo', model: 'anima-turbo', effort: 'high' },
  ] as const;

  type Candidate = {
    readonly id: number;
    readonly text: string;
    // only candidates made while a preview model was picked get one
    preview: {
      readonly size: Resolution;
      readonly model: string;
      readonly effort: 'high' | 'medium';
      src: string | null;
      failed: boolean;
    } | null;
    // preview cards show the prompt on one line until it's expanded
    expanded: boolean;
  };

  let tags = $state('');
  let rating = $state<(typeof RATINGS)[number]['value']>('general');
  let characters = $state('');
  let copyrights = $state('');
  let artist = $state('');
  // the previews' size, its aspect ratio also tells TIPO the shape of the picture
  let previewSize = $state<Resolution>({ ...RESOLUTIONS.Small.portrait! });
  let length = $state<(typeof LENGTHS)[number]['value']>('long');
  let count = $state(4);
  let seed = $state<number | null>(null);
  let previewChoice = $state<(typeof PREVIEW_MODELS)[number]['value']>('none');

  // null while checking, so the download prompt doesn't flash before the answer
  let downloaded = $state<boolean | null>(null);
  let download = $state<{ downloaded: number; total: number | null } | null>(null);
  let generating = $state(false);
  let error = $state('');
  let candidates = $state<Candidate[]>([]);
  let copiedId = $state<number | null>(null);
  let nextId = 0;
  // batches wait for the previous one's previews, NovelAI only takes one request at a time
  let previewQueue = Promise.resolve();

  const modelLabel = $derived(TIPO_MODELS.find((model) => model.value === settings.tipoModel)?.label ?? settings.tipoModel);

  // the first time the window opens it starts from the current prompt and image size, after that it keeps what was left
  let prefilled = false;
  $effect(() => {
    if (!open) return;
    untrack(() => {
      error = '';
      if (prefilled) return;
      prefilled = true;
      const built = buildPrompt(prompt.text);
      tags = formatTags(parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt))));
      // previews start small for speed, in the same shape as the main image
      const { width, height } = generationSettings.size;
      const orientation: Orientation = width > height ? 'landscape' : width < height ? 'portrait' : 'square';
      previewSize = { ...RESOLUTIONS.Small[orientation]! };
      suggestQuery = tagNearCursor();
    });
  });

  $effect(() => {
    if (!open) return;
    const model = settings.tipoModel;
    downloaded = null;
    invoke<boolean>('tipo_model_downloaded', { model }).then((isDownloaded) => {
      if (model === settings.tipoModel) downloaded = isDownloaded;
    });
  });

  async function downloadModel() {
    error = '';
    download = { downloaded: 0, total: null };
    const onProgress = new Channel<{ downloaded: number; total: number | null }>((progress) => (download = progress));
    try {
      await invoke('tipo_download_model', { model: settings.tipoModel, onProgress });
      downloaded = true;
    } catch (downloadError) {
      error = `Download failed: ${downloadError}`;
    } finally {
      download = null;
    }
  }

  const splitList = (text: string) =>
    text
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

  // the same layout KGen's apply_tipo_prompt builds when expanding tags
  function tipoPrompt() {
    const meta = [
      ['rating', rating],
      ['artist', artist],
      ['characters', characters],
      ['copyrights', copyrights],
      ['aspect_ratio', (previewSize.width / previewSize.height).toFixed(1)],
    ];
    const lines = meta.filter(([, value]) => value.trim()).map(([key, value]) => `${key}: ${value.trim()}`);
    return [...lines, `target: <|${length}|>`, `tag: ${tags.trim()}`].join('\n');
  }

  // the first output line continues the tag list, later lines are the model's guesses like "characters: ..."
  function toPromptText(output: string) {
    const [continuation, ...lines] = output.split('\n');
    const field = (key: string) => lines.find((line) => line.startsWith(`${key}:`))?.slice(key.length + 1) ?? '';
    const unique = (items: string[]) => [...new Set(items)];

    const artists = unique([...splitList(artist), ...splitList(field('artist'))]);
    const baseTags = unique([
      ...splitList(tags),
      ...splitList(continuation),
      ...splitList(copyrights),
      ...splitList(field('copyrights')),
      // NovelAI only reads artist tags with this prefix
      ...artists.map((name) => `artist:${name}`),
    ]);
    const characterBlocks = unique([...splitList(characters), ...splitList(field('characters'))]).map((name) => `/c ${name}`);
    return [formatTags(baseTags), ...characterBlocks].join('\n\n');
  }

  // one request per image keeps each one free on NovelAI Opus, and the batch shows as one entry in history.
  // NovelAI only takes one request at a time so its previews go one by one. ComfyUI queues them itself, so all of
  // them are sent at once and the GPU never waits between them
  async function generatePreviews(batch: Candidate[]) {
    // the first preview's history entry, which the rest of the batch joins once it's saved
    let groupId: Promise<number | null> | null = null;
    const queued: Promise<void>[] = [];
    for (const candidate of batch) {
      const preview = candidate.preview;
      if (!preview) continue;
      const run = runGeneration({}, {
        promptText: candidate.text,
        size: preview.size,
        samples: 1,
        model: preview.model,
        effort: preview.effort,
        groupId,
      });
      groupId ??= run.then(
        ({ generationId }) => generationId,
        () => null,
      );
      const shown = run.then(
        async ({ images }) => {
          preview.src = await imageUrl(images[0].path);
          refreshHistory();
        },
        (previewError) => {
          preview.failed = true;
          error = `Preview failed: ${previewError instanceof Error ? previewError.message : previewError}`;
        },
      );
      if (animaModel(preview.model)) queued.push(shown);
      else await shown;
    }
    await Promise.all(queued);
    refreshAccount();
  }

  const canGenerate = $derived(!!downloaded && !generating && count >= 1);

  function generateOnEnter(event: KeyboardEvent) {
    const isField = event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement;
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || !isField) return;
    event.preventDefault();
    if (canGenerate) generate();
  }

  async function generate() {
    generating = true;
    error = '';
    try {
      const outputs = await invoke<string[]>('tipo_generate', { model: settings.tipoModel, prompt: tipoPrompt(), count, seed });
      const { model, effort } = PREVIEW_MODELS.find((option) => option.value === previewChoice)!;
      const size = { ...previewSize };
      candidates = [
        ...outputs.map((output) => ({
          id: nextId++,
          text: toPromptText(output),
          preview: model ? { size, model, effort, src: null, failed: false } : null,
          expanded: false,
        })),
        ...candidates,
      ];
      // the reactive copies, so previews show up as they finish
      const batch = candidates.slice(0, outputs.length);
      if (model) previewQueue = previewQueue.then(() => generatePreviews(batch));
    } catch (generateError) {
      error = `Generating failed: ${generateError}`;
    } finally {
      generating = false;
    }
  }

  async function copy(candidate: Candidate) {
    await navigator.clipboard.writeText(candidate.text);
    copiedId = candidate.id;
    setTimeout(() => {
      if (copiedId === candidate.id) copiedId = null;
    }, 1500);
  }

  async function apply(text: string) {
    open = false;
    // the dialog has to close first so focus can go back to the prompt box
    await tick();
    onapply(text);
  }
</script>

{#snippet modeSwitch()}
  <div class="join">
    {#each MODES as option (option.id)}
      <button class={['btn btn-sm join-item', mode === option.id && 'btn-primary']} onclick={() => switchMode(option.id)}>
        {option.label}
      </button>
    {/each}
  </div>
{/snippet}

<Modal
  bind:open
  title={mode === 'generate' ? '🍆 Generate prompt' : '🍆 Suggest tags'}
  class="min-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none"
  headerActions={modeSwitch}
>
  <!-- both modes stay mounted so switching back keeps what was typed and found -->
  <div class:hidden={mode !== 'suggest'}>
    <TagSuggester visible={open && mode === 'suggest'} initialQuery={suggestQuery} />
  </div>
  <div class={['flex flex-col gap-4 md:flex-row', mode !== 'generate' && 'hidden']}>
    <!-- Enter in any of the fields generates, Shift+Enter still makes a new line in the tags -->
    <div class="flex flex-col gap-3 md:w-80 md:shrink-0" onkeydown={generateOnEnter} role="presentation">
      <div class="flex flex-col gap-1">
        <span class="text-sm">Model</span>
        <SelectMenu bind:value={settings.tipoModel} options={TIPO_MODELS} buttonClass="btn-sm w-full" />
      </div>

      <label class="flex flex-col gap-1">
        <span class="text-sm">Tags</span>
        <textarea bind:this={tagsField} class="textarea min-h-24 w-full" bind:value={tags} placeholder="Empty lets the model come up with everything"></textarea>
      </label>

      <div class="grid grid-cols-2 gap-2">
        <div class="flex flex-col gap-1">
          <span class="text-sm">Rating</span>
          <SelectMenu bind:value={rating} options={RATINGS} buttonClass="btn-sm w-full" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-sm">Length</span>
          <SelectMenu bind:value={length} options={LENGTHS} buttonClass="btn-sm w-full" />
        </div>
        <label class="flex flex-col gap-1">
          <span class="text-sm">Characters</span>
          <input class="input input-sm w-full" bind:value={characters} placeholder="hatsune miku" />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-sm">Copyrights</span>
          <input class="input input-sm w-full" bind:value={copyrights} placeholder="vocaloid" />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-sm">Artist</span>
          <input class="input input-sm w-full" bind:value={artist} />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-sm">Candidates</span>
          <input class="input input-sm w-full" type="number" min="1" max="16" bind:value={count} />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-sm">Seed</span>
          <input class="input input-sm w-full" type="number" bind:value={seed} placeholder="Random" />
        </label>
      </div>

      <ResolutionPicker bind:size={() => previewSize, (size) => size && (previewSize = size)} />

      <div class="flex flex-col gap-1">
        <span class="text-sm">🖼️ Image previews</span>
        <SelectMenu bind:value={previewChoice} options={PREVIEW_MODELS} buttonClass="btn-sm w-full" />
      </div>

      {#if downloaded === false}
        <div class="flex flex-col gap-2 rounded-box bg-base-200 p-3 text-sm">
          <span>{modelLabel} needs to be downloaded once.</span>
          {#if download}
            <progress class="progress w-full" value={download.downloaded} max={download.total ?? undefined}></progress>
            <span class="text-xs opacity-60">
              {Math.round(download.downloaded / 1e6)}{download.total ? ` / ${Math.round(download.total / 1e6)}` : ''} MB
            </span>
          {:else}
            <button class="btn btn-sm btn-primary" onclick={downloadModel}>⬇️ Download</button>
          {/if}
        </div>
      {:else}
        <button class="btn btn-primary" disabled={!canGenerate} onclick={generate}>
          {generating ? 'Generating…' : `Generate ${count}`}
        </button>
      {/if}

      {#if error}<span class="text-sm text-error">⚠️ {error}</span>{/if}

      <span class="text-xs opacity-50">Uses TIPO by KBlueLeaf (Kohaku License 1.0), running on this device.</span>
    </div>

    <div class="grid min-w-0 flex-1 content-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {#each candidates as candidate (candidate.id)}
        <div class="flex min-w-0 flex-col gap-2 rounded-box bg-base-200 p-2">
          {#if candidate.preview}
            <div class="flex items-start gap-1">
              <div
                class={[
                  'min-w-0 flex-1 text-sm leading-6',
                  candidate.expanded ? 'break-words whitespace-pre-wrap' : 'truncate',
                ]}
              >
                <PromptText text={candidate.text} />
              </div>
              <button
                class="btn btn-ghost btn-xs btn-square shrink-0"
                title={candidate.expanded ? 'Show one line' : 'Show the whole prompt'}
                onclick={() => (candidate.expanded = !candidate.expanded)}
              >
                {candidate.expanded ? '▴' : '▾'}
              </button>
            </div>
            <div
              class="grid w-full place-items-center overflow-hidden rounded-box bg-base-300"
              style:aspect-ratio="{candidate.preview.size.width} / {candidate.preview.size.height}"
            >
              {#if candidate.preview.src}
                <img src={candidate.preview.src} alt="" class="size-full object-cover" />
              {:else if candidate.preview.failed}
                <span class="text-sm opacity-60">⚠️ No preview</span>
              {:else}
                <span class="loading loading-spinner"></span>
              {/if}
            </div>
          {:else}
            <div class="text-sm leading-6 break-words whitespace-pre-wrap"><PromptText text={candidate.text} /></div>
          {/if}
          <div class="mt-auto flex justify-end gap-2">
            <button class="btn btn-ghost btn-xs" onclick={() => copy(candidate)}>
              {copiedId === candidate.id ? '✅ Copied' : '📋 Copy'}
            </button>
            <button class="btn btn-xs" title="Replaces the prompt, Ctrl+Z brings the old one back" onclick={() => apply(candidate.text)}>
              Apply
            </button>
          </div>
        </div>
      {:else}
        <p class="text-sm opacity-50 sm:col-span-2 lg:col-span-3">Generated prompts show up here.</p>
      {/each}
    </div>
  </div>
</Modal>
