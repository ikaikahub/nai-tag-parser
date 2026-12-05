import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { renameSpans } from '$lib/overlayText';
import { favourites, moveFavouritePrompts, type FavouritePrompt } from '$lib/state/favourites.svelte';
import { generationSettings, prompt } from '$lib/state/generate.svelte';
import { addChunkOverlays, overlayStore, type Overlay } from '$lib/state/overlays.svelte';
import { settings } from '$lib/state/settings.svelte';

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
  addChunkOverlays(backup.favourites.chunks);
  // an overlay that's already saved is skipped and one whose id is taken gets a new one. the overlays inside others
  // point at ids, so those follow along once every id is settled
  const newIds = new Map<string, string>();
  const added: Overlay[] = [];
  for (const overlay of backup.overlays ?? []) {
    const duplicate = overlayStore.overlays.find((saved) => saved.text === overlay.text);
    if (duplicate) {
      if (overlay.id) newIds.set(overlay.id, duplicate.id);
      continue;
    }
    const nameTaken = overlayStore.overlays.some((saved) => saved.name === overlay.name);
    const idTaken = overlayStore.overlays.some((saved) => saved.id === overlay.id);
    const id = !overlay.id || idTaken ? crypto.randomUUID() : overlay.id;
    if (overlay.id) newIds.set(overlay.id, id);
    added.push({ ...overlay, id, lastUsed: overlay.lastUsed ?? 0, name: nameTaken ? `${overlay.name} (imported)` : overlay.name });
  }
  for (const overlay of added) {
    const text = renameSpans(overlay.text, (name) => {
      const newId = name.startsWith('@') ? newIds.get(name.slice(1)) : undefined;
      return newId && `@${newId}`;
    });
    overlayStore.overlays.push({ ...overlay, text });
  }

  const novelAiPrompts = backup.favourites.prompts.filter((favourite) => favourite.backend === 'novelai') as FavouritePrompt[];
  favourites.prompts.push(...novelAiPrompts);
  const promptCount = await moveFavouritePrompts();

  prompt.text = backup.prompt;
  Object.assign(generationSettings, backup.generationSettings);
  if (backup.apiKey) settings.apiKey = backup.apiKey;
  return { overlays: overlayStore.overlays.length - overlayCount, prompts: promptCount };
}
