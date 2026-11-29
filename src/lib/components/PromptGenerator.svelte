<script lang="ts">
  import { Channel, invoke } from '@tauri-apps/api/core';
  import { untrack } from 'svelte';
  import GenerationSettings from './GenerationSettings.svelte';
  import ModelBar from './ModelBar.svelte';
  import PresetMenus from './PresetMenus.svelte';
  import ResolutionPicker from './ResolutionPicker.svelte';
  import SeedField from './SeedField.svelte';
  import SelectMenu from './SelectMenu.svelte';
  import TagSuggester from './TagSuggester.svelte';
  import ToggleButton from './ToggleButton.svelte';
  import { animaModel } from '$lib/comfy';
  import { toggleFavourite } from '$lib/db/images';
  import { estimateSetupSeconds, runGeneration } from '$lib/generation';
  import { imageUrl } from '$lib/images';
  import { resolveModel } from '$lib/napi';
  import { RESOLUTIONS, type Orientation, type Resolution } from '$lib/presets';
  import { buildPrompt, orderByGroup, tagGroup } from '$lib/prompt';
  import { getLastCompletedTag, getTagQuery } from '$lib/tagQuery';
  import { refreshAccount } from '$lib/state/account.svelte';
  import { refreshComfyOptions } from '$lib/state/comfy.svelte';
  import type { RestoreMode } from '$lib/state/favourites.svelte';
  import { generationSettings, modelDefaults, prompt, setupFor, useSetup, type GenerationSetup } from '$lib/state/generate.svelte';
  import { history, refreshHistory } from '$lib/state/history.svelte';
  import { usePrompt } from '$lib/state/mainPage.svelte';
  import { settings, TIPO_FILES, type TipoFile } from '$lib/state/settings.svelte';
  import { estimateTime, recordTime } from '$lib/state/generationTimes.svelte';
  import {
    addCandidates,
    batches,
    loadMoreCandidates,
    newBatch,
    promptHistory,
    promptSearch,
    reloadCandidates,
    saveCandidate,
    type Candidate,
    type CandidateTag,
    type Preview,
  } from '$lib/state/promptGenerator.svelte';
  import { formatTags, joinTags, parseTags } from '$lib/tags';
  import { TAG_COLOURS, tagCategories, tagKey, type TagCategory } from '$lib/tagSuggestions';

  // the Prompts tab, which stays mounted while another tab shows
  let { visible }: { visible: boolean } = $props();

  const MODES = [
    { id: 'generate', label: 'Generate prompt' },
    { id: 'suggest', label: 'Suggest tags' },
  ] as const;

  let mode = $state<(typeof MODES)[number]['id']>('generate');
  let tagsField = $state<HTMLTextAreaElement>();
  let suggestQuery = $state('');

  // Suggest tags starts from the tag next to the cursor in the Input box, or the last tag when it's not on screen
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
  // TIPO's task selectors, which decide what the model writes from what. fields are the prompt's content lines in
  // order: the Input box fills the first, the model writes the last, and the ones between are left empty
  type TaskField = 'tag' | 'short' | 'long';
  type TaskValue =
    | 'none'
    | 'tag_to_long'
    | 'long_to_tag'
    | 'short_to_tag'
    | 'short_to_long'
    | 'tag_to_short_to_long'
    | 'short_to_tag_to_long'
    | 'short_to_long_to_tag';
  const TASKS: readonly { value: TaskValue; label: string; fields: readonly TaskField[] }[] = [
    { value: 'none', label: 'Continue the tags', fields: ['tag'] },
    { value: 'tag_to_long', label: 'Tags → long caption', fields: ['tag', 'long'] },
    { value: 'tag_to_short_to_long', label: 'Tags → short → long', fields: ['tag', 'short', 'long'] },
    { value: 'short_to_tag', label: 'Short caption → tags', fields: ['short', 'tag'] },
    { value: 'short_to_long', label: 'Short caption → long caption', fields: ['short', 'long'] },
    { value: 'short_to_tag_to_long', label: 'Short → tags → long', fields: ['short', 'tag', 'long'] },
    { value: 'short_to_long_to_tag', label: 'Short → long → tags', fields: ['short', 'long', 'tag'] },
    { value: 'long_to_tag', label: 'Long caption → tags', fields: ['long', 'tag'] },
  ];
  // KGen's special tags, which lead TIPO's tag line
  const SPECIAL_TAGS = new Set(
    ['girl', 'boy', 'other'].flatMap((kind) => [
      ...['1', '2', '3', '4', '5', '6+'].map((count) => `${count}${kind}${count === '1' ? '' : 's'}`),
      `multiple ${kind}s`,
    ]),
  ).add('male focus');
  // tags TIPO was trained to read on their own quality line
  const QUALITY_TAGS = new Set([
    'masterpiece',
    'best quality',
    'great quality',
    'high quality',
    'good quality',
    'normal quality',
    'low quality',
    'worst quality',
    'amazing quality',
    'very aesthetic',
    'aesthetic',
    'displeasing',
    'very displeasing',
    'newest',
    'recent',
  ]);
  const isQualityTag = (key: string) => QUALITY_TAGS.has(key) || /^score \d/.test(key);
  // a rating tag in the Input box picks TIPO's rating, written the NovelAI, Anima or Danbooru way
  const RATING_TAGS: Record<string, (typeof RATINGS)[number]['value']> = {
    general: 'general',
    safe: 'general',
    sfw: 'general',
    sensitive: 'sensitive',
    questionable: 'nsfw',
    nsfw: 'nsfw',
    explicit: 'explicit',
  };

  let tags = $state('');
  let task = $state<TaskValue>('none');
  // gen_meta also lets the model write quality, rating, artist, characters, copyrights and meta lines
  let predictMeta = $state(false);
  // a caption written from tags can follow those tags instead of replacing them
  let appendCaption = $state(false);
  const activeTask = $derived(TASKS.find((option) => option.value === task) ?? TASKS[0]);
  // a caption-first task reads the whole Input box as a short or long caption rather than as tags
  const tagInput = $derived(activeTask.fields[0] === 'tag');
  // the last field is what the model writes, so only a tag field gives candidates tags
  const tagOutput = $derived(activeTask.fields[activeTask.fields.length - 1] === 'tag');
  // only a task that turns the Input's tags into a caption has tags for the caption to follow
  const canAppend = $derived(tagInput && !tagOutput);
  // the Metadata button only shows for tasks that write tags, a hidden one stays off
  const usesMeta = $derived(predictMeta && tagOutput);
  let rating = $state<(typeof RATINGS)[number]['value']>('general');
  // tags left out of new candidates and struck out of the ones already made
  let blacklist = $state<string[]>([]);
  const isBlacklisted = (value: string) => blacklist.some((tag) => tagKey(tag) === tagKey(value));

  function toggleBlacklist(value: string) {
    blacklist = isBlacklisted(value) ? blacklist.filter((tag) => tagKey(tag) !== tagKey(value)) : [...blacklist, value];
  }

  // a caption candidate made from tags keeps the Input's tags, which Append puts in front of the caption
  const showsCaptionTags = (candidate: Candidate) => candidate.text !== null && appendCaption && candidate.tags.length > 0;

  // characters become /c blocks and artists get the @ Anima needs, NovelAI generations turn it into artist:.
  // an appended caption goes on its own line after the tags and before the /c blocks, so it stays in the base prompt
  function candidateText(candidate: Candidate) {
    if (candidate.text !== null && !showsCaptionTags(candidate)) return candidate.text;
    const kept = candidate.tags.filter((tag) => !isBlacklisted(tag.value));
    const base = kept.filter((tag) => tag.category !== 'character').map((tag) => (tag.category === 'artist' ? `@${tag.value}` : tag.value));
    const characterBlocks = kept.filter((tag) => tag.category === 'character').map((tag) => `/c ${tag.value}`);
    const baseText = [formatTags(base), candidate.text].filter(Boolean).join('\n');
    return [baseText, ...characterBlocks].join('\n\n');
  }
  // the previews' size, its aspect ratio also tells TIPO the shape of the picture
  let previewSize = $state<Resolution>({ ...RESOLUTIONS.Small.portrait! });
  let length = $state<(typeof LENGTHS)[number]['value']>('long');
  let count = $state(4);
  // TIPO's own seed, the image seed is in the preview settings. a random one is picked here rather than in TIPO,
  // so 🌱 can fix the seed of the last run
  let seed = $state<number | null>(null);
  let lastSeed = $state<number | undefined>();
  let columns = $state(3);
  let previewsOn = $state(false);
  // the previews' own settings. they start from what the picked model last used and never change the sidebar
  let previewSetup = $state<GenerationSetup>(setupFor(generationSettings.model));
  const previewComfy = $derived(!!animaModel(previewSetup.model));
  const previewMedium = $derived(resolveModel(previewSetup.model, previewSetup.effort) !== previewSetup.model);

  // the LoRAs, samplers and schedulers come from ComfyUI, which the sidebar only asks while it has an Anima model
  $effect(() => {
    if (visible && previewsOn && previewComfy) refreshComfyOptions();
  });

  function resetPreviewSetup() {
    const defaults = modelDefaults(previewSetup.model, previewSetup.lora);
    Object.assign(previewSetup, { ...defaults, params: { ...defaults.params, seed: previewSetup.params.seed } });
  }

  // null while checking, so the download prompt doesn't flash before the answer
  let downloaded = $state<boolean | null>(null);
  let download = $state<{ downloaded: number; total: number | null } | null>(null);
  let generating = $state(false);
  let error = $state('');
  let copiedId = $state<number | null>(null);
  // batches wait for the previous one's previews, NovelAI only takes one request at a time
  let previewQueue = Promise.resolve();
  // Cancel aborts it, and the previews queued after start with a fresh one
  let previewController = new AbortController();
  // previews queued or running, so Cancel knows there's something to stop
  let previewsPending = $state(0);
  const canCancel = $derived(generating || previewsPending > 0);

  // regenerating only makes sense for the newest batch's candidates that lost a tag to the blacklist since
  // or that were made with previews off, which get theirs in place
  const latestCandidates = $derived(promptHistory.items.filter((candidate) => candidate.batch === batches.newest));
  const unpreviewedInLatestBatch = $derived(latestCandidates.filter((candidate) => !candidate.preview));
  const changedInLatestBatch = $derived(
    latestCandidates.filter((candidate) => candidate.preview && candidate.tags.some((tag) => isBlacklisted(tag.value))),
  );
  const canRegenerate = $derived(unpreviewedInLatestBatch.length > 0 || changedInLatestBatch.length > 0);

  // a preview with the settings showing right now
  const newPreview = (): Preview => ({
    size: { ...previewSize },
    setup: $state.snapshot(previewSetup),
    src: null,
    failed: null,
    seed: previewSetup.params.seed,
    entryId: null,
    image: null,
    estimate: estimateSetupSeconds(previewSetup, previewSize, 1),
    startedAt: null,
  });

  // TIPO is timed per candidate, apart for each file, task, length and metadata setting since each changes how much
  // a candidate writes
  const tipoTimingKey = $derived(`tipo|${settings.tipoFile}|${task}|${length}|${usesMeta ? 'meta' : 'plain'}`);
  const tipoEstimate = $derived(estimateTime(tipoTimingKey, count));
  // the first run of a file also loads it, which would throw its timing off
  let loadedTipoFile: TipoFile | null = null;
  let tipoStartedAt = $state(0);
  let tipoEstimateNow = $state<number | null>(null);

  // ticks while something runs, for the countdowns
  let now = $state(performance.now());
  $effect(() => {
    if (!generating && !previewsPending) return;
    const timer = setInterval(() => (now = performance.now()), 100);
    return () => clearInterval(timer);
  });

  const formatSeconds = (seconds: number) =>
    seconds < 60 ? `${seconds.toFixed(1)}s` : `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`;

  // the time left out of an estimate, short of full so a slow run doesn't look finished
  const countdown = (estimate: number, startedAt: number) => {
    const remaining = estimate - (now - startedAt) / 1000;
    return remaining > 0 ? `~${formatSeconds(remaining)} left` : 'almost done';
  };
  const fraction = (estimate: number, startedAt: number) => Math.min((now - startedAt) / 1000 / estimate, 0.95);

  // every preview still to finish, the waiting ones at their whole estimate. null when one has no estimate yet
  const previewsSecondsLeft = $derived.by(() => {
    let total = 0;
    for (const candidate of promptHistory.items) {
      const preview = candidate.preview;
      if (!preview || preview.src || preview.failed) continue;
      if (preview.estimate == null) return null;
      total += preview.startedAt ? Math.max(preview.estimate - (now - preview.startedAt) / 1000, 0) : preview.estimate;
    }
    return total;
  });

  const modelLabel = $derived(TIPO_FILES.find((option) => option.value === settings.tipoFile)?.label ?? 'TIPO v2.1');

  // the first time the window opens it starts from the current prompt and image size, after that it keeps what was left
  // the first page loads when the window first opens, and again for each search, a moment after typing stops
  const SEARCH_DELAY_MS = 200;
  let searched = false;
  $effect(() => {
    if (!visible) return;
    const query = promptSearch.query;
    if (!searched) {
      searched = true;
      untrack(() => !promptHistory.items.length && reloadCandidates());
      return;
    }
    void query;
    const timer = setTimeout(reloadCandidates, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  });

  function loadWhenVisible(sentinel: HTMLElement) {
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && loadMoreCandidates());
    observer.observe(sentinel);
    return () => observer.disconnect();
  }

  let prefilled = false;
  $effect(() => {
    if (!visible) return;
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
      previewSetup = setupFor(generationSettings.model);
      suggestQuery = tagNearCursor();
    });
  });

  $effect(() => {
    if (!visible) return;
    const file = settings.tipoFile;
    downloaded = null;
    invoke<boolean>('tipo_model_downloaded', { file }).then((isDownloaded) => {
      if (file === settings.tipoFile) downloaded = isDownloaded;
    });
  });

  async function downloadModel() {
    error = '';
    download = { downloaded: 0, total: null };
    const onProgress = new Channel<{ downloaded: number; total: number | null }>((progress) => (download = progress));
    try {
      await invoke('tipo_download_model', { file: settings.tipoFile, onProgress });
      downloaded = true;
    } catch (downloadError) {
      error = `Download failed: ${downloadError}`;
    } finally {
      download = null;
    }
  }

  // the Input box's tags sorted into TIPO's fields the way KGen's seperate_tags does, with Danbooru's categories in place of
  // KGen's bundled tag lists. TIPO reads characters, copyrights and artists as what to draw, not as plain tags
  type SortedInput = {
    readonly rating: string | null;
    readonly fields: Readonly<Record<'meta' | 'artist' | 'characters' | 'copyrights' | 'quality' | 'tag', string[]>>;
    // the typed tags as they go into each candidate
    readonly tags: CandidateTag[];
  };

  async function sortInput(text: string): Promise<SortedInput> {
    const typed = parseTags(text);
    // an artist written as @name or artist:name needs no lookup
    const artistPrefix = /^(@|artist:\s*)/;
    const categories = await tagCategories(typed.filter((tag) => !artistPrefix.test(tag)));
    const fields = { meta: [] as string[], artist: [] as string[], characters: [] as string[], copyrights: [] as string[], quality: [] as string[], tag: [] as string[] };
    const special: string[] = [];
    let typedRating: string | null = null;
    const candidateTags: CandidateTag[] = [];

    for (const tag of typed) {
      const key = tagKey(tag);
      const rating = RATING_TAGS[key.replace(/^rating:\s*/, '')];
      if (artistPrefix.test(tag)) {
        const name = tag.replace(artistPrefix, '');
        fields.artist.push(name);
        candidateTags.push({ value: name, category: 'artist', generated: false });
        continue;
      }
      const category = categories.get(key) ?? 'tag';
      candidateTags.push({ value: tag, category: rating ? 'rating' : category, generated: false });
      if (rating) typedRating = rating;
      else if (isQualityTag(key)) fields.quality.push(tag);
      else if (SPECIAL_TAGS.has(key)) special.push(tag);
      else if (category === 'artist') fields.artist.push(tag);
      else if (category === 'character') fields.characters.push(tag);
      else if (category === 'copyright') fields.copyrights.push(tag);
      else if (category === 'meta') fields.meta.push(tag);
      else fields.tag.push(tag);
    }
    fields.tag.unshift(...special);
    return { rating: typedRating, fields, tags: candidateTags };
  }

  // what one Generate runs with, read once when it starts so changing the menus meanwhile can't mix two tasks
  type TipoJob = {
    readonly task: TaskValue;
    readonly fields: readonly TaskField[];
    readonly predictMeta: boolean;
    readonly length: (typeof LENGTHS)[number]['value'];
    readonly aspectRatio: string;
    readonly rating: (typeof RATINGS)[number]['value'];
    readonly input: string;
  };

  // the layout KGen's apply_tipo_prompt builds: the Input box fills the first content field and the next one is left
  // open. the model writes that field and each one after it on a line of its own, the last field is the answer
  function tipoPrompt(sorted: SortedInput | null, job: TipoJob) {
    const pickedRating = sorted?.rating ?? job.rating;
    // v2.1 was trained with safe where Danbooru says general
    const ratingLine: [string, string] = ['rating', pickedRating === 'general' ? 'safe' : pickedRating];
    const meta: [string, string][] = sorted
      ? [
          ['meta', sorted.fields.meta.join(', ')],
          ratingLine,
          ['artist', sorted.fields.artist.join(', ')],
          ['characters', sorted.fields.characters.join(', ')],
          ['copyrights', sorted.fields.copyrights.join(', ')],
          ['quality', sorted.fields.quality.join(', ')],
          ['aspect_ratio', job.aspectRatio],
        ]
      : [ratingLine, ['aspect_ratio', job.aspectRatio]];
    const target = [`<|${job.length}|>`, job.task === 'none' ? null : `<|${job.task}|>`, job.predictMeta ? '<|gen_meta|>' : null];
    const content = [`${job.fields[0]}: ${sorted ? sorted.fields.tag.join(', ') : job.input}`];
    if (job.fields.length > 1) content.push(`${job.fields[1]}:`);
    const lines = meta.filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`);
    return [...lines, `target: ${target.filter(Boolean).join(' ')}`, ...content].join('\n');
  }

  // labels TIPO writes at the start of a line, for the task's later fields and its own guesses
  const OUTPUT_LABELS = new Set(['quality', 'rating', 'artist', 'characters', 'copyrights', 'meta', 'aspect_ratio', 'tag', 'short', 'long', 'target']);
  function outputLabel(line: string) {
    const match = line.match(/^([a-z][a-z_ ]*):\s*(.*)$/i);
    if (!match) return null;
    const key = match[1].trim().toLowerCase().replace(/ /g, '_');
    return OUTPUT_LABELS.has(key) ? { key, value: match[2] } : null;
  }

  // the open field's text comes first, then labelled sections: the task's later fields and the model's own guesses
  // like "characters: ...". the last field's text is the answer, empty when the model stopped before writing it
  function parseOutput(output: string, fields: readonly TaskField[]) {
    const sections = new Map<string, string[]>();
    let current: string = fields[Math.min(1, fields.length - 1)];
    sections.set(current, []);
    for (const line of output.split('\n')) {
      const label = outputLabel(line);
      if (label) {
        // a label written twice keeps its first section
        current = sections.has(label.key) ? `${label.key} again` : label.key;
        sections.set(current, [label.value]);
      } else {
        sections.get(current)!.push(line);
      }
    }
    const text = (key: string) => sections.get(key)?.join('\n').trim() ?? '';
    const guessed: { value: string; category: TagCategory }[] = [
      ...parseTags(text('artist')).map((value) => ({ value, category: 'artist' as const })),
      ...parseTags(text('characters')).map((value) => ({ value, category: 'character' as const })),
      ...parseTags(text('copyrights')).map((value) => ({ value, category: 'copyright' as const })),
      ...parseTags(text('meta')).map((value) => ({ value, category: 'meta' as const })),
    ];
    return { value: text(fields[fields.length - 1]), guessed };
  }

  // the typed tags, then what TIPO added minus the blacklist. quality and rating tags TIPO adds are dropped, the
  // presets and the rating already cover those. whether it adds artists, characters and the like is up to Metadata
  function candidateTags(input: SortedInput | null, output: ReturnType<typeof parseOutput>, categories: Map<string, TagCategory>) {
    const generated: CandidateTag[] = [
      ...parseTags(output.value).map((value) => ({ value, category: categories.get(tagKey(value)) ?? ('tag' as const), generated: true })),
      ...output.guessed.map((tag) => ({ ...tag, generated: true })),
    ];
    const kept = generated.filter((tag) => !isQualityTag(tagKey(tag.value)) && !RATING_TAGS[tagKey(tag.value)] && !isBlacklisted(tag.value));
    const seen = new Set<string>();
    return inAnimaOrder([...(input?.tags ?? []), ...kept].filter((tag) => !seen.has(tagKey(tag.value)) && !!seen.add(tagKey(tag.value))));
  }

  // candidates show their tags in the order an Anima prompt is sent in: quality, count, character, series, artist, general
  const inAnimaOrder = (tags: CandidateTag[]) => orderByGroup(tags, (tag) => tagGroup(tag.value, tag.category));

  // one request per image keeps each one free on NovelAI Opus, and the batch shows as one entry in history.
  // NovelAI only takes one request at a time so its previews go one by one. ComfyUI queues them itself, so all of
  // them are sent at once and the GPU never waits between them
  async function generatePreviews(batch: Candidate[], signal: AbortSignal) {
    // the first preview's history entry, which the rest of the batch joins once it's saved
    let groupId: Promise<number | null> | null = null;
    const queued: Promise<void>[] = [];
    for (const candidate of batch) {
      const preview = candidate.preview;
      if (!preview) continue;
      if (signal.aborted) {
        preview.failed = 'Cancelled';
        previewsPending--;
        saveCandidate(candidate);
        continue;
      }
      const entryOfBatch = groupId;
      // a ComfyUI preview starts once ComfyUI runs its first node, a NovelAI one when it's sent
      if (!animaModel(preview.setup.model)) preview.startedAt = performance.now();
      const onstage = (stage: string) => {
        if (stage !== 'Waiting in queue') preview.startedAt ??= performance.now();
      };
      const run = runGeneration(
        { signal, onstage },
        { promptText: candidateText(candidate), size: preview.size, samples: 1, setup: preview.setup, groupId },
      );
      groupId ??= run.then(
        ({ generationId }) => generationId,
        () => null,
      );
      const shown = run
        .then(
          async ({ generationId, images }) => {
            preview.seed = images[0].seed;
            preview.entryId = (await entryOfBatch) ?? generationId;
            preview.image = { id: images[0].id, favourite: 0 };
            preview.src = await imageUrl(images[0].path);
            refreshHistory();
          },
          (previewError) => {
            preview.failed = signal.aborted ? 'Cancelled' : '⚠️ No preview';
            if (!signal.aborted) error = `Preview failed: ${previewError instanceof Error ? previewError.message : previewError}`;
          },
        )
        .finally(() => {
          previewsPending--;
          saveCandidate(candidate);
        });
      if (animaModel(preview.setup.model)) queued.push(shown);
      else await shown;
    }
    await Promise.all(queued);
    refreshAccount();
  }

  // the reactive candidates, so previews show up as they finish
  function queuePreviews(batch: Candidate[]) {
    const signal = previewController.signal;
    previewsPending += batch.filter((candidate) => candidate.preview).length;
    previewQueue = previewQueue.then(() => generatePreviews(batch, signal));
  }

  // copies of the newest batch's changed candidates without their blacklisted tags, previewed as a new batch
  async function regeneratePreviews() {
    // a candidate without a preview has no image to keep, its struck tags are already left out of its text
    const unpreviewed = unpreviewedInLatestBatch;
    for (const candidate of unpreviewed) {
      candidate.preview = newPreview();
      saveCandidate(candidate);
    }
    if (unpreviewed.length) queuePreviews(unpreviewed);

    if (!changedInLatestBatch.length) return;
    const batch = newBatch();
    const copies = changedInLatestBatch.map((candidate) => ({
      batch,
      tags: candidate.tags.filter((tag) => !isBlacklisted(tag.value)),
      text: candidate.text,
      preview: newPreview(),
      expanded: false,
    }));
    queuePreviews(await addCandidates(copies));
  }

  function generatePreview(candidate: Candidate) {
    candidate.preview = newPreview();
    saveCandidate(candidate);
    queuePreviews([candidate]);
  }

  // stops TIPO between tokens, and the previews running or still waiting
  function cancel() {
    if (generating) invoke('tipo_cancel');
    previewController.abort();
    previewController = new AbortController();
  }

  // a deleted model asks to be downloaded again, the first press only arms the button
  let deleteArmed = $state(false);

  async function deleteModel() {
    if (!deleteArmed) {
      deleteArmed = true;
      setTimeout(() => (deleteArmed = false), 3000);
      return;
    }
    deleteArmed = false;
    try {
      await invoke('tipo_delete_model', { file: settings.tipoFile });
      downloaded = false;
    } catch (deleteError) {
      error = `Deleting failed: ${deleteError}`;
    }
  }

  const canGenerate = $derived(!!downloaded && !generating && count >= 1);

  function generateOnEnter(event: KeyboardEvent) {
    const isField = event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement;
    // Enter in a form, like the blacklist's, submits that form instead
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || !isField || event.target.closest('form')) return;
    event.preventDefault();
    if (canGenerate) generate();
  }

  async function generate() {
    generating = true;
    error = '';
    try {
      const job: TipoJob = {
        task,
        fields: activeTask.fields,
        predictMeta: usesMeta,
        length,
        aspectRatio: (previewSize.width / previewSize.height).toFixed(1),
        rating,
        input: tags.trim(),
      };
      const tagsOut = tagOutput;
      const file = settings.tipoFile;
      const timingKey = tipoTimingKey;
      const estimate = tipoEstimate;
      const input = tagInput ? await sortInput(job.input) : null;
      const usedSeed = seed ?? Math.floor(Math.random() * 2 ** 32);
      lastSeed = usedSeed;
      tipoEstimateNow = loadedTipoFile === file ? estimate : null;
      tipoStartedAt = now = performance.now();
      const outputs = (await invoke<string[]>('tipo_generate', { file, prompt: tipoPrompt(input, job), count, seed: usedSeed })).map(
        (output) => parseOutput(output, job.fields),
      );
      if (loadedTipoFile === file) recordTime(timingKey, count, (performance.now() - tipoStartedAt) / 1000);
      loadedTipoFile = file;
      // a caption the model stopped before writing would be an empty card
      const answers = tagsOut ? outputs : outputs.filter((output) => output.value);
      const empty = outputs.length - answers.length;
      if (empty) error = `TIPO wrote nothing for ${empty} of ${outputs.length} candidates`;
      // one lookup for the tags of every candidate
      const categories = tagsOut ? await tagCategories(answers.flatMap((output) => parseTags(output.value))) : null;
      const batch = newBatch();
      const added = await addCandidates(
        answers.map((output) => ({
          batch,
          // a caption keeps the Input's own tags, for Append to put in front of it
          tags: categories ? candidateTags(input, output, categories) : inAnimaOrder(input?.tags ?? []),
          text: categories ? null : output.value,
          preview: previewsOn ? newPreview() : null,
          expanded: false,
        })),
      );
      if (previewsOn) queuePreviews(added);
    } catch (generateError) {
      // a cancel ends TIPO with this error, which was asked for
      if (generateError !== 'cancelled') error = `Generating failed: ${generateError}`;
    } finally {
      generating = false;
    }
  }

  async function copy(candidate: Candidate) {
    await navigator.clipboard.writeText(candidateText(candidate));
    copiedId = candidate.id;
    setTimeout(() => {
      if (copiedId === candidate.id) copiedId = null;
    }, 1500);
  }

  // the settings buttons put the preview's whole setup into the sidebar, and every button goes to its preview
  async function apply(candidate: Candidate, mode: RestoreMode) {
    const preview = candidate.preview;
    if (preview && mode !== 'text') {
      useSetup(preview.setup, preview.size, mode === 'seed' ? preview.seed : generationSettings.params.seed);
    }
    usePrompt(candidateText(candidate), preview?.entryId ?? null);
  }
</script>

<!-- each tag in its Danbooru colour, clicking one blacklists it and strikes it out wherever it shows. a span
     rather than a button, so a long tag wraps across lines like the rest of the text -->
{#snippet candidateTag(tag: CandidateTag, label: string)}
  {@const struck = isBlacklisted(tag.value)}
  {@const toggle = () => toggleBlacklist(tag.value)}
  <span
    role="button"
    tabindex="0"
    class={['cursor-pointer hover:underline', struck && 'line-through opacity-40']}
    style:color={TAG_COLOURS[tag.category]}
    title={struck ? 'Blacklisted, click to allow it again' : 'Click to blacklist'}
    onclick={toggle}
    onkeydown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), toggle())}>{label}</span
  >
{/snippet}

<!-- characters get a line each like the /c blocks they become, unless the prompt is shown as one line -->
{#snippet candidateTagList(candidate: Candidate, oneLine: boolean)}
  {#each candidate.tags.filter((tag) => tag.category !== 'character') as tag, index (tag.value)}{index ? ', ' : ''}{@render candidateTag(
      tag,
      tag.category === 'artist' ? `@${tag.value}` : tag.value,
    )}{/each}{#each candidate.tags.filter((tag) => tag.category === 'character') as tag (tag.value)}{#if oneLine}{' '}{@render candidateTag(
        tag,
        `/c ${tag.value}`,
      )}{:else}<span class="mt-2 block">{@render candidateTag(tag, `/c ${tag.value}`)}</span>{/if}{/each}
{/snippet}

<!-- a caption shows as plain text, after the Input's tags when Append puts them in front of it -->
{#snippet candidateBody(candidate: Candidate, oneLine: boolean)}
  {#if candidate.text !== null}
    {#if showsCaptionTags(candidate)}{@render candidateTagList(candidate, oneLine)}{oneLine ? ' ' : ''}{/if}<span
      class={[!oneLine && 'whitespace-pre-line', !oneLine && showsCaptionTags(candidate) && 'mt-2 block']}>{candidate.text}</span
    >
  {:else}
    {@render candidateTagList(candidate, oneLine)}
  {/if}
{/snippet}

{#snippet modeSwitch()}
  <div class="join">
    {#each MODES as option (option.id)}
      <button class={['btn btn-sm join-item', mode === option.id && 'btn-primary']} onclick={() => switchMode(option.id)}>
        {option.label}
      </button>
    {/each}
  </div>
{/snippet}

<!-- on PC the sidebar and the candidates each scroll on their own, on phones they stack and the page scrolls -->
<div class="flex h-full flex-col overflow-y-auto p-4 [scrollbar-width:thin] md:overflow-hidden">
  <div class="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-2">
    <h1 class="text-lg font-bold">{mode === 'generate' ? '🍆 Generate prompt' : '🍆 Suggest tags'}</h1>
    {@render modeSwitch()}
  </div>
  <!-- both modes stay mounted so switching back keeps what was typed and found -->
  <div class={['md:min-h-0 md:flex-1 md:overflow-y-auto md:[scrollbar-width:thin]', mode !== 'suggest' && 'hidden']}>
    <TagSuggester visible={visible && mode === 'suggest'} initialQuery={suggestQuery} />
  </div>
  <div class={['flex flex-col gap-4 md:min-h-0 md:flex-1 md:flex-row', mode !== 'generate' && 'hidden']}>
    <!-- Enter in any of the fields generates, Shift+Enter still makes a new line in the tags -->
    <div
      class="flex flex-col gap-3 md:w-80 md:shrink-0 md:overflow-y-auto md:pr-1 md:[scrollbar-width:thin]"
      onkeydown={generateOnEnter}
      role="presentation"
    >
      <div class="flex flex-col gap-1">
        <span class="text-sm">Model</span>
        <div class="flex gap-1">
          <SelectMenu bind:value={settings.tipoFile} options={TIPO_FILES} buttonClass="btn-sm min-w-0 flex-1" />
          <button
            class={['btn btn-sm', deleteArmed && 'btn-error']}
            title="Delete this model's download"
            disabled={!downloaded || generating}
            onclick={deleteModel}
          >
            {deleteArmed ? 'Delete?' : '🗑️'}
          </button>
        </div>
      </div>

      <label class="flex flex-col gap-1">
        <span class="text-sm">Input</span>
        <textarea
          bind:this={tagsField}
          class="textarea min-h-24 w-full"
          bind:value={tags}
          placeholder={tagInput ? 'Empty lets the model come up with everything' : `The ${activeTask.fields[0]} caption to work from`}
        ></textarea>
      </label>

      <div class="flex flex-col gap-1">
        <span class="text-sm">Task</span>
        <div class="flex gap-1">
          <SelectMenu bind:value={task} options={TASKS} buttonClass="btn-sm min-w-0 flex-1" />
          {#if canAppend}
            <ToggleButton bind:checked={appendCaption} title="Put the caption after the Input's tags instead of using the caption alone">
              Append
            </ToggleButton>
          {/if}
          <!-- the extra lines are tags, which a caption has no use for -->
          {#if tagOutput}
            <ToggleButton bind:checked={predictMeta} title="Predict metadata too: quality, rating, artist, characters, copyrights and meta lines">
              Metadata
            </ToggleButton>
          {/if}
        </div>
      </div>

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
          <span class="text-sm">Candidates</span>
          <input class="input input-sm w-full" type="number" min="1" max="16" bind:value={count} />
        </label>
        <div class="flex flex-col gap-1">
          <span class="text-sm">Prompt seed</span>
          <SeedField bind:seed {lastSeed} name="promptSeed" />
        </div>
      </div>

      <!-- a caption is free text with no tags to leave out, so the blacklist only shows for tasks that write tags -->
      <div class={['flex flex-col gap-1', !tagOutput && 'hidden']}>
        <span class="text-sm">Blacklist</span>
        <form
          class="join w-full"
          onsubmit={(event) => {
            event.preventDefault();
            const field = event.currentTarget.elements.namedItem('blacklist') as HTMLInputElement;
            for (const tag of parseTags(field.value)) if (!isBlacklisted(tag)) blacklist.push(tag);
            field.value = '';
          }}
        >
          <input class="input input-sm join-item w-full" name="blacklist" autocomplete="off" placeholder="bodypillow_(medium), or click a tag" />
          <button class="btn btn-sm join-item" title="Add to the blacklist">➕</button>
        </form>
        {#if blacklist.length}
          <div class="flex flex-wrap gap-1">
            {#each blacklist as tag (tag)}
              <span class="badge gap-1 pr-0">
                {tag}
                <button class="btn btn-ghost btn-xs btn-square" title="Remove from the blacklist" onclick={() => toggleBlacklist(tag)}>🗑️</button>
              </span>
            {/each}
          </div>
        {/if}
      </div>

      <ResolutionPicker bind:size={() => previewSize, (size) => size && (previewSize = size)} />

      <div class="flex items-center justify-between gap-2">
        <span class="text-sm">🖼️ Image previews</span>
        <ToggleButton bind:checked={previewsOn}>{previewsOn ? 'On' : 'Off'}</ToggleButton>
      </div>
      {#if previewsOn}
        <ModelBar
          model={previewSetup.model}
          bind:effort={previewSetup.effort}
          bind:mode={previewSetup.mode}
          lora={previewSetup.lora}
          bind:loraStrength={previewSetup.loraStrength}
          onmodelchange={(model) => (previewSetup = setupFor(model))}
          onlorachange={(lora) => (previewSetup = setupFor(previewSetup.model, lora))}
        />
        <details class="collapse-arrow collapse rounded-box bg-base-200">
          <summary class="collapse-title min-h-0 py-2 text-sm font-semibold">Preview settings</summary>
          <div class="collapse-content flex flex-col gap-3">
            <div class="flex flex-wrap items-center gap-1">
              <PresetMenus model={previewSetup.model} bind:quality={previewSetup.quality} bind:ucPreset={previewSetup.ucPreset} />
            </div>
            <GenerationSettings
              bind:params={previewSetup.params}
              medium={previewMedium}
              comfy={previewComfy}
              lastSeed={history.items[0]?.images[0]?.seed}
              onreset={resetPreviewSetup}
            />
          </div>
        </details>
      {/if}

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
        <div class="flex gap-2">
          <button class="btn btn-primary relative min-w-0 flex-1 overflow-hidden" disabled={!canGenerate} onclick={generate}>
            {#if generating && tipoEstimateNow !== null}
              <span
                class="absolute inset-y-0 left-0 bg-primary/40 transition-[width] duration-100 ease-linear"
                style:width="{fraction(tipoEstimateNow, tipoStartedAt) * 100}%"
              ></span>
            {/if}
            <span class="relative">
              {#if generating}
                Generating{tipoEstimateNow !== null ? ` · ${countdown(tipoEstimateNow, tipoStartedAt)}` : '…'}
              {:else}
                Generate {count}{tipoEstimate !== null ? ` · ~${formatSeconds(tipoEstimate)}` : ''}
              {/if}
            </span>
          </button>
          <button
            class="btn"
            title="Regenerate previews: the newest candidates without one get theirs, ones that had tags blacklisted get a new copy without them"
            disabled={!canRegenerate}
            onclick={regeneratePreviews}
          >
            🔄
          </button>
          <button class="btn btn-error" title="Stop the prompts and previews still being made" disabled={!canCancel} onclick={cancel}>
            ❌
          </button>
        </div>
      {/if}

      {#if previewsPending}
        <span class="text-sm opacity-70">
          🖼️ {previewsPending} preview{previewsPending === 1 ? '' : 's'} left{previewsSecondsLeft !== null
            ? ` · ~${formatSeconds(previewsSecondsLeft)}`
            : ''}
        </span>
      {/if}
      {#if error}<span class="text-sm text-error">⚠️ {error}</span>{/if}

      <span class="text-xs opacity-50">Uses TIPO by KBlueLeaf (Kohaku License 1.0), running on this device.</span>
    </div>

    <div class="flex min-w-0 flex-1 flex-col gap-3 md:overflow-y-auto md:[scrollbar-width:thin]">
      <div class="flex flex-wrap items-center gap-3">
        <input
          class="input input-sm min-w-48 flex-1"
          name="promptSearch"
          bind:value={promptSearch.query}
          placeholder="Search tags, separated by commas, parts of tags work too"
        />
        <label class="flex items-center gap-2 text-sm">
          Columns
          <input class="range range-xs w-32" type="range" name="columns" min="1" max="6" bind:value={columns} />
          <span class="w-3 tabular-nums">{columns}</span>
        </label>
      </div>
      <!-- each card keeps its own height, so an expanded prompt doesn't leave a gap under its neighbours -->
      <div class="grid content-start items-start gap-3" style:grid-template-columns="repeat({columns}, minmax(0, 1fr))">
        {#each promptHistory.items as candidate (candidate.id)}
          <div class="flex min-w-0 flex-col gap-2 rounded-box bg-base-200 p-2">
            {#if candidate.preview}
              {@const preview = candidate.preview}
              <div class="flex items-start gap-1">
                <div
                  class={[
                    'min-w-0 flex-1 text-sm leading-6',
                    candidate.expanded ? 'break-words' : 'truncate',
                  ]}
                >
                  {@render candidateBody(candidate, !candidate.expanded)}
                </div>
                <button
                  class="btn btn-ghost btn-xs btn-square shrink-0"
                  title={candidate.expanded ? 'Show one line' : 'Show the whole prompt'}
                  onclick={() => {
                    candidate.expanded = !candidate.expanded;
                    saveCandidate(candidate);
                  }}
                >
                  {candidate.expanded ? '▴' : '▾'}
                </button>
              </div>
              <div
                class="group relative grid w-full place-items-center overflow-hidden rounded-box bg-base-300"
                style:aspect-ratio="{preview.size.width} / {preview.size.height}"
              >
                {#if preview.src}
                  <img src={preview.src} alt="" class="size-full object-cover" />
                  {#if preview.image}
                    {@const image = preview.image}
                    <!-- the same favourite as on the main view, a favourite's heart always shows -->
                    <button
                      class={[
                        'absolute right-2 bottom-2 text-lg leading-none transition-opacity',
                        !image.favourite && 'opacity-0 pointer-coarse:opacity-60 grayscale group-hover:opacity-60 focus-visible:opacity-60',
                      ]}
                      title={image.favourite ? 'Remove from favourites' : 'Add to favourites'}
                      onclick={async () => {
                        await toggleFavourite(image);
                        saveCandidate(candidate);
                        refreshHistory();
                      }}
                    >
                      💖
                    </button>
                  {/if}
                {:else if preview.failed}
                  <span class="text-sm opacity-60">{preview.failed}</span>
                {:else}
                  <div class="flex flex-col items-center gap-2 text-sm opacity-70">
                    <span class="loading loading-spinner"></span>
                    {#if preview.estimate != null}
                      <span>{preview.startedAt ? countdown(preview.estimate, preview.startedAt) : `~${formatSeconds(preview.estimate)}`}</span>
                    {/if}
                  </div>
                  {#if preview.estimate != null && preview.startedAt}
                    <span
                      class="absolute bottom-0 left-0 h-1 bg-primary/60 transition-[width] duration-100 ease-linear"
                      style:width="{fraction(preview.estimate, preview.startedAt) * 100}%"
                    ></span>
                  {/if}
                {/if}
              </div>
            {:else}
              <div class="text-sm leading-6 break-words">{@render candidateBody(candidate, false)}</div>
            {/if}
            <div class="mt-auto flex flex-wrap justify-end gap-1">
              {#if !candidate.preview}
                <button class="btn btn-ghost btn-xs" title="Uses the preview settings showing now" onclick={() => generatePreview(candidate)}>
                  🖼️ Generate preview
                </button>
              {/if}
              <button class="btn btn-ghost btn-xs" onclick={() => copy(candidate)}>
                {copiedId === candidate.id ? '✅ Copied' : '📋 Copy'}
              </button>
              <button
                class="btn btn-xs"
                title="Replaces the prompt, Ctrl+Z brings the old one back"
                onclick={() => apply(candidate, 'text')}
              >
                Text
              </button>
              <!-- only a preview knows the settings it ran with, and its seed once it's done -->
              {#if candidate.preview}
                <button class="btn btn-xs" onclick={() => apply(candidate, 'settings')}>Text + settings</button>
                <button class="btn btn-xs" disabled={candidate.preview.seed === null} onclick={() => apply(candidate, 'seed')}>
                  Text + settings + seed
                </button>
              {/if}
            </div>
          </div>
        {:else}
          {#if !promptHistory.loading}
            <p class="col-span-full text-sm opacity-50">
              {promptSearch.query.trim() ? 'No prompts have all of those tags.' : 'Generated prompts show up here.'}
            </p>
          {/if}
        {/each}
      </div>
      {#if promptHistory.loading}
        <span class="loading loading-spinner mx-auto"></span>
      {:else if !promptHistory.done}
        <!-- the next page loads as this comes into view -->
        <div class="h-px" {@attach loadWhenVisible}></div>
      {/if}
    </div>
  </div>
</div>
