<script lang="ts" module>
  import { getGenerationDetails } from '$lib/db/generations';
  import { imageSource } from '$lib/db/images';
  import { restoreGenerationSettings, withRecordLoras } from '$lib/generation';
  import { copyImage } from '$lib/images';
  import type { RestoreMode } from '$lib/state/favourites.svelte';
  import { seeInGallery } from '$lib/state/history.svelte';
  import { usePrompt } from '$lib/state/mainPage.svelte';
  import { setReference, type ReferenceKind } from '$lib/state/references.svelte';
  import { toast } from 'svelte-sonner';
  import type { GenerationAction } from './GenerationCard.svelte';

  // the menu for an image outside the gallery, which has its prompt looked up only once something is picked
  export function savedImageActions(imageId: number, relativePath: string): GenerationAction[] {
    async function use(mode: RestoreMode) {
      const source = await imageSource(imageId);
      const record = mode === 'text' ? null : (await getGenerationDetails(source.generation_id)).record;
      // the prompt goes in first, since it picks the LoRAs
      await usePrompt(record ? withRecordLoras(record, source.prompt_text) : source.prompt_text, source.entry_id);
      if (record) restoreGenerationSettings(record, mode === 'seed', source.seed);
    }
    return [
      { label: '📋 Copy prompt', onclick: async () => navigator.clipboard.writeText((await imageSource(imageId)).prompt_text) },
      { label: '🖼️ Copy image', onclick: () => copyImage(relativePath) },
      { label: 'Text', onclick: () => use('text') },
      { label: 'Text + settings', onclick: () => use('settings') },
      { label: 'Text + settings + seed', onclick: () => use('seed') },
      { label: '🍆 See in gallery', onclick: () => seeInGallery(imageId) },
      ...referenceActions(relativePath),
    ];
  }

  // picking a generated image for the Generate page's Image2Image or Precise Reference, for Anima models
  export function referenceActions(relativePath: string): GenerationAction[] {
    const use = (kind: ReferenceKind, label: string) => async () => {
      await setReference(kind, relativePath);
      toast.success(`Set as the ${label} image`);
    };
    return [
      { label: '🖼️ Use for Image2Image', onclick: use('base', 'Image2Image') },
      { label: '👤 Use as Precise Reference', onclick: use('character', 'Precise Reference') },
    ];
  }
</script>

<script lang="ts">
  import * as ContextMenu from '$lib/components/ui/context-menu/index.js';
  import type { Snippet } from 'svelte';

  let {
    actions,
    mouseOnly = false,
    children,
  }: {
    // none means no menu
    actions?: readonly GenerationAction[];
    // where a phone's long press already does something else
    mouseOnly?: boolean;
    children: Snippet;
  } = $props();

  const touch = matchMedia('(pointer: coarse)').matches;
</script>

<ContextMenu.Root>
  <ContextMenu.Trigger disabled={!actions?.length || (mouseOnly && touch)}>
    {#snippet child({ props })}
      <!-- takes no part in the layout, the right click bubbles up to it -->
      <div {...props} class="contents">{@render children()}</div>
    {/snippet}
  </ContextMenu.Trigger>
  <ContextMenu.Content class="min-w-48">
    {#each actions ?? [] as action (action.label)}
      <ContextMenu.Item disabled={action.disabled} onSelect={action.onclick}>{action.label}</ContextMenu.Item>
    {/each}
  </ContextMenu.Content>
</ContextMenu.Root>
