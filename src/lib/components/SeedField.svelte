<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  // empty is a random seed. 🌱 fixes the seed of the last run, and when a seed is fixed it goes back to random
  let {
    seed = $bindable(),
    lastSeed,
    name,
    placeholder = 'Random',
  }: { seed: number | null; lastSeed: number | undefined; name: string; placeholder?: string } = $props();
</script>

<div class="flex">
  <Input class="h-8 rounded-r-none" type="number" {name} {placeholder} bind:value={seed} />
  <Button
    type="button"
    variant={seed !== null ? 'secondary' : 'outline'}
    size="sm"
    class="-ml-px rounded-l-none"
    title={seed !== null ? 'Back to a random seed' : "Use last generation's seed"}
    disabled={seed === null && lastSeed === undefined}
    onclick={() => (seed = seed !== null ? null : (lastSeed ?? null))}
  >
    🌱
  </Button>
</div>
