<script lang="ts">
  import { comfyModel, comfyModelChoices, fileBaseName, loraName } from '$lib/comfy';
  import { MODELS, SAMPLERS } from '$lib/napi';
  import type { Resolution } from '$lib/presets';
  import { comfyOptions } from '$lib/state/comfy.svelte';
  import type { GenerationSetup } from '$lib/state/generate.svelte';
  import { formatSeconds } from '$lib/state/generationTimes.svelte';

  // seed is null while a job's random one isn't known yet, seconds while it runs or for ones from before it was saved
  let { setup, size, seed, seconds }: { setup: GenerationSetup; size: Resolution; seed: number | null; seconds: number | null } =
    $props();

  const comfy = $derived(!!comfyModel(setup.model));
  const modelLabel = $derived(
    comfy
      ? (comfyModelChoices(comfyOptions.models).find((choice) => choice.value === setup.model)?.label ?? comfyModel(setup.model)!.label)
      : (MODELS.find((model) => model.id === setup.model)?.label ?? setup.model),
  );
  // NovelAI's samplers have names of their own, its noise schedule isn't part of a setup
  const sampling = $derived(
    comfy
      ? `${setup.params.sampler} · ${setup.params.scheduler}`
      : (SAMPLERS.find((sampler) => sampler.value === setup.params.sampler)?.label ?? setup.params.sampler),
  );
  const parts = $derived([
    modelLabel,
    ...setup.loras.map((lora) => `${loraName(fileBaseName(lora.file))} ${lora.strength}`),
    sampling,
    `${setup.params.steps} steps`,
    `CFG ${setup.params.scale}`,
    seed === null ? 'random seed' : `seed ${seed}`,
    `${size.width}×${size.height}`,
    seconds !== null && formatSeconds(seconds),
  ]);
</script>

<p class="truncate px-2 py-1 text-center text-xs text-muted-foreground" title={parts.filter(Boolean).join('\n')}>
  {parts.filter(Boolean).join(' · ')}
</p>
