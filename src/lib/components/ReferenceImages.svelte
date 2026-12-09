<script lang="ts">
  import { toast } from 'svelte-sonner';
  import { Button } from '$lib/components/ui/button/index.js';
  import SliderField from './SliderField.svelte';
  import { imageUrl } from '$lib/images';
  import { comfyOptions } from '$lib/state/comfy.svelte';
  import { clearReference, referenceImages, uploadReference, type ReferenceKind } from '$lib/state/references.svelte';

  const CARDS: readonly { kind: ReferenceKind; title: string; description: string; max: number; step: number }[] = [
    { kind: 'base', title: '🖼️ Image2Image', description: 'Redraws an image. Strength is how much of it changes', max: 1, step: 0.01 },
    { kind: 'character', title: '👤 Precise Reference', description: 'Keeps a character from an image', max: 2, step: 0.05 },
  ];

  // the server answered without the IP-Adapter's nodes or weights
  const missingIpAdapter = $derived(!!comfyOptions.server && !comfyOptions.ipAdapters.length);

  let fileInput = $state<HTMLInputElement>();
  let pickingFor: ReferenceKind = 'base';

  function pick(kind: ReferenceKind) {
    pickingFor = kind;
    fileInput?.click();
  }

  async function picked() {
    const file = fileInput?.files?.[0];
    if (!file) return;
    fileInput!.value = '';
    await uploadReference(pickingFor, file).catch((error) => toast.error(`Couldn't use that image: ${error}`));
  }
</script>

<input bind:this={fileInput} type="file" accept="image/*" class="hidden" onchange={picked} />

<div class="flex flex-col gap-2">
  <span class="text-sm font-semibold">Reference images</span>
  {#each CARDS as card (card.kind)}
    {@const reference = referenceImages[card.kind]}
    <div class="flex flex-col gap-3 rounded-lg border px-3 py-2">
      <div class="flex items-center gap-2">
        {#if reference}
          {#await imageUrl(reference.path) then src}
            <img {src} alt="" class="size-10 shrink-0 rounded-md object-cover" />
          {/await}
        {/if}
        <div class="flex min-w-0 flex-1 flex-col">
          <span class="text-sm font-semibold">{card.title}</span>
          <span class="text-xs opacity-60">{card.description}</span>
        </div>
        <Button variant="outline" size="icon-sm" title="Upload an image" onclick={() => pick(card.kind)}>📤</Button>
        {#if reference}
          <Button variant="ghost" size="icon-sm" title="Remove" onclick={() => clearReference(card.kind)}>✕</Button>
        {/if}
      </div>
      {#if reference}
        <SliderField
          label="Strength"
          bind:value={() => reference.strength, (strength) => (referenceImages[card.kind] = { ...reference, strength })}
          min={0}
          max={card.max}
          step={card.step}
        />
      {/if}
      {#if card.kind === 'character' && missingIpAdapter}
        <span class="text-xs opacity-60">Needs the Anima IP-Adapter nodes and weights on the ComfyUI server</span>
      {/if}
    </div>
  {/each}
</div>
