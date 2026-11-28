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

export const TIPO_MODELS = [
  { value: 'TIPO-200M-ft2', label: 'TIPO 200M (406 MB, faster)' },
  { value: 'TIPO-500M-ft', label: 'TIPO 500M (1 GB, closer to your tags)' },
] as const;

export type TipoModel = (typeof TIPO_MODELS)[number]['value'];

export const settings = await persisted('settings.json', {
  apiKey: null as string | null,
  historyOpen: true,
  sidebarWidth: 384,
  sidebarCollapsed: false,
  streamGeneration: true,
  blurStreamed: true,
  relatedTagSort: 'balance' as RelatedTagSort,
  tipoModel: 'TIPO-200M-ft2' as TipoModel,
  // kept for the gallery and ComfyUI code that is not wired up yet
  comfyAddress: 'http://127.0.0.1:8188',
});
