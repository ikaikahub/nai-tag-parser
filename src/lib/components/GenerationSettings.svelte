<script lang="ts">
  import SelectMenu from './SelectMenu.svelte';
  import SliderField from './SliderField.svelte';
  import { ANIMA_SAMPLERS, ANIMA_SCHEDULERS } from '$lib/comfy';
  import { SAMPLERS } from '$lib/napi';
  import { comfyChoices, comfyOptions } from '$lib/state/comfy.svelte';
  import type { GenerationParams } from '$lib/state/generate.svelte';

  let {
    params = $bindable(),
    medium,
    comfy,
    lastSeed,
    onreset,
  }: { params: GenerationParams; medium: boolean; comfy: boolean; lastSeed: number | undefined; onreset: () => void } = $props();
</script>

<!-- the reset sits in the first heading's row, which is Steps or CFG when NovelAI's medium effort hides Steps -->
<div class="relative flex flex-col gap-3">
  <button type="button" class="btn btn-ghost btn-xs absolute -top-0.5 right-0" title="Reset steps, CFG and sampler to the model's defaults" onclick={onreset}>
    ↺ Reset
  </button>
  {#if !medium}
    <SliderField label="Steps" bind:value={params.steps} min={1} max={50} />
  {/if}
  <!-- the same setting, NovelAI calls it prompt guidance and ComfyUI calls it CFG -->
  <SliderField label={comfy ? 'CFG' : 'Prompt Guidance'} bind:value={params.scale} min={0} max={10} step={0.1} />
  <div class="flex gap-2">
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <span class="text-sm font-semibold">Seed</span>
      <div class="join">
        <input class="input input-sm join-item w-full" type="number" name="seed" placeholder="Random" bind:value={params.seed} />
        <button
          type="button"
          class={['btn btn-sm join-item', params.seed !== null && 'btn-active']}
          title={params.seed !== null ? 'Back to a random seed' : "Use last generation's seed"}
          disabled={params.seed === null && lastSeed === undefined}
          onclick={() => (params.seed = params.seed !== null ? null : (lastSeed ?? null))}
        >
          🌱
        </button>
      </div>
    </div>
    {#if !medium}
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <span class="text-sm font-semibold">Sampler</span>
        <SelectMenu
          bind:value={params.sampler}
          options={comfy ? comfyChoices(comfyOptions.samplers, params.sampler, ANIMA_SAMPLERS) : SAMPLERS}
          buttonClass="btn-sm w-full"        />
      </div>
    {/if}
  </div>
  {#if comfy}
    <div class="flex flex-col gap-1">
      <span class="text-sm font-semibold">Scheduler</span>
      <SelectMenu
        bind:value={params.scheduler}
        options={comfyChoices(comfyOptions.schedulers, params.scheduler, ANIMA_SCHEDULERS)}
        buttonClass="btn-sm w-full"      />
    </div>
    {#if comfyOptions.error}<span class="text-xs text-error">⚠️ {comfyOptions.error}</span>{/if}
    <details class="collapse-arrow collapse rounded-box bg-base-200">
      <summary class="collapse-title min-h-0 py-2 text-sm font-semibold">
        EasyCache{params.easyCache.enabled ? ' · on' : ''}
      </summary>
      <div class="collapse-content flex flex-col gap-3">
        <label class="flex items-center justify-between gap-2 text-sm">
          Skip steps that barely change, only helps with 20+ steps
          <input type="checkbox" class="toggle toggle-sm" name="easyCache" bind:checked={params.easyCache.enabled} />
        </label>
        <SliderField label="Reuse threshold" bind:value={params.easyCache.reuseThreshold} min={0} max={1} step={0.01} />
        <SliderField label="Start" bind:value={params.easyCache.startPercent} min={0} max={1} step={0.01} />
        <SliderField label="End" bind:value={params.easyCache.endPercent} min={0} max={1} step={0.01} />
      </div>
    </details>
  {:else if !medium}
    <SliderField label="Prompt Guidance Rescale" bind:value={params.cfg_rescale} min={0} max={1} step={0.02} />
  {/if}
</div>
