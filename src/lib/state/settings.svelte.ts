import { persisted } from './persisted.svelte';

export const RELATED_TAG_SORTS = [
  { value: 'balance', label: 'Balance' },
  { value: 'common', label: 'Common' },
  { value: 'coverage', label: 'Coverage' },
  { value: 'focus', label: 'Focus' },
  { value: 'overlap', label: 'Overlap' },
  { value: 'affinity', label: 'Affinity' },
  { value: 'novelty', label: 'Novelty' },
  { value: 'conflict', label: 'Conflict' },
  { value: 'utility', label: 'Utility' },
] as const;

export type RelatedTagSort = (typeof RELATED_TAG_SORTS)[number]['value'];

export const settings = await persisted('settings.json', {
  apiKey: null as string | null,
  historyOpen: true,
  sidebarWidth: 384,
  sidebarCollapsed: false,
  streamGeneration: true,
  blurStreamed: true,
  relatedTagSort: 'balance' as RelatedTagSort,
  // kept for the gallery and ComfyUI code that is not wired up yet
  comfyAddress: 'http://127.0.0.1:8188',
});
