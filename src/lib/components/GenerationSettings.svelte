<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { Switch } from '$lib/components/ui/switch/index.js';
  import * as Collapsible from '$lib/components/ui/collapsible/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import SeedField from './SeedField.svelte';
  import SelectMenu from './SelectMenu.svelte';
  import SliderField from './SliderField.svelte';
  import { ANIMA_SAMPLERS, ANIMA_SCHEDULERS, comfyModel, type ChoiceGuide } from '$lib/comfy';
  import { SAMPLERS } from '$lib/napi';
  import { comfyChoices, comfyOptions } from '$lib/state/comfy.svelte';
  import type { GenerationParams } from '$lib/state/generate.svelte';

  let {
    params = $bindable(),
    medium,
    model,
    lastSeed,
    onreset,
  }: { params: GenerationParams; medium: boolean; model: string; lastSeed: number | undefined; onreset: () => void } = $props();

  const isDesktop = new MediaQuery('min-width: 768px');

  // the labels and hidden choices come from sweeps of Anima, any other model lists ComfyUI's choices as they are
  const PLAIN_GUIDE: ChoiceGuide = { labels: {} };
  const comfy = $derived(comfyModel(model));
  const guides = $derived(
    comfy?.architecture === 'anima'
      ? { samplers: ANIMA_SAMPLERS, schedulers: ANIMA_SCHEDULERS }
      : { samplers: PLAIN_GUIDE, schedulers: PLAIN_GUIDE },
  );
</script>

<!-- the reset sits in the first heading's row, which is Steps or CFG when NovelAI's medium effort hides Steps -->
<div class="relative flex flex-col gap-3">
  <Button variant="ghost" size="xs" class="absolute -top-0.5 right-0" type="button" title="Reset steps, CFG and sampler to the model's defaults" onclick={onreset}>
    ↺ Reset
  </Button>
  {#if !medium}
    <SliderField label="Steps" bind:value={params.steps} min={1} max={50} />
  {/if}
  <!-- the same setting, NovelAI calls it prompt guidance and ComfyUI calls it CFG -->
  <SliderField label={comfy ? 'CFG' : 'Prompt Guidance'} bind:value={params.scale} min={0} max={10} step={0.1} />
  <div class="flex gap-2">
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <span class="text-sm font-semibold">Seed</span>
      <SeedField bind:seed={params.seed} {lastSeed} name="seed" />
    </div>
    {#if !medium}
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <span class="text-sm font-semibold">Sampler</span>
        <SelectMenu
          bind:value={params.sampler}
          options={comfy ? comfyChoices(comfyOptions.samplers, params.sampler, guides.samplers) : SAMPLERS}
          side={isDesktop.current ? 'right' : 'bottom'}
          class="w-full"
        />
      </div>
    {/if}
  </div>
  {#if comfy}
    <div class="flex flex-col gap-1">
      <span class="text-sm font-semibold">Scheduler</span>
      <SelectMenu
        bind:value={params.scheduler}
        options={comfyChoices(comfyOptions.schedulers, params.scheduler, guides.schedulers)}
        class="w-full"      />
    </div>
    {#if comfyOptions.error}<span class="text-xs text-destructive">⚠️ {comfyOptions.error}</span>{/if}
    <Collapsible.Root class="rounded-lg border">
      <Collapsible.Trigger class="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold">
        EasyCache{params.easyCache.enabled ? ' · on' : ''}
        <span class="opacity-60">▾</span>
      </Collapsible.Trigger>
      <Collapsible.Content class="flex flex-col gap-3 px-3 pb-3">
        <label class="flex items-center justify-between gap-2 text-sm">
          Skip steps that barely change, only helps with 20+ steps
          <Switch bind:checked={params.easyCache.enabled} />
        </label>
        <SliderField label="Reuse threshold" bind:value={params.easyCache.reuseThreshold} min={0} max={1} step={0.01} />
        <SliderField label="Start" bind:value={params.easyCache.startPercent} min={0} max={1} step={0.01} />
        <SliderField label="End" bind:value={params.easyCache.endPercent} min={0} max={1} step={0.01} />
      </Collapsible.Content>
    </Collapsible.Root>
  {:else if !medium}
    <SliderField label="Prompt Guidance Rescale" bind:value={params.cfg_rescale} min={0} max={1} step={0.02} />
  {/if}
</div>
