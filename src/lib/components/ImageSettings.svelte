<script lang="ts">
  import ResolutionPicker from './ResolutionPicker.svelte';
  import SliderField from './SliderField.svelte';
  import type { Resolution } from '$lib/presets';

  let {
    size = $bindable(),
    samples = $bindable(),
    limit,
  }: { size: Resolution; samples: number; limit: (size: Resolution) => number } = $props();

  const max = $derived(limit(size));

  function setSize(next: Resolution | null) {
    if (!next) return;
    size = next;
    samples = Math.min(samples, limit(next));
  }
</script>

<div class="flex flex-col gap-2">
  <ResolutionPicker bind:size={() => size, setSize} />

  <SliderField label="Number of images" bind:value={samples} min={1} {max} />
</div>
