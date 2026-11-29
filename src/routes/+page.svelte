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
  import { goto, replaceState } from '$app/navigation';
  import { MediaQuery } from 'svelte/reactivity';
  import ImageSettings from '$lib/components/ImageSettings.svelte';
  import ModelBar from '$lib/components/ModelBar.svelte';
  import SelectMenu from '$lib/components/SelectMenu.svelte';
  import PromptPreview from '$lib/components/PromptPreview.svelte';
  import PromptGenerator from '$lib/components/PromptGenerator.svelte';
  import HistorySearch from '$lib/components/HistorySearch.svelte';
  import { settings } from '$lib/state/settings.svelte';
  import { comfyPasses, restoreGenerationSettings, runGeneration, timingModel } from '$lib/generation';
  import { getGenerationDetails } from '$lib/db/generations';
  import type { RestoreMode } from '$lib/state/favourites.svelte';
  import { estimateGenerationSeconds } from '$lib/state/generationTimes.svelte';
  import { anlasCost, MEDIUM_PARAMS, resolveModel } from '$lib/napi';
  import { account, refreshAccount } from '$lib/state/account.svelte';
  import { maxSamples, qualityTags, UC_PRESETS, type Resolution } from '$lib/presets';
  import { generationSettings, prompt, resetParams, switchLora, switchModel } from '$lib/state/generate.svelte';
  import { animaModel } from '$lib/comfy';
  import { refreshComfyOptions } from '$lib/state/comfy.svelte';

  const isDesktop = new MediaQuery('min-width: 768px');

  let previewOpen = $state(false);
  let generatorOpen = $state(false);
  let searchOpen = $state(false);
  let promptEditor = $state<PromptEditor>();
  let selection = $state({ start: 0, end: 0 });

  const ucPresets = $derived(UC_PRESETS[generationSettings.model] ?? []);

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
    // the favourites page's Go to image comes back here with the entry to scroll to
    const entry = page.url.searchParams.get('entry');
    if (entry) {
      replaceState('/', {});
      goToEntry(Number(entry));
    } else if (!history.items.length) loadMoreHistory();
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

  // a search result can be older than what's loaded, so history pages load until it shows up
  async function useFromHistory(text: string, generationId: number, mode: RestoreMode) {
    promptEditor?.overwrite(text);
    if (mode !== 'text') restoreGenerationSettings((await getGenerationDetails(generationId)).record, mode === 'seed');
  }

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
    if (index >= history.items.length - 5) loadMoreHistory();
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
      <SelectMenu
        bind:value={generationSettings.quality}
        options={[
          { value: 'standard', label: 'Quality: Standard' },
          { value: 'none', label: 'Quality: None' },
        ]}
        buttonClass="btn-ghost btn-xs"
        title={generationSettings.quality === 'standard' ? qualityTags(generationSettings.model) : 'No quality tags'}
      />
      <SelectMenu
        bind:value={generationSettings.ucPreset}
        options={ucPresets.map((preset) => ({ value: preset.id, label: `UC: ${preset.label}` }))}
        buttonClass="btn-ghost btn-xs"
        title={ucPresets.find((preset) => preset.id === generationSettings.ucPreset)?.tags || 'No UC preset tags'}
      />
      <button class="btn btn-ghost btn-xs btn-square ml-auto" title="Generate a prompt" onclick={() => (generatorOpen = true)}>
        🍆
      </button>
      <button
        class="cursor-pointer text-xs underline decoration-dotted opacity-50 hover:opacity-80"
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
      onreset={resetParams}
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
      <CollapseTab side="left" class="mt-9" title="Search history" onclick={() => (searchOpen = true)}>🔍</CollapseTab>
      <CollapseTab side="left" class="mt-18" title="Favourites" onclick={() => goto('/favourites')}>💖</CollapseTab>
      {#if settings.historyOpen}
        <div class="h-full" transition:slide={{ axis: 'x', duration: ANIMATION_MS }}>
          <HistoryPanel onselect={scrollToEntry} />
        </div>
      {/if}
    </div>
  </section>
</div>

<PromptPreview bind:open={previewOpen} />
<PromptGenerator bind:open={generatorOpen} onapply={(text) => promptEditor?.overwrite(text)} />
<HistorySearch bind:open={searchOpen} onuse={useFromHistory} ongoto={goToEntry} />
