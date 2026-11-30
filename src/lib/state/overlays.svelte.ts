import {
  baseGender,
  characterBlockText,
  genderOf,
  parsePrompt,
  withCountTags,
  withOverlay,
  withOverlayHeader,
  withoutOverlay,
  type Gender,
} from '$lib/prompt';
import { tagCategories } from '$lib/tagSuggestions';
import { parseTags, tagKey } from '$lib/tags';
import { favourites } from './favourites.svelte';
import { persisted } from './persisted.svelte';

export type Overlay = {
  name: string;
  // the tags under its /o line, a character's start with /c
  text: string;
  gender: Gender | null;
  // the character tag it was suggested for, 'oc' for a character without one, null for the old saved chunks
  source: string | null;
};

export const overlayStore = await persisted('overlays.json', { overlays: [] as Overlay[], suggestions: [] as Overlay[] });

// the prompt finds an overlay by name, so two can't share one
function uniqueName(name: string) {
  const taken = new Set(overlayStore.overlays.map((overlay) => overlay.name));
  let unique = name;
  for (let number = 2; taken.has(unique); number++) unique = `${name} ${number}`;
  return unique;
}

// an overlay's block ends at a blank line, so the chunk's paragraphs are joined
export function addChunkOverlays(chunks: readonly string[]) {
  for (const chunk of chunks) {
    const text = chunk.trim().replace(/\n\s*\n/g, '\n');
    if (!text || overlayStore.overlays.some((overlay) => overlay.text === text)) continue;
    overlayStore.overlays.push({ name: uniqueName('Unnamed'), text, gender: null, source: null });
  }
}

// the saved chunks from before overlays become overlays once
if (favourites.chunks.length) {
  addChunkOverlays(favourites.chunks);
  favourites.chunks = [];
}

// the count tags follow the characters, but only when every character's gender is known
function withCharacterCount(text: string) {
  const characters = parsePrompt(text).blocks.filter((block) => block.character);
  const genders = characters.map(
    (block) => overlayStore.overlays.find((overlay) => overlay.name === block.overlay)?.gender ?? genderOf(parseTags(block.positive)),
  );
  if (!genders.length || genders.includes(null)) return text;
  const count = (gender: Gender) => genders.filter((each) => each === gender).length;
  return withCountTags(text, count('female'), count('male'));
}

export function toggleOverlay(text: string, overlay: Overlay, on: boolean) {
  return withCharacterCount(on ? withOverlay(text, overlay) : withoutOverlay(text, overlay.name));
}

// saves it, and marks the block it came from as the overlay's so its box shows ticked
export function acceptSuggestion(text: string, suggestion: Overlay) {
  overlayStore.suggestions = overlayStore.suggestions.filter((each) => each !== suggestion);
  const overlay = { ...$state.snapshot(suggestion), name: uniqueName(suggestion.name) };
  overlayStore.overlays.unshift(overlay);
  const block = parsePrompt(text).blocks.find(
    (each) => each.character && !each.overlay && each.startsAtLineStart && characterBlockText(each) === overlay.text,
  );
  return block ? withOverlayHeader(text, block.startLine, overlay.name) : text;
}

// each /c block that isn't an overlay yet becomes a suggestion, replacing the older one for the same character.
// every character without a character tag counts as the same one
export async function suggestOverlays(promptText: string) {
  const { blocks } = parsePrompt(promptText);
  const loose = blocks.filter((block) => block.character && !block.overlay);
  if (!loose.length) return;
  const sharedGender = baseGender(blocks);
  const plainTag = (tag: string) => tag.replace(/[{}[\]]|-?[\d.]+::|::/g, '').trim();
  const categories = await tagCategories(loose.flatMap((block) => parseTags(block.positive).map(plainTag)));

  for (const block of loose) {
    const tags = parseTags(block.positive).map(plainTag);
    const text = characterBlockText(block);
    if (overlayStore.overlays.some((overlay) => overlay.text === text)) continue;
    const character = tags.find((tag) => categories.get(tagKey(tag)) === 'character');
    const source = character ? tagKey(character) : 'oc';
    const suggestion = { name: character ?? 'Unnamed Char', text, gender: genderOf(tags) ?? sharedGender, source };
    overlayStore.suggestions = [suggestion, ...overlayStore.suggestions.filter((each) => each.source !== source)];
  }
}
