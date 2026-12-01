<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import ResolutionPicker from './ResolutionPicker.svelte';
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

  <span class="text-sm font-semibold">Number of images</span>
  <div class="flex w-full gap-1">
    {#each Array.from({ length: max }, (_, i) => i + 1) as n (n)}
      <Button variant={samples === n ? 'default' : 'outline'} size="sm" class="flex-1" onclick={() => (samples = n)}>{n}</Button>
    {/each}
  </div>
</div>
