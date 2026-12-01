import { Channel, invoke } from '@tauri-apps/api/core';
import type { TagCategory } from '$lib/tagSuggestions';
import { persisted } from './persisted.svelte';

// the image taggers the Tags tab can run, each downloaded once like TIPO
export const TAGGER_MODELS = [
  { value: 'wd', label: 'WD EVA02-Large v3', size: '1.26 GB' },
  { value: 'pixai', label: 'PixAI v1.0', size: '982 MB' },
  { value: 'camie', label: 'Camie v2', size: '789 MB' },
  { value: 'kagami', label: 'Kagami-24k', size: '660 MB' },
] as const;

export type TaggerModel = (typeof TAGGER_MODELS)[number]['value'];

export type TagScore = { readonly name: string; readonly category: TagCategory; readonly score: number };

// the Tags tab as it was left
export const taggerPage = await persisted('tags-page.json', {
  // the models shown side by side, the ones not downloaded yet are skipped
  models: ['wd'] as TaggerModel[],
  threshold: 0.35,
  categories: ['tag', 'character', 'copyright', 'artist', 'meta', 'rating'] as TagCategory[],
});

// what each model's download is doing: null while checking, then whether it's there, and the progress while it runs
export const taggerDownloads = $state(
  Object.fromEntries(TAGGER_MODELS.map(({ value }) => [value, { downloaded: null as boolean | null, progress: null as { downloaded: number; total: number | null } | null }])) as Record<
    TaggerModel,
    { downloaded: boolean | null; progress: { downloaded: number; total: number | null } | null }
  >,
);

export async function checkTaggerDownloads() {
  for (const { value } of TAGGER_MODELS) {
    taggerDownloads[value].downloaded = await invoke<boolean>('tagger_model_downloaded', { model: value });
  }
}

export async function downloadTagger(model: TaggerModel) {
  const onProgress = new Channel<{ downloaded: number; total: number | null }>();
  onProgress.onmessage = (progress) => (taggerDownloads[model].progress = progress);
  taggerDownloads[model].progress = { downloaded: 0, total: null };
  try {
    await invoke('tagger_download_model', { model, onProgress });
    taggerDownloads[model].downloaded = true;
  } finally {
    taggerDownloads[model].progress = null;
  }
}

export async function deleteTagger(model: TaggerModel) {
  await invoke('tagger_delete_model', { model });
  taggerDownloads[model].downloaded = false;
}

// the image goes as raw bytes rather than JSON, the model in a header
export const runTagger = (model: TaggerModel, image: Uint8Array<ArrayBuffer>) => invoke<TagScore[]>('tagger_run', image, { headers: { model } });

// the image behind a Danbooru, Gelbooru or Pixiv post link, or a link straight to an image
export const fetchLinkedImage = async (url: string) => new Uint8Array(await invoke<ArrayBuffer>('tagger_fetch_url', { url }));

// a file dropped on the window, which only arrives as a path
export const readDroppedFile = async (path: string) => new Uint8Array(await invoke<ArrayBuffer>('tagger_read_file', { path }));
