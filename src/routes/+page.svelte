<script lang="ts">
  import { Badge } from '$lib/components/ui/badge/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import { Spinner } from '$lib/components/ui/spinner/index.js';
  import BaseSidebar from '$lib/components/BaseSidebar.svelte';
  import PromptEditor from '$lib/components/PromptEditor.svelte';
  import OverlayBox from '$lib/components/OverlayBox.svelte';
  import GenerationSettings from '$lib/components/GenerationSettings.svelte';
  import ReferenceImages from '$lib/components/ReferenceImages.svelte';
  import HistoryPanel from '$lib/components/HistoryPanel.svelte';
  import { fade, slide } from 'svelte/transition';
  import { ANIMATION_MS } from '$lib/theme';
  import GenerationView from '$lib/components/GenerationView.svelte';
  import CollapseTab from '$lib/components/CollapseTab.svelte';
  import { addNewestHistory, history, historySelection, loadMoreHistory } from '$lib/state/history.svelte';
  import { onMount, tick, untrack } from 'svelte';
  import { page } from '$app/state';
  import { MediaQuery } from 'svelte/reactivity';
  import ImageSettings from '$lib/components/ImageSettings.svelte';
  import ModelBar from '$lib/components/ModelBar.svelte';
  import PromptPreview from '$lib/components/PromptPreview.svelte';
  import { comfyAddresses, settings } from '$lib/state/settings.svelte';
  import { comfyPasses, runGeneration, setupFromRecord, timingModel, type GenerationOptions } from '$lib/generation';
  import { getGenerationDetails } from '$lib/db/generations';
  import GenerationInfo from '$lib/components/GenerationInfo.svelte';
  import { registerMainPage } from '$lib/state/mainPage.svelte';
  import { characterCount } from '$lib/state/overlays.svelte';
  import { estimateGenerationSeconds, formatSeconds, GenerationProgress } from '$lib/state/generationTimes.svelte';
  import { anlasCost, MEDIUM_PARAMS, resolveModel } from '$lib/napi';
  import { account, refreshAccount } from '$lib/state/account.svelte';
  import { maxSamples, type Resolution } from '$lib/presets';
  import {
    generationSettings,
    isTurboModel,
    prompt,
    resetModelSettings,
    setupFor,
    switchModel,
    type GenerationSetup,
  } from '$lib/state/generate.svelte';
  import PresetMenus from '$lib/components/PresetMenus.svelte';
  import { comfyModel } from '$lib/comfy';
  import { referenceImages } from '$lib/state/references.svelte';
  import { anyComfyServerReachable, comfyOptions, comfyUnavailable, handleUnreachable, refreshComfyOptions, withDropdownLoras, withoutTurboLora } from '$lib/state/comfy.svelte';

  const isDesktop = new MediaQuery('min-width: 768px');

  let previewOpen = $state(false);
  let promptEditor = $state<PromptEditor>();
  let selection = $state({ start: 0, end: 0 });


  const model = $derived(resolveModel(generationSettings.model, generationSettings.effort));
  const medium = $derived(model !== generationSettings.model);
  const cost = $derived(
    anlasCost({
      model,
      ...generationSettings.size,
      steps: medium ? MEDIUM_PARAMS.steps : generationSettings.params.steps,
      samples: generationSettings.samples,
      account: account.usage,
    }),
  );

  // Anima models run on the user's own ComfyUI server, so there's no key or Anlas involved
  const comfy = $derived(!!comfyModel(generationSettings.model));
  const canGenerate = $derived(comfy ? comfyAddresses().length > 0 : cost !== null && !!settings.apiKey);

  $effect(() => {
    if (comfyAddresses().length) refreshComfyOptions();
  });

  const estimatedSeconds = $derived(
    estimateGenerationSeconds(
      timingModel(generationSettings.model, generationSettings.effort, comfyOptions.server),
      {
        steps: medium ? MEDIUM_PARAMS.steps : generationSettings.params.steps,
        ...generationSettings.size,
        samples: generationSettings.samples,
        passes: comfy ? comfyPasses(generationSettings.params.scale) : 1,
      },
      comfy ? generationSettings.model : undefined,
    ),
  );

  const estimate = $derived(estimatedSeconds === null ? '' : ` · ~${formatSeconds(estimatedSeconds)}`);

  // each Generate press is a job with the prompt and settings as they were then. ComfyUI jobs are sent right away
  // and wait in ComfyUI's own queue, NovelAI ones wait here since it takes one request at a time
  type Job = {
    readonly id: number;
    readonly options: GenerationOptions;
    readonly comfy: boolean;
    readonly size: Resolution;
    readonly controller: AbortController;
    readonly progress: GenerationProgress;
    previews: { readonly id: number; src: string | null }[];
  };

  // oldest first
  let jobs = $state<Job[]>([]);
  let nextJobId = 0;
  let novelAiQueue = Promise.resolve();
  let now = $state(0);

  $effect(() => {
    if (!jobs.length) return;
    const timer = setInterval(() => {
      now = performance.now();
      for (const job of jobs) job.progress.tick(now);
    }, 100);
    return () => clearInterval(timer);
  });

  // the button follows the oldest job, the one that finishes first
  const currentJob = $derived(jobs[0]);
  const newestJob = $derived(jobs.at(-1));
  const reversedJobs = $derived(jobs.toReversed());
  // a running NovelAI request can't be stopped, everything else can be taken back
  const canCancel = $derived(!!newestJob && (newestJob.comfy || !newestJob.progress.running));

  onMount(() => {
    if (!isDesktop.current) settings.historyOpen = false;
    if (!history.items.length) loadMoreHistory();
    // the Prompts and History tabs put prompts in the box through this, so Ctrl+Z can undo them
    return registerMainPage({ overwrite: (text) => promptEditor?.overwrite(text), goToEntry });
  });

  let feed = $state<HTMLElement>();
  let feedObserver = $state<IntersectionObserver>();

  $effect(() => {
    if (!feed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const { id, job } = (entry.target as HTMLElement).dataset;
          viewedJobId = job === undefined ? null : Number(job);
          if (id !== undefined) historySelection.entryId = Number(id);
        }
      },
      { root: feed, threshold: 0.6 },
    );
    feedObserver = observer;
    return () => observer.disconnect();
  });

  // the settings of the generation in view, shown above the feed for comparing them. a job in view shows what it
  // was queued with
  let viewedJobId = $state<number | null>(null);
  const viewedJob = $derived(jobs.find((job) => job.id === viewedJobId));
  let viewedEntry = $state<{ id: number; setup: GenerationSetup; size: Resolution; seconds: number | null } | null>(null);

  $effect(() => {
    const id = historySelection.entryId;
    if (id === null) return;
    getGenerationDetails(id).then(({ record, seconds }) => {
      if (historySelection.entryId !== id) return;
      const { setup, size } = setupFromRecord(record, untrack(() => setupFor(generationSettings.model)));
      viewedEntry = { id, setup, size, seconds };
    });
  });

  const viewedSeed = $derived.by(() => {
    const images = history.items.find((entry) => entry.id === viewedEntry?.id)?.images;
    return (images?.find((image) => image.id === focused?.imageId) ?? images?.[0])?.seed ?? null;
  });

  function observeFeedItem(el: HTMLElement) {
    const observer = feedObserver;
    if (!observer) return;
    observer.observe(el);
    return () => observer.unobserve(el);
  }

  let scrolledAway = $state(false);

  // the feed scrolls down on PC and swipes sideways on phones, like a gallery app
  const feedAxis = $derived(
    isDesktop.current
      ? ({ start: 'scrollTop', size: 'clientHeight', total: 'scrollHeight', edge: 'top' } as const)
      : ({ start: 'scrollLeft', size: 'clientWidth', total: 'scrollWidth', edge: 'left' } as const),
  );

  function onFeedScroll(e: Event & { currentTarget: HTMLElement }) {
    const el = e.currentTarget;
    const position = el[feedAxis.start];
    scrolledAway = position > el[feedAxis.size] / 2;
    if (position + el[feedAxis.size] > el[feedAxis.total] - 3 * el[feedAxis.size]) loadMoreHistory();
  }

  function scrollFeedTo(target: number) {
    const el = feed;
    if (!el) return;
    const property = feedAxis.start;
    const start = el[property];
    const startTime = performance.now();
    el.style.scrollSnapType = 'none';
    const step = (now: number) => {
      const progress = Math.min((now - startTime) / (ANIMATION_MS * 2), 1);
      el[property] = start + (target - start) * (1 - (1 - progress) ** 3);
      if (progress < 1) requestAnimationFrame(step);
      else el.style.scrollSnapType = '';
    };
    requestAnimationFrame(step);
  }

  function scrollFeedToItem(selector: string) {
    const target = feed?.querySelector(selector);
    if (!feed || !target) return;
    const edge = feedAxis.edge;
    scrollFeedTo(target.getBoundingClientRect()[edge] - feed.getBoundingClientRect()[edge] + feed[feedAxis.start]);
  }

  function scrollToEntry(id: number) {
    historySelection.entryId = id;
    scrollFeedToItem(`[data-id="${id}"]`);
  }

  // an image picked on another tab can be older than what's loaded, so history pages load until it shows up
  async function goToEntry(id: number) {
    for (let attempt = 0; attempt < 500 && !history.done && !history.items.some((entry) => entry.id === id); attempt++) {
      if (history.loading) await new Promise((resolve) => setTimeout(resolve, 50));
      else await loadMoreHistory();
    }
    await tick();
    scrollToEntry(id);
  }

  // the image of a batch shown on its own, and which side it came in from
  let focused = $state<{ entryId: number; imageId: number; direction: 1 | -1 | 0 } | null>(null);

  // moving to another generation some other way, like the history panel, closes the open image
  $effect(() => {
    const entryId = historySelection.entryId;
    untrack(() => focused && focused.entryId !== entryId && (focused = null));
  });

  // steps one image at a time in the order they're laid out, left to right then top to bottom, carrying on into the
  // next generation. from a batch's grid the first step opens its first or last image, and stepping into another
  // batch keeps showing its images one at a time
  function stepImage(direction: 1 | -1) {
    const index = history.items.findIndex((entry) => entry.id === historySelection.entryId);
    const entry = history.items[index];
    if (!entry) return stepHistory(direction);
    const edgeIndex = (images: readonly unknown[]) => (direction === 1 ? 0 : images.length - 1);
    if (entry.images.length > 1) {
      const current = focused?.entryId === entry.id ? entry.images.findIndex((image) => image.id === focused?.imageId) : -1;
      const next = current === -1 ? edgeIndex(entry.images) : current + direction;
      if (next >= 0 && next < entry.images.length) {
        focused = { entryId: entry.id, imageId: entry.images[next].id, direction: current === -1 ? 0 : direction };
        return;
      }
    }
    const nextEntry = history.items[index + direction];
    focused =
      nextEntry && nextEntry.images.length > 1
        ? { entryId: nextEntry.id, imageId: nextEntry.images[edgeIndex(nextEntry.images)].id, direction: 0 }
        : null;
    stepHistory(direction);
  }

  function stepHistory(direction: 1 | -1) {
    const index = history.items.findIndex((entry) => entry.id === historySelection.entryId) + direction;
    const next = history.items[index];
    if (next) scrollToEntry(next.id);
    // above the first entry is the generation in progress
    else if (index < 0 && jobs.length) scrollFeedTo(0);
    if (index >= history.items.length - 5) loadMoreHistory();
  }

  // how far the wheel has to turn for one image, a mouse notch is about 100 and a touchpad sends many small ones
  const WHEEL_STEP = 50;

  // on PC the wheel steps one image per turn with the same animation as the arrow keys. left to the browser, scroll
  // snapping only moves once the wheel stops, which looks like a jump, a pause and a slide when Windows' smooth
  // scrolling is off. a touchpad's momentum after a step is let go, so one flick is one image
  function stepOnWheel(element: HTMLElement) {
    let turned = 0;
    let steppedAt = 0;
    const onwheel = (e: WheelEvent) => {
      // Ctrl+wheel zooms the image
      if (!isDesktop.current || e.ctrlKey) return;
      e.preventDefault();
      const now = performance.now();
      if (now - steppedAt < ANIMATION_MS * 2) return;
      turned += e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 40 : e.deltaY;
      if (Math.abs(turned) < WHEEL_STEP) return;
      stepHistory(turned > 0 ? 1 : -1);
      turned = 0;
      steppedAt = now;
    };
    // passive: false so the browser's own scrolling can be stopped, which Svelte's handlers can't set
    element.addEventListener('wheel', onwheel, { passive: false });
    return () => element.removeEventListener('wheel', onwheel);
  }



  let drawerOpen = $state(false);
  let error = $state('');

  // queues a job with everything as it is now, so changing the prompt or settings afterwards only affects the next one
  function generateImage() {
    if (!canGenerate) return;
    drawerOpen = false;
    error = '';
    const size = { ...generationSettings.size };
    const job: Job = {
      id: nextJobId++,
      options: {
        promptText: prompt.text,
        size,
        samples: generationSettings.samples,
        setup: setupFor(generationSettings.model),
        references: comfy ? $state.snapshot(referenceImages) : undefined,
        shuffle: generationSettings.shuffleTags,
      },
      comfy,
      size,
      controller: new AbortController(),
      progress: new GenerationProgress(estimatedSeconds, generationSettings.params.steps),
      previews: Array.from({ length: generationSettings.samples }, (_, id) => ({ id, src: null })),
    };
    // the job's card goes in front of what's on screen, which stays put until the job is done
    const edge = feedAxis.edge;
    const feedStart = feed?.getBoundingClientRect()[edge] ?? 0;
    const shown = feed && [...feed.children].find((item) => item.getBoundingClientRect()[edge] >= feedStart - 1);
    const shownAt = shown?.getBoundingClientRect()[edge] ?? 0;
    jobs.push(job);
    // the reactive copy, so progress shows up as it comes in
    const queued = jobs[jobs.length - 1];
    if (!settings.scrollWhenFinished) tick().then(() => scrollFeedTo(0));
    else if (shown) tick().then(() => feed && (feed[feedAxis.start] += shown.getBoundingClientRect()[edge] - shownAt));
    if (queued.comfy) runJob(queued);
    else novelAiQueue = novelAiQueue.then(() => runJob(queued));
  }

  async function runJob(job: Job) {
    const signal = job.controller.signal;
    // a NovelAI job taken back while it was waiting never starts
    if (signal.aborted) return removeJob(job);
    // an address that doesn't answer would otherwise leave the job waiting until the connection gives up
    if (job.comfy && !(await anyComfyServerReachable())) {
      comfyUnavailable.open = true;
      return removeJob(job);
    }
    job.progress.start((now = performance.now()));
    let finishedId: number | undefined;
    try {
      await runGeneration(
        {
          signal,
          onpreview: settings.streamGeneration
            ? (image, index) => {
                const slot = job.previews[index];
                if (!slot) return;
                const previous = slot.src;
                slot.src = image instanceof Blob ? URL.createObjectURL(image) : `data:${imageMime(image)};base64,${image}`;
                if (previous?.startsWith('blob:')) URL.revokeObjectURL(previous);
              }
            : undefined,
          onprogress: job.progress.onprogress,
          onstage: job.progress.onstage,
        },
        job.options,
      );
      refreshAccount();
      await addNewestHistory();
      finishedId = history.items[0]?.id;
    } catch (e) {
      // a cancelled job fails as interrupted, which is what was asked for
      if (!signal.aborted && !handleUnreachable(e)) error = e instanceof Error ? e.message : String(e);
    } finally {
      removeJob(job);
    }
    // the feed only moves to a generation once its image is in
    if (settings.scrollWhenFinished && finishedId !== undefined) tick().then(() => scrollToEntry(finishedId));
  }

  // undoable on a computer, a phone would pop up its keyboard for the focus that takes
  function editPrompt(text: string) {
    if (text === prompt.text) return;
    if (promptEditor) promptEditor.overwrite(text);
    else prompt.text = text;
  }

  function changeModel(model: string) {
    switchModel(model);
    if (isTurboModel(model)) editPrompt(withoutTurboLora(prompt.text));
  }

  function removeJob(job: Job) {
    for (const preview of job.previews) {
      if (preview.src?.startsWith('blob:')) URL.revokeObjectURL(preview.src);
    }
    const index = jobs.findIndex((queued) => queued.id === job.id);
    if (index !== -1) jobs.splice(index, 1);
  }

  // takes back the newest job: one still waiting here goes at once, a ComfyUI one is taken out of ComfyUI's queue or
  // interrupted and goes once that's done
  function cancelNewest() {
    const job = newestJob;
    if (!job || !canCancel) return;
    job.controller.abort();
    if (!job.progress.running) removeJob(job);
  }

  const imageMime = (base64: string) =>
    base64.startsWith('/9j/') ? 'image/jpeg' : base64.startsWith('iVBOR') ? 'image/png' : 'image/webp';

  function onkeydown(e: KeyboardEvent) {
    // the gallery handles its own keys
    if (page.route.id !== '/') return;
    const target = e.target as HTMLElement;
    const isField = target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;
    // Bits UI's dialogs and menus are divs with a role rather than a dialog element
    const overlayOpen = document.querySelector('dialog[open], [role="dialog"], [role="menu"], [role="listbox"]');
    if (e.isComposing || target.closest('dialog, [popover], [role="dialog"], [role="menu"], [role="listbox"]') || overlayOpen) return;

    const generatesFromHere = isField ? isDesktop.current : !target.closest('button, a, [role="button"]');
    if (e.key === 'Enter' && !e.shiftKey && generatesFromHere) {
      e.preventDefault();
      // holding Enter repeats the key, which would queue a job for every repeat
      if (!e.repeat) generateImage();
    } else if (e.key === 'Escape' && !e.repeat && !e.defaultPrevented) {
      // same as the Cancel button, the prompt box's suggestion list takes Escape first when it's open
      cancelNewest();
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !isField) {
      e.preventDefault();
      stepImage(e.key === 'ArrowRight' ? 1 : -1);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !isField) {
      e.preventDefault();
      focused = null;
      stepHistory(e.key === 'ArrowDown' ? 1 : -1);
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="flex h-full">
  <BaseSidebar bind:open={drawerOpen} icon="🪶" title="prompt">
    <OverlayBox text={prompt.text} onedit={editPrompt} />

    <PromptEditor
      bind:this={promptEditor}
      bind:value={prompt.text}
      bind:selection
      placeholder="Tags"
      countTags={characterCount(prompt.text)}
    />

    <div class="flex items-center gap-1">
      <PresetMenus model={generationSettings.model} bind:quality={generationSettings.quality} bind:ucPreset={generationSettings.ucPreset} />
      <!-- pointerdown is cancelled so the prompt box keeps focus and a phone keeps its keyboard -->
      <div class="ml-auto flex">
        <Button variant="ghost" size="icon-xs" title="Undo" onpointerdown={(e) => e.preventDefault()} onclick={() => promptEditor?.undo()}>
          ⏪
        </Button>
        <Button variant="ghost" size="icon-xs" title="Redo" onpointerdown={(e) => e.preventDefault()} onclick={() => promptEditor?.redo()}>
          ⏩
        </Button>
      </div>
      <button
        class="ml-auto cursor-pointer text-xs underline decoration-dotted opacity-50 hover:opacity-80"
        onclick={() => (previewOpen = true)}
      >
        show full prompt
      </button>
    </div>

    <ModelBar
      model={generationSettings.model}
      bind:effort={generationSettings.effort}
      bind:mode={generationSettings.mode}
      loras={generationSettings.loras}
      onmodelchange={changeModel}
      onloraschange={(loras) => editPrompt(withDropdownLoras(prompt.text, loras))}
    />

    <ImageSettings
      bind:size={generationSettings.size}
      bind:samples={generationSettings.samples}
      limit={(size) => maxSamples(size.width, size.height, comfy)}
    />

    <GenerationSettings
      bind:params={generationSettings.params}
      {medium}
      model={generationSettings.model}
      lastSeed={history.items[0]?.images[0]?.seed}
      onreset={resetModelSettings}
    />

    {#if comfy}
      <ReferenceImages />
    {/if}
    {#snippet footer()}
      <div class="flex gap-2">
        <Button
          variant={generationSettings.shuffleTags ? 'default' : 'outline'}
          size="icon"
          title="Shuffle the order of the general tags in each line for every generation. The prompt box isn't changed, the order that was sent is in the image's Text"
          aria-pressed={generationSettings.shuffleTags}
          onclick={() => (generationSettings.shuffleTags = !generationSettings.shuffleTags)}
        >
          🔀
        </Button>
        <!-- while jobs run it shows the oldest one, and pressing it queues another with what's set now -->
        <Button class="relative min-w-0 flex-1 overflow-hidden"
         
          disabled={!canGenerate}
          title={currentJob ? 'Queue another generation with the prompt and settings as they are now' : undefined}
          onclick={generateImage}>
          {#if currentJob}
            {@const progress = currentJob.progress.fraction(now)}
            {@const status = currentJob.progress.status(now)}
            {#if progress !== null}
              <span class="absolute inset-y-0 left-0 bg-primary/40 transition-[width] duration-100 ease-linear" style:width="{progress * 100}%"></span>
            {/if}
            <Spinner class="relative" />
            <span class="relative">
              Generating{status ? ` · ${status}` : '…'}{jobs.length > 1 ? ` · +${jobs.length - 1} queued` : ''}
            </span>
          {:else if comfy}
            {comfyAddresses().length ? `Generate · ComfyUI${estimate}` : 'No ComfyUI server set'}
          {:else if !settings.apiKey}
            No API key set
          {:else}
            Generate · {cost === null ? 'Too large' : `${cost === 0 ? 'Free' : `${cost} Anlas`}${estimate}`}
          {/if}
        </Button>
        <!-- NovelAI can't stop a request it's already working on, so its Cancel only shows while one could be taken back -->
        {#if comfy || canCancel}
          <Button variant="destructive" title="Cancel the most recently queued generation" disabled={!canCancel} onclick={cancelNewest}>
            Cancel
          </Button>
        {/if}
      </div>
    {/snippet}
  </BaseSidebar>

  <section class="flex h-full min-w-0 flex-1 max-md:pb-15">
    <div class="relative flex min-w-0 flex-1 flex-col">
      {#if viewedJob?.options.setup}
        <GenerationInfo setup={viewedJob.options.setup} size={viewedJob.size} seed={viewedJob.options.setup.params.seed} seconds={null} />
      {:else if viewedEntry}
        <GenerationInfo setup={viewedEntry.setup} size={viewedEntry.size} seed={viewedSeed} seconds={viewedEntry.seconds} />
      {/if}
      {#if history.items.length || jobs.length}
        <div
          bind:this={feed}
          class={[
            'flex min-h-0 flex-1 snap-mandatory [overflow-anchor:none] [scrollbar-width:none]',
            isDesktop.current ? 'snap-y flex-col gap-[10dvh] overflow-y-auto' : 'snap-x gap-4 overflow-x-auto',
            // while a batch's image is open on a phone, a swipe steps to the next image instead of the next generation
            focused && !isDesktop.current && 'overflow-hidden!',
          ]}
          onscroll={onFeedScroll}
          {@attach stepOnWheel}
        >
          <!-- every job has a card of its own, the newest on top like the history under them -->
          {#each reversedJobs as job (job.id)}
            {@const status = job.progress.status(now)}
            <div class="relative h-full w-full shrink-0 snap-start snap-always" data-job={job.id} {@attach observeFeedItem}>
              <GenerationView pending size={job.size} images={job.previews} prompt={job.options.promptText} />
              {#if status}
                <Badge variant="secondary" class="absolute top-3 left-1/2 -translate-x-1/2 text-sm whitespace-nowrap">{status}</Badge>
              {/if}
            </div>
          {/each}
          {#each history.items as entry (entry.id)}
            <div class="h-full w-full shrink-0 snap-start snap-always" data-id={entry.id} {@attach observeFeedItem}>
              <GenerationView
                images={entry.images}
                size={entry}
                prompt={entry.prompt_text}
                focusedId={focused?.entryId === entry.id ? focused.imageId : null}
                slideDirection={focused?.entryId === entry.id ? focused.direction : 0}
                onfocus={(imageId) => (focused = imageId === null ? null : { entryId: entry.id, imageId, direction: 0 })}
                onswipe={stepImage}
              />
            </div>
          {/each}
        </div>
      {:else}
        <p class="grid flex-1 place-items-center opacity-50">No generations yet!</p>
      {/if}

      {#if scrolledAway}
        <div class="absolute top-8 left-1/2 -translate-x-1/2" transition:fade={{ duration: ANIMATION_MS }}>
          <Button variant="outline" size="sm" onclick={() => scrollFeedTo(0)}>
            {isDesktop.current ? '⬆️' : '⬅️'} Newest
          </Button>
        </div>
      {/if}

      {#if error}
        <div class="absolute inset-x-2 bottom-2 rounded-lg border border-destructive/40 bg-destructive/15 p-3 text-sm text-destructive">{error}</div>
      {/if}
    </div>

    <div class="relative z-20 h-full">
      <CollapseTab
        side="left"
        title={settings.historyOpen ? 'Hide history' : 'Show history'}
        onclick={() => (settings.historyOpen = !settings.historyOpen)}
      >
        🕘
      </CollapseTab>
      {#if settings.historyOpen}
        <div class="h-full" transition:slide={{ axis: 'x', duration: ANIMATION_MS }}>
          <!-- running jobs sit on top as placeholders, newest first like the feed -->
          <HistoryPanel
            pending={reversedJobs}
            {now}
            onselect={scrollToEntry}
            onselectpending={(id) => scrollFeedToItem(`[data-job="${id}"]`)}
          />
        </div>
      {/if}
    </div>
  </section>
</div>

<PromptPreview bind:open={previewOpen} />
