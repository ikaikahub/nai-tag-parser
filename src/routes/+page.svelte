<script lang="ts">
  import BaseSidebar from '$lib/components/BaseSidebar.svelte';
  import PromptEditor from '$lib/components/PromptEditor.svelte';
  import FavouritesBar from '$lib/components/FavouritesBar.svelte';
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
  import { comfyPasses, runGeneration, timingModel } from '$lib/generation';
  import { registerMainPage } from '$lib/state/mainPage.svelte';
  import { estimateGenerationSeconds } from '$lib/state/generationTimes.svelte';
  import { anlasCost, MEDIUM_PARAMS, resolveModel } from '$lib/napi';
  import { account, refreshAccount } from '$lib/state/account.svelte';
  import { maxSamples, type Resolution } from '$lib/presets';
  import { generationSettings, prompt, resetModelSettings, switchLora, switchModel } from '$lib/state/generate.svelte';
  import PresetMenus from '$lib/components/PresetMenus.svelte';
  import { animaModel } from '$lib/comfy';
  import { refreshComfyOptions } from '$lib/state/comfy.svelte';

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

  const formatSeconds = (seconds: number) =>
    seconds < 60 ? `${seconds.toFixed(1)}s` : `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`;

  const estimate = $derived(estimatedSeconds === null ? '' : ` · ~${formatSeconds(estimatedSeconds)}`);

  // steps reported by the backend, and while there are none (NovelAI without streaming) the time against the estimate
  // the stage the steps came from, so the step count goes away once ComfyUI moves on to decoding
  let stepProgress = $state<{ step: number; steps: number; stage: string | null } | null>(null);
  // the node ComfyUI is running, NovelAI never sends one
  let stage = $state<string | null>(null);
  let generationStart = $state(0);
  let generationEstimate = $state<number | null>(null);
  let estimatedStepSeconds = $state<number | null>(null);
  let samplingSince = $state(0);
  // time spent loading or waiting behind other jobs, which the estimate leaves out, so the bar and countdown wait
  let waitingMs = $state(0);
  let now = $state(0);

  // a model whose loader is cached can still have to move back onto the GPU, which happens inside the sampler
  // before its first step. a first step taking over two steps' time is that
  const waiting = $derived(
    !!stage?.startsWith('Loading') ||
      stage === 'Waiting in queue' ||
      (stage === 'Sampling' &&
        stepProgress?.stage !== 'Sampling' &&
        estimatedStepSeconds !== null &&
        (now - samplingSince) / 1000 > 2 * estimatedStepSeconds),
  );

  $effect(() => {
    if (!generating) return;
    const timer = setInterval(() => {
      const time = performance.now();
      if (waiting) waitingMs += time - now;
      now = time;
    }, 100);
    return () => clearInterval(timer);
  });

  const elapsedSeconds = $derived((now - generationStart - waitingMs) / 1000);

  // the bar moves smoothly with the time against the estimate, the same as the countdown, and stops short of
  // full so a slow run doesn't look finished. a model's first run has no estimate yet, so it follows the steps
  const progressFraction = $derived.by(() => {
    if (generationEstimate !== null) return Math.min(elapsedSeconds / generationEstimate, 0.95);
    return stepProgress ? stepProgress.step / stepProgress.steps : null;
  });

  // ComfyUI's current node and its step, then the estimate counting down, which waits while a model loads or the
  // job waits in the queue
  const status = $derived.by(() => {
    if (waiting) return stage === 'Sampling' ? 'Loading model' : stage;
    const steps = stepProgress && stepProgress.stage === stage ? `${stepProgress.step}/${stepProgress.steps}` : null;
    const remaining = generationEstimate === null ? null : generationEstimate - elapsedSeconds;
    const countdown = remaining === null ? null : remaining > 0 ? `~${formatSeconds(remaining)} left` : 'almost done';
    return [[stage, steps].filter(Boolean).join(' '), countdown].filter(Boolean).join(' · ') || null;
  });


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
    else if (index < 0 && pending) scrollFeedTo(0);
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

  let generating = $state(false);
  // only ComfyUI can stop a job, NovelAI has no cancel
  let generationController: AbortController | null = null;
  let error = $state('');

  async function generateImage() {
    if (generating || !canGenerate) return;
    drawerOpen = false;
    generating = true;
    error = '';
    pending = { size: { ...generationSettings.size }, previews: Array.from({ length: generationSettings.samples }, () => null) };
    stepProgress = null;
    stage = null;
    generationEstimate = estimatedSeconds;
    estimatedStepSeconds = comfy && estimatedSeconds !== null ? estimatedSeconds / generationSettings.params.steps : null;
    waitingMs = 0;
    generationStart = now = performance.now();
    tick().then(() => scrollFeedTo(0));
    const cancelled = (generationController = new AbortController()).signal;
    try {
      await runGeneration({
        signal: cancelled,
        onpreview: settings.streamGeneration ? showPreview : undefined,
        onprogress: (step, steps) => (stepProgress = { step, steps, stage }),
        onstage: (current) => {
          if (current === 'Sampling') samplingSince = performance.now();
          stage = current;
        },
      });
      refreshAccount();
      await addNewestHistory();
    } catch (e) {
      // a cancelled job fails as interrupted, which is what was asked for
      if (!cancelled.aborted) error = e instanceof Error ? e.message : String(e);
    } finally {
      generationController = null;
      generating = false;
      pending = null;
    }
  }

  let pending = $state<{ size: Resolution; previews: (string | null)[] } | null>(null);

  function showPreview(image: string, index: number) {
    if (pending) pending.previews[index] = `data:${imageMime(image)};base64,${image}`;
  }

  const imageMime = (base64: string) =>
    base64.startsWith('/9j/') ? 'image/jpeg' : base64.startsWith('iVBOR') ? 'image/png' : 'image/webp';

  function onkeydown(e: KeyboardEvent) {
    // the gallery handles its own keys
    if (page.route.id !== '/') return;
    const target = e.target as HTMLElement;
    const isField = target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;
    if (e.isComposing || target.closest('dialog, [popover]') || document.querySelector('dialog[open]')) return;

    const generatesFromHere = isField ? isDesktop.current : !target.closest('button, a, [role="button"]');
    if (e.key === 'Enter' && !e.shiftKey && generatesFromHere) {
      e.preventDefault();
      generateImage();
    } else if (['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key) && !isField) {
      e.preventDefault();
      stepHistory(e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1);
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="flex h-full">
  <BaseSidebar bind:open={drawerOpen} icon="🪶" title="prompt">
    <ModelBar
      model={generationSettings.model}
      bind:effort={generationSettings.effort}
      bind:mode={generationSettings.mode}
      lora={generationSettings.lora}
      bind:loraStrength={generationSettings.loraStrength}
      onmodelchange={switchModel}
      onlorachange={switchLora}
    />

    <FavouritesBar bind:value={prompt.text} bind:selection />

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
        <button class="btn btn-primary relative min-w-0 flex-1 overflow-hidden" disabled={generating || !canGenerate} onclick={generateImage}>
          {#if generating && progressFraction !== null}
            <span class="absolute inset-y-0 left-0 bg-primary/40 transition-[width] duration-100 ease-linear" style:width="{progressFraction * 100}%"></span>
          {/if}
          {#if generating}<span class="loading loading-spinner loading-sm relative"></span>{/if}
          {#if generating}
            <span class="relative">Generating{status ? ` · ${status}` : '…'}</span>
          {:else if comfy}
            {settings.comfyAddress.trim() ? `Generate · ComfyUI${estimate}` : 'No ComfyUI address set'}
          {:else if !settings.apiKey}
            No API key set
          {:else}
            Generate · {cost === null ? 'Too large' : `${cost === 0 ? 'Free' : `${cost} Anlas`}${estimate}`}
          {/if}
        </button>
        {#if comfy}
          <button class="btn btn-error" title="Cancel generation" disabled={!generating} onclick={() => generationController?.abort()}>
            Cancel
          </button>
        {/if}
      </div>
    {/snippet}
  </BaseSidebar>

  <section class="flex h-full min-w-0 flex-1 max-md:pb-15">
    <div class="relative min-w-0 flex-1">
      {#if history.items.length || pending}
        <div
          bind:this={feed}
          class={[
            'flex h-full snap-mandatory [overflow-anchor:none] [scrollbar-width:none]',
            isDesktop.current ? 'snap-y flex-col gap-[10dvh] overflow-y-auto' : 'snap-x gap-4 overflow-x-auto',
          ]}
          onscroll={onFeedScroll}
          {@attach stepOnWheel}
        >
          {#if pending}
            <div class="h-full w-full shrink-0 snap-start snap-always">
              <GenerationView
                pending
                size={pending.size}
                images={pending.previews.map((src, index) => ({ id: index, src }))}
              />
            </div>
          {/if}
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
