import { tagKey } from '$lib/tags';
import { persisted } from './persisted.svelte';

// dbtagger's three named presets come first, the raw scores after
export const RELATED_TAG_SORTS = [
  { value: 'balance', label: 'Typical (balance)' },
  { value: 'focus', label: 'Focused (focus)' },
  { value: 'novelty', label: 'Exploratory (novelty)' },
  { value: 'common', label: 'Common' },
  { value: 'coverage', label: 'Coverage' },
  { value: 'overlap', label: 'Overlap' },
  { value: 'affinity', label: 'Affinity' },
  { value: 'conflict', label: 'Conflict' },
  { value: 'utility', label: 'Utility' },
] as const;

export type RelatedTagSort = (typeof RELATED_TAG_SORTS)[number]['value'];

// the two sizes of TIPO v2.1. with the dot-product kernels 8-bit runs as fast as 4-bit on a phone, so 4-bit only saves space
export const TIPO_FILES = [
  { value: 'q8_0', label: 'TIPO v2.1 · 8-bit', hint: '1.07 GB, best' },
  { value: 'q4_0', label: 'TIPO v2.1 · 4-bit', hint: '556 MB, smaller download' },
] as const;

export type TipoFile = (typeof TIPO_FILES)[number]['value'];

export const settings = await persisted('settings.json', {
  apiKey: null as string | null,
  historyOpen: true,
  sidebarWidth: 384,
  sidebarCollapsed: false,
  // the most the overlay list grows to before it scrolls, see OverlayBox.svelte
  overlayListHeight: 192,
  streamGeneration: true,
  blurStreamed: true,
  // off jumps to a new generation as soon as it's queued
  scrollWhenFinished: true,
  relatedTagSort: 'balance' as RelatedTagSort,
  comfyAddress: 'http://127.0.0.1:8188',
  comfyAddresses: null as string[] | null,
  // tags the 🍆 page leaves out of the prompts it makes
  promptBlacklist: [] as string[],
  tipoFile: 'q8_0' as TipoFile,
  // at launch and when coming back to the app, see UpdateNotice.svelte
  checkForUpdates: true,
  // per device, see sync.svelte.ts
  syncEnabled: false,
  syncAutoImport: false,
  // the user's own quality and UC tags, offered after the built-in presets. NovelAI and Anima read different tags
  customPresets: {
    novelai: { quality: [] as string[], uc: [] as string[] },
    comfyui: { quality: [] as string[], uc: [] as string[] },
  },
});

const blacklistKeys = $derived(new Set(settings.promptBlacklist.map(tagKey)));

// migrate the old single-address setting to the prioritized list once
if (settings.comfyAddresses === null) {
  const legacy = settings.comfyAddress.trim();
  settings.comfyAddresses = legacy ? [legacy] : [];
}

export const comfyAddresses = () => (settings.comfyAddresses ?? []).map((address) => address.trim()).filter(Boolean);

// tags left out of new TIPO candidates and struck out of the ones already made
export const isBlacklisted = (value: string) => blacklistKeys.has(tagKey(value));

export function toggleBlacklist(value: string) {
  settings.promptBlacklist = isBlacklisted(value)
    ? settings.promptBlacklist.filter((tag) => tagKey(tag) !== tagKey(value))
    : [...settings.promptBlacklist, value];
}
