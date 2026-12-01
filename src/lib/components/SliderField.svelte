<script lang="ts">
  import { Input } from '$lib/components/ui/input/index.js';
  import { Slider } from '$lib/components/ui/slider/index.js';

  let {
    label,
    value = $bindable(),
    min,
    max,
    step = 1,
  }: { label: string; value: number; min: number; max: number; step?: number } = $props();
</script>

<div class="flex flex-col gap-1">
  <span class="text-sm font-semibold">{label}</span>
  <div class="flex items-center gap-2">
    <Input type="number" name={label} class="h-8 w-16 text-center" {min} {max} {step} bind:value />
    <Slider type="single" class="flex-1" {min} {max} {step} bind:value />
  </div>
</div>
