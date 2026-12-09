<script lang="ts">
  import Dialog from './Dialog.svelte';
  import { comfyModel } from '$lib/comfy';
  import { buildGeneration, recordTexts } from '$lib/generation';
  import { animaLookupTags } from '$lib/prompt';
  import { generationSettings, prompt } from '$lib/state/generate.svelte';
  import { tagCategories, type TagCategory } from '$lib/tagSuggestions';

  let { open = $bindable() }: { open: boolean } = $props();

  // an Anima prompt is ordered by Danbooru's categories, the same lookup a generation does first. one sent as typed isn't
  let categories = $state<ReadonlyMap<string, TagCategory> | undefined>();
  $effect(() => {
    const comfy = comfyModel(generationSettings.model);
    if (!open || !comfy || comfy.asTyped) return;
    const text = prompt.text;
    let current = true;
    tagCategories(animaLookupTags(text)).then((found) => current && (categories = found));
    return () => (current = false);
  });

  // kept while the window closes, so it fades out with its content instead of collapsing first
  let preview = $state<{ blocks: ReturnType<typeof recordTexts>; error: string } | null>(null);
  $effect(() => {
    if (!open) return;
    try {
      preview = { blocks: recordTexts(buildGeneration({ categories })), error: '' };
    } catch (e) {
      preview = { blocks: [], error: e instanceof Error ? e.message : String(e) };
    }
  });
</script>

{#snippet block(label: string, text: string)}
  <div class="flex flex-col gap-1">
    <span class="text-xs font-semibold opacity-60">{label}</span>
    <p class="rounded-lg bg-card p-2 text-sm break-words whitespace-pre-wrap select-text">{text || '–'}</p>
  </div>
{/snippet}

<Dialog bind:open title="Prompt that will be sent">
  {#if preview?.error}
    <p class="text-sm text-destructive">⚠️ {preview.error}</p>
  {:else if preview}
    <div class="flex max-h-[60dvh] flex-col gap-3 overflow-y-auto">
      {#each preview.blocks as { label, text } (label)}
        {@render block(label, text)}
      {/each}
    </div>
  {/if}
</Dialog>
