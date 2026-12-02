<script lang="ts">
  import { Input } from '$lib/components/ui/input/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import SelectMenu from './SelectMenu.svelte';
  import { animaChoices, animaModel, loraName } from '$lib/comfy';
  import { MODELS, MODES } from '$lib/napi';
  import { comfyOptions, refreshComfyOptions } from '$lib/state/comfy.svelte';

  let {
    model,
    effort = $bindable(),
    mode = $bindable(),
    lora,
    loraStrength = $bindable(),
    onmodelchange,
    onlorachange,
  }: {
    model: string;
    effort: 'high' | 'medium';
    mode: 'anime' | 'furry';
    // the LoRA file for Anima models, '' for none
    lora: string;
    loraStrength: number;
    onmodelchange: (model: string) => void;
    onlorachange: (lora: string) => void;
  } = $props();

  const hasEffort = $derived(MODELS.some((m) => m.id === model && m.mediumId));
  const anima = $derived(!!animaModel(model));
  // like the LoRAs, the picked model stays listed when ComfyUI doesn't have it
  const modelOptions = $derived.by(() => {
    const choices = animaChoices(comfyOptions.models);
    const picked = animaModel(model);
    if (picked && !choices.some((choice) => choice.value === model)) choices.unshift({ value: model, label: picked.label });
    return [
      ...MODELS.map((m) => ({ value: m.id as string, label: m.label as string })),
      ...choices.map((choice) => ({ value: choice.value, label: `${choice.label} (ComfyUI)` })),
    ];
  });
  // the picked LoRA stays listed before ComfyUI has answered, or after its file is gone
  const loraOptions = $derived([
    { value: '', label: 'No LoRA' },
    ...[...new Set([...(lora ? [lora] : []), ...comfyOptions.loras])].map((file) => ({ value: file, label: loraName(file) })),
  ]);
</script>

<div class="flex items-center gap-1">
  <SelectMenu value={model} options={modelOptions} class="flex-1" onchange={onmodelchange} onopen={refreshComfyOptions} />
  {#if anima}
    <SelectMenu value={lora} options={loraOptions} class="flex-1" title="LoRA" onchange={onlorachange} onopen={refreshComfyOptions} />
    {#if lora}
      <Input
        class="h-8 w-12 shrink-0 px-1.5 text-center"
        type="number"
        name="loraStrength"
        title="LoRA strength"
        min="0"
        max="2"
        step="0.05"
        bind:value={loraStrength}
      />
    {/if}
  {/if}
  {#if hasEffort}
    <Button variant="outline" size="sm" title="Effort" onclick={() => (effort = effort === 'high' ? 'medium' : 'high')}>
      {effort === 'high' ? '🔥 High' : '🌙 Medium'}
    </Button>
  {/if}
  <!-- the furry mode is a NovelAI prompt prefix, Anima has no such thing -->
  {#if !anima}
    <Button variant="outline" size="sm" title="Mode" onclick={() => (mode = mode === 'anime' ? 'furry' : 'anime')}>
      {MODES[mode].label}
    </Button>
  {/if}
</div>
