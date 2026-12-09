import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { favourites, moveFavouritePrompts, type FavouritePrompt } from '$lib/state/favourites.svelte';
import { generationSettings, prompt, withLoraList } from '$lib/state/generate.svelte';
import { addChunkOverlays, importOverlays, overlayStore, withNewSyntax, withSavedCharacterTags, type Overlay } from '$lib/state/overlays.svelte';
import { settings } from '$lib/state/settings.svelte';
import { fromOldSyntax } from '$lib/oldPromptSyntax';

// the web app exports the same shape from its settings dialog
export type WebBackup = {
  format: 'nai-ats-web';
  version: 1;
  favourites: { chunks: string[]; prompts: { text: string; backend: string; settings: unknown }[] };
  // only this app's backups have them, chunks from the web app become overlays
  overlays?: Overlay[];
  prompt: string;
  generationSettings: typeof generationSettings;
  apiKey: string | null;
};

export async function exportBackup() {
  const backup: WebBackup = {
    format: 'nai-ats-web',
    version: 1,
    favourites: { chunks: [], prompts: $state.snapshot(favourites.prompts) },
    overlays: $state.snapshot(overlayStore.overlays),
    prompt: prompt.text,
    generationSettings: $state.snapshot(generationSettings),
    apiKey: settings.apiKey,
  };

  const path = await save({
    defaultPath: `nai-ats-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (!path) return false;
  await writeTextFile(path, JSON.stringify(backup, null, 2));
  return true;
}

// overlays and favourites are merged without duplicates, everything else is replaced
export async function importBackup() {
  const path = await open({ multiple: false, filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (typeof path !== 'string') return null;

  const backup: WebBackup = JSON.parse(await readTextFile(path));
  if (backup.format !== 'nai-ats-web') throw new Error('Not a NAI ATS backup file');

  const overlayCount = overlayStore.overlays.length;
  addChunkOverlays(backup.favourites.chunks.map(fromOldSyntax));
  importOverlays(withNewSyntax(backup.overlays ?? []));

  const novelAiPrompts = backup.favourites.prompts.filter((favourite) => favourite.backend === 'novelai') as FavouritePrompt[];
  favourites.prompts.push(...novelAiPrompts);
  const promptCount = await moveFavouritePrompts();

  prompt.text = withSavedCharacterTags(fromOldSyntax(backup.prompt));
  // a backup from before several LoRAs could be picked has one
  Object.assign(generationSettings, withLoraList(backup.generationSettings));
  if (backup.apiKey) settings.apiKey = backup.apiKey;
  return { overlays: overlayStore.overlays.length - overlayCount, prompts: promptCount };
}
