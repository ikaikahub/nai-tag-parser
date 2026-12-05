import { imagelessPromptTexts, isComfyRecord, saveGeneration } from '$lib/db/generations';
import { setFavourite } from '$lib/db/images';
import { buildGeneration } from '$lib/generation';
import { buildPrompt } from '$lib/prompt';
import { joinTags, parseTags } from '$lib/tags';
import { generationSettings, withDefaultParams, withLoraList } from './generate.svelte';
import { persisted } from './persisted.svelte';

type NovelAiSettings = typeof generationSettings;

export type FavouritePrompt = { text: string; backend: 'novelai'; settings: NovelAiSettings };

export type RestoreMode = 'text' | 'settings' | 'seed';

// what the old ⭐ and ♥️ buttons saved. the chunks move to overlays and the prompts to the gallery
export const favourites = await persisted('favourites.json', {
  chunks: [] as string[],
  prompts: [] as FavouritePrompt[],
});

// each ♥️ prompt becomes a favourite in the gallery without an image, oldest first so the newest stays on top.
// each one leaves the list once it's saved, so a failure halfway doesn't save the rest twice. a prompt that's already
// there is skipped. returns how many were saved
export async function moveFavouritePrompts() {
  if (!favourites.prompts.length) return 0;
  const saved = await imagelessPromptTexts();
  let savedCount = 0;
  while (favourites.prompts.length) {
    const favourite = $state.snapshot(favourites.prompts.at(-1)!);
    if (saved.has(favourite.text)) {
      favourites.prompts.pop();
      continue;
    }
    const { model, effort, mode, params, quality, ucPreset, loras, size, samples } = withLoraList(favourite.settings);
    const setup = { model, effort, mode, params: withDefaultParams(model, params), quality, ucPreset, loras };
    const record = buildGeneration({ promptText: favourite.text, size, samples, setup });
    const built = buildPrompt(favourite.text);
    const tags = parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
    // an empty path is how the gallery knows there's no image
    const seed = isComfyRecord(record) ? 0 : record.parameters.seed;
    const { imageIds } = await saveGeneration(record, favourite.text, size, tags, [{ path: '', seed }]);
    await setFavourite(imageIds[0], true);
    saved.add(favourite.text);
    savedCount++;
    favourites.prompts.pop();
  }
  return savedCount;
}
