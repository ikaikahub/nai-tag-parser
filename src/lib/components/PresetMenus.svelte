<script lang="ts">
  import SelectMenu from './SelectMenu.svelte';
  import { findPreset, qualityPresets, ucPresets } from '$lib/presets';

  let { model, quality = $bindable(), ucPreset = $bindable() }: { model: string; quality: string; ucPreset: string } = $props();

  const qualityOptions = $derived(qualityPresets(model));
  const ucOptions = $derived(ucPresets(model));
  // a custom preset deleted in settings shows the preset it falls back to
  const currentQuality = $derived(findPreset(qualityOptions, quality));
  const currentUc = $derived(findPreset(ucOptions, ucPreset));
</script>

<!-- custom presets are labelled with their tags, so a long one is cut short and the full text is the title -->
<SelectMenu
  bind:value={() => currentQuality?.id ?? quality, (id) => (quality = id)}
  options={qualityOptions.map((preset) => ({ value: preset.id, label: `Quality: ${preset.label}` }))}
  buttonClass="btn-ghost btn-xs max-w-40"
  title={currentQuality?.tags || 'No quality tags'}
/>
<SelectMenu
  bind:value={() => currentUc?.id ?? ucPreset, (id) => (ucPreset = id)}
  options={ucOptions.map((preset) => ({ value: preset.id, label: `UC: ${preset.label}` }))}
  buttonClass="btn-ghost btn-xs max-w-40"
  title={currentUc?.tags || 'No UC preset tags'}
/>
