<script lang="ts">
  import SelectMenu from './SelectMenu.svelte';
  import { ANIMA_MODELS, animaModel } from '$lib/comfy';
  import { MODELS, MODES } from '$lib/napi';

  let {
    model,
    effort = $bindable(),
    mode = $bindable(),
    onmodelchange,
  }: {
    model: string;
    effort: 'high' | 'medium';
    mode: 'anime' | 'furry';
    onmodelchange: (model: string) => void;
  } = $props();

  const OPTIONS = [
    ...MODELS.map((m) => ({ value: m.id, label: m.label })),
    ...ANIMA_MODELS.map((m) => ({ value: m.id, label: `${m.label} (ComfyUI)` })),
  ];

  const hasEffort = $derived(MODELS.some((m) => m.id === model && m.mediumId));
</script>

<div class="flex items-center gap-1">
  <SelectMenu value={model} options={OPTIONS} buttonClass="btn-sm flex-1" onchange={onmodelchange} />
  {#if hasEffort}
    <button class="btn btn-sm" title="Effort" onclick={() => (effort = effort === 'high' ? 'medium' : 'high')}>
      {effort === 'high' ? '🔥 High' : '🌙 Medium'}
    </button>
  {/if}
  <!-- the furry mode is a NovelAI prompt prefix, Anima has no such thing -->
  {#if !animaModel(model)}
    <button class="btn btn-sm" title="Mode" onclick={() => (mode = mode === 'anime' ? 'furry' : 'anime')}>
      {MODES[mode].label}
    </button>
  {/if}
</div>
