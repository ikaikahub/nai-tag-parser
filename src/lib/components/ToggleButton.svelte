<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import type { Snippet } from 'svelte';
  import type { ClassValue } from 'svelte/elements';

  let {
    checked = $bindable(),
    size = 'sm',
    class: className,
    title,
    children,
  }: { checked: boolean; size?: 'xs' | 'sm'; class?: ClassValue; title?: string; children: Snippet } = $props();
</script>

<Button variant={checked ? 'default' : 'outline'} {size} class={className} {title} aria-pressed={checked} onclick={() => (checked = !checked)}>
  {@render children()}
</Button>
