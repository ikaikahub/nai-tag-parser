<script lang="ts">
  // empty is a random seed. 🌱 fixes the seed of the last run, and when a seed is fixed it goes back to random
  let {
    seed = $bindable(),
    lastSeed,
    name,
    placeholder = 'Random',
  }: { seed: number | null; lastSeed: number | undefined; name: string; placeholder?: string } = $props();
</script>

<div class="join">
  <input class="input input-sm join-item w-full" type="number" {name} {placeholder} bind:value={seed} />
  <button
    type="button"
    class={['btn btn-sm join-item', seed !== null && 'btn-active']}
    title={seed !== null ? 'Back to a random seed' : "Use last generation's seed"}
    disabled={seed === null && lastSeed === undefined}
    onclick={() => (seed = seed !== null ? null : (lastSeed ?? null))}
  >
    🌱
  </button>
</div>
