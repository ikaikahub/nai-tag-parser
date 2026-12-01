<script lang="ts">
  import BaseSidebar from '$lib/components/BaseSidebar.svelte';
  import PromptEditor from '$lib/components/PromptEditor.svelte';
  import OverlayBox from '$lib/components/OverlayBox.svelte';
  import GenerationSettings from '$lib/components/GenerationSettings.svelte';
  import HistoryPanel from '$lib/components/HistoryPanel.svelte';
  import { fade, slide } from 'svelte/transition';
  import { ANIMATION_MS } from '$lib/theme';
  import GenerationView from '$lib/components/GenerationView.svelte';
  import CollapseTab from '$lib/components/CollapseTab.svelte';
  import { addNewestHistory, history, historySelection, loadMoreHistory } from '$lib/state/history.svelte';
  import { onMount, tick } from 'svelte';
  import { page } from '$app/state';
  import { MediaQuery } from 'svelte/reactivity';
  import ImageSettings from '$lib/components/ImageSettings.svelte';
  import ModelBar from '$lib/components/ModelBar.svelte';
  import PromptPreview from '$lib/components/PromptPreview.svelte';
  import { settings } from '$lib/state/settings.svelte';
  import { comfyPasses, runGeneration, timingModel, type GenerationOptions } from '$lib/generation';
  import { registerMainPage } from '$lib/state/mainPage.svelte';
  import { estimateGenerationSeconds, formatSeconds, GenerationProgress } from '$lib/state/generationTimes.svelte';
  import { anlasCost, MEDIUM_PARAMS, resolveModel } from '$lib/napi';
  import { account, refreshAccount } from '$lib/state/account.svelte';
  import { maxSamples, type Resolution } from '$lib/presets';
  import { generationSettings, prompt, resetModelSettings, setupFor, switchLora, switchModel } from '$lib/state/generate.svelte';
  import PresetMenus from '$lib/components/PresetMenus.svelte';
  import { animaModel, comfyReachable } from '$lib/comfy';
  import { comfyUnavailable, handleUnreachable, refreshComfyOptions } from '$lib/state/comfy.svelte';
  import { suggestOverlays } from '$lib/state/overlays.svelte';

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
  const comfy = $derived(!!animaModel(generationSettings.model));
  const canGenerate = $derived(comfy ? !!settings.comfyAddress.trim() : cost !== null && !!settings.apiKey);

  $effect(() => {
    void settings.comfyAddress;
    if (comfy) refreshComfyOptions();
  });

  const estimatedSeconds = $derived(
    estimateGenerationSeconds(timingModel(generationSettings.model, generationSettings.effort), {
      steps: medium ? MEDIUM_PARAMS.steps : generationSettings.params.steps,
      ...generationSettings.size,
      samples: generationSettings.samples,
      passes: comfy ? comfyPasses(generationSettings.params.scale) : 1,
    }),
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
    previews: (string | null)[];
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
          if (entry.isIntersecting) historySelection.entryId = Number((entry.target as HTMLElement).dataset.id);
        }
      },
      { root: feed, threshold: 0.6 },
    );
    feedObserver = observer;
    return () => observer.disconnect();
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

  function scrollToEntry(id: number) {
    historySelection.entryId = id;
    const target = feed?.querySelector(`[data-id="${id}"]`);
    if (!feed || !target) return;
    const edge = feedAxis.edge;
    scrollFeedTo(target.getBoundingClientRect()[edge] - feed.getBoundingClientRect()[edge] + feed[feedAxis.start]);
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
      options: { promptText: prompt.text, size, samples: generationSettings.samples, setup: setupFor(generationSettings.model) },
      comfy,
      size,
      controller: new AbortController(),
      progress: new GenerationProgress(estimatedSeconds, generationSettings.params.steps),
      previews: Array.from({ length: generationSettings.samples }, () => null),
    };
    jobs.push(job);
    // the reactive copy, so progress shows up as it comes in
    const queued = jobs[jobs.length - 1];
    tick().then(() => scrollFeedTo(0));
    if (queued.comfy) runJob(queued);
    else novelAiQueue = novelAiQueue.then(() => runJob(queued));
  }

  async function runJob(job: Job) {
    const signal = job.controller.signal;
    // a NovelAI job taken back while it was waiting never starts
    if (signal.aborted) return removeJob(job);
    // an address that doesn't answer would otherwise leave the job waiting until the connection gives up
    if (job.comfy && !(await comfyReachable(settings.comfyAddress))) {
      comfyUnavailable.open = true;
      return removeJob(job);
    }
    job.progress.start((now = performance.now()));
    try {
      await runGeneration(
        {
          signal,
          onpreview: settings.streamGeneration ? (image, index) => (job.previews[index] = `data:${imageMime(image)};base64,${image}`) : undefined,
          onprogress: job.progress.onprogress,
          onstage: job.progress.onstage,
        },
        job.options,
      );
      refreshAccount();
      await addNewestHistory();
      if (job.options.promptText) suggestOverlays(job.options.promptText);
    } catch (e) {
      // a cancelled job fails as interrupted, which is what was asked for
      if (!signal.aborted && !handleUnreachable(e)) error = e instanceof Error ? e.message : String(e);
    } finally {
      removeJob(job);
    }
  }

  // undoable on a computer, a phone would pop up its keyboard for the focus that takes
  function editPrompt(text: string) {
    if (text === prompt.text) return;
    if (isDesktop.current && promptEditor) promptEditor.overwrite(text);
    else prompt.text = text;
  }

  function removeJob(job: Job) {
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
    } else if (['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key) && !isField) {
      e.preventDefault();
      stepHistory(e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1);
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="flex h-full">
  <BaseSidebar bind:open={drawerOpen} icon="🪶" title="prompt">
    <OverlayBox text={prompt.text} onedit={editPrompt} />

    <PromptEditor bind:this={promptEditor} bind:value={prompt.text} bind:selection placeholder="Tags" />

    <div class="flex items-center gap-1">
      <PresetMenus model={generationSettings.model} bind:quality={generationSettings.quality} bind:ucPreset={generationSettings.ucPreset} />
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
      lora={generationSettings.lora}
      bind:loraStrength={generationSettings.loraStrength}
      onmodelchange={switchModel}
      onlorachange={switchLora}
    />

    <ImageSettings
      bind:size={generationSettings.size}
      bind:samples={generationSettings.samples}
      limit={(size) => maxSamples(size.width, size.height)}
    />

    <GenerationSettings
      bind:params={generationSettings.params}
      {medium}
      {comfy}
      lastSeed={history.items[0]?.images[0]?.seed}
      onreset={resetModelSettings}
    />
    {#snippet footer()}
      <div class="flex gap-2">
        <!-- while jobs run it shows the oldest one, and pressing it queues another with what's set now -->
        <button
          class="btn btn-primary relative min-w-0 flex-1 overflow-hidden"
          disabled={!canGenerate}
          title={currentJob ? 'Queue another generation with the prompt and settings as they are now' : undefined}
          onclick={generateImage}
        >
          {#if currentJob}
            {@const progress = currentJob.progress.fraction(now)}
            {@const status = currentJob.progress.status(now)}
            {#if progress !== null}
              <span class="absolute inset-y-0 left-0 bg-primary/40 transition-[width] duration-100 ease-linear" style:width="{progress * 100}%"></span>
            {/if}
            <span class="loading loading-spinner loading-sm relative"></span>
            <span class="relative">
              Generating{status ? ` · ${status}` : '…'}{jobs.length > 1 ? ` · +${jobs.length - 1} queued` : ''}
            </span>
          {:else if comfy}
            {settings.comfyAddress.trim() ? `Generate · ComfyUI${estimate}` : 'No ComfyUI address set'}
          {:else if !settings.apiKey}
            No API key set
          {:else}
            Generate · {cost === null ? 'Too large' : `${cost === 0 ? 'Free' : `${cost} Anlas`}${estimate}`}
          {/if}
        </button>
        <!-- NovelAI can't stop a request it's already working on, so its Cancel only shows while one could be taken back -->
        {#if comfy || canCancel}
          <button class="btn btn-error" title="Cancel the most recently queued generation" disabled={!canCancel} onclick={cancelNewest}>
            Cancel
          </button>
        {/if}
      </div>
    {/snippet}
  </BaseSidebar>

  <section class="flex h-full min-w-0 flex-1 max-md:pb-15">
    <div class="relative min-w-0 flex-1">
      {#if history.items.length || jobs.length}
        <div
          bind:this={feed}
          class={[
            'flex h-full snap-mandatory [overflow-anchor:none] [scrollbar-width:none]',
            isDesktop.current ? 'snap-y flex-col gap-[10dvh] overflow-y-auto' : 'snap-x gap-4 overflow-x-auto',
          ]}
          onscroll={onFeedScroll}
          {@attach stepOnWheel}
        >
          <!-- every job has a card of its own, the newest on top like the history under them -->
          {#each jobs.toReversed() as job (job.id)}
            {@const status = job.progress.status(now)}
            <div class="relative h-full w-full shrink-0 snap-start snap-always">
              <GenerationView pending size={job.size} images={job.previews.map((src, index) => ({ id: index, src }))} />
              {#if status}
                <span class="badge absolute top-3 left-1/2 -translate-x-1/2 bg-base-300/80 text-sm whitespace-nowrap">{status}</span>
              {/if}
            </div>
          {/each}
          {#each history.items as entry (entry.id)}
            <div class="h-full w-full shrink-0 snap-start snap-always" data-id={entry.id} {@attach observeFeedItem}>
              <GenerationView images={entry.images} size={entry} />
            </div>
          {/each}
        </div>
      {:else}
        <p class="grid h-full place-items-center opacity-50">No generations yet!</p>
      {/if}

      {#if scrolledAway}
        <button
          class="btn btn-sm absolute top-2 left-1/2 -translate-x-1/2"
          transition:fade={{ duration: ANIMATION_MS }}
          onclick={() => scrollFeedTo(0)}
        >
          {isDesktop.current ? '⬆️' : '⬅️'} Newest
        </button>
      {/if}

      {#if error}
        <div class="alert alert-error absolute inset-x-2 bottom-2">{error}</div>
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
          <HistoryPanel onselect={scrollToEntry} />
        </div>
      {/if}
    </div>
  </section>
</div>

<PromptPreview bind:open={previewOpen} />
