import {
  baseGender,
  characterBlockText,
  genderOf,
  parsePrompt,
  tagGroup,
  withCountTags,
  withOverlay,
  withOverlayHeader,
  withoutOverlay,
  type Gender,
} from '$lib/prompt';
import { tagCategories } from '$lib/tagSuggestions';
import { parseTags, tagKey } from '$lib/tags';
import { db } from '$lib/db';
import { favourites } from './favourites.svelte';
import { persisted } from './persisted.svelte';

// a run of tags is suggested once this many of the latest different prompts have it, at least this long
const PATTERN_PROMPTS = 10;
const PATTERN_MIN_USES = 3;
const PATTERN_MIN_TAGS = 3;
const PATTERN_SUGGESTIONS = 3;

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

// runs of tags written together in the same order in several of the latest different prompts, like a chunk that keeps
// getting pasted, become suggestions. characters and overlays are left to their own blocks, and quality tags and
// tags a saved overlay already has break a run, so a pattern is only what isn't covered yet
export async function suggestPatterns() {
  const rows = await db.select<{ prompt_text: string }[]>(
    'SELECT prompt_text FROM generations GROUP BY prompt_text ORDER BY MAX(id) DESC LIMIT $1',
    [PATTERN_PROMPTS],
  );
  const covered = new Set(
    overlayStore.overlays.flatMap((overlay) => parsePrompt(overlay.text).blocks.flatMap((block) => parseTags(block.positive))).map(tagKey),
  );

  // each run's prompts, and the tags as they were first written
  const runs = new Map<string, { tags: string[]; prompts: Set<number> }>();
  rows.forEach(({ prompt_text }, promptIndex) => {
    for (const block of parsePrompt(prompt_text).blocks) {
      if (block.character || block.overlay) continue;
      // the stretches of tags between the ones that don't count
      const stretches: string[][] = [[]];
      for (const tag of parseTags(block.positive)) {
        if (covered.has(tagKey(tag)) || tagGroup(tag, undefined) === 'quality') stretches.push([]);
        else stretches.at(-1)!.push(tag);
      }
      for (const stretch of stretches) {
        for (let start = 0; start < stretch.length; start++) {
          for (let end = start + PATTERN_MIN_TAGS; end <= stretch.length; end++) {
            const tags = stretch.slice(start, end);
            const key = tags.map(tagKey).join(',');
            const run = runs.get(key) ?? { tags, prompts: new Set<number>() };
            run.prompts.add(promptIndex);
            runs.set(key, run);
          }
        }
      }
    }
  });

  // the longest first, so a whole pasted chunk wins over the pieces of it, then the most used. one that overlaps a
  // picked one by being part of it or holding it is skipped
  const common = [...runs.entries()]
    .filter(([, run]) => run.prompts.size >= PATTERN_MIN_USES)
    .sort(([, first], [, second]) => second.tags.length - first.tags.length || second.prompts.size - first.prompts.size);
  const picked: { key: string; tags: string[] }[] = [];
  for (const [key, run] of common) {
    if (picked.length === PATTERN_SUGGESTIONS) break;
    const overlaps = (each: { key: string }) => `,${each.key},`.includes(`,${key},`) || `,${key},`.includes(`,${each.key},`);
    if (picked.some(overlaps)) continue;
    picked.push({ key, tags: run.tags });
  }

  const patterns: Overlay[] = picked
    .map(({ key, tags }) => ({
      name: `${tags.slice(0, 2).join(', ')}…`,
      text: tags.join(', '),
      gender: genderOf(tags),
      source: `pattern:${key}`,
    }))
    .filter((pattern) => !overlayStore.overlays.some((overlay) => overlay.text === pattern.text));
  // the character suggestions stay, the patterns are found fresh each time
  overlayStore.suggestions = [...overlayStore.suggestions.filter((suggestion) => !suggestion.source?.startsWith('pattern:')), ...patterns];
}
