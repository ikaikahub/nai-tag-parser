import { SvelteMap } from 'svelte/reactivity';
import {
  baseGender,
  characterBlockText,
  characterTags,
  countTags,
  extrasLine,
  genderOf,
  GENDER_WORD,
  hasCountTag,
  isCountTag,
  isGenderWord,
  parsePrompt,
  withCountTags,
  type Block,
  type Gender,
} from '$lib/prompt';
import {
  bareTag,
  characterHeaders,
  mergeOverlayChange,
  overlayNames,
  overlaySpans,
  overlayTokens,
  renameSpans,
  spanBody,
  tagKeys,
  withoutBlankEnd,
  withOverlay,
  withoutOverlay,
  type OverlaySpan,
} from '$lib/overlayText';
import { fromOldSyntax, fromPlaceholderTemplate, hasOldPlaceholder } from '$lib/oldPromptSyntax';
import { CHARACTER, CONTINUES_CHARACTER, EXTRAS, TEMPLATE } from '$lib/promptMarkers';
import { matchLora } from '$lib/comfy';
import { cachedTagCategories, tagCategories, type TagCategory } from '$lib/tagSuggestions';
import { joinTags, parseTags, tagKey } from '$lib/tags';
import { prompt, type LoraChoice } from './generate.svelte';
import { persisted } from './persisted.svelte';

// a character's tags are written directly on its /c line (matched automatically to an overlay without /co),
// a template is the prompt's base with a /x where each character goes, and tags are added on at the end
export type OverlayKind = 'character' | 'template' | 'tags';

export type Overlay = {
  readonly id: string;
  name: string;
  // a character's tags, without the /c and gender word it gets when it's sent. overlays inside a template or tags are
  // /o @id, so renames follow
  text: string;
  kind: OverlayKind;
  // only a character has one
  gender: Gender | null;
  lastUsed: number;
  // optional ComfyUI LoRA toggled alongside this overlay
  lora?: LoraChoice | null;
};

// removedIds: the ones deleted here, which importing other devices' additions automatically doesn't bring back
export const overlayStore = await persisted('overlays.json', {
  overlays: [] as Overlay[],
  removedIds: [] as string[],
});

// overlays from before they had a kind: one with a gender is a character, saved as just its tags, and one with a <char>
// is a template. ones written with /char ... /c are converted too, from here or another device or a backup
export const withNewSyntax = (overlays: readonly Overlay[]) =>
  overlays.map((overlay): Overlay => {
    const text = fromOldSyntax(overlay.text);
    if (overlay.kind) return { ...overlay, text };
    if (overlay.gender) return { ...overlay, kind: 'character', text: characterTags(text) };
    if (hasOldPlaceholder(text)) return { ...overlay, kind: 'template', text: fromPlaceholderTemplate(text), gender: null };
    return { ...overlay, kind: 'tags', text, gender: null };
  });

// overlays saved before they had ids get one
overlayStore.overlays = withNewSyntax(overlayStore.overlays).map((overlay) => ({
  ...overlay,
  id: overlay.id ?? crypto.randomUUID(),
  lastUsed: overlay.lastUsed ?? 0,
}));

// placeholder overlay for an unmatched /c block so switching to another character doesn't lose its tags;
// overridden automatically when a different unmatched /c block appears
export const UNKNOWN_OVERLAY_ID = '__unknown__';
export const unknownOverlay = $state<Overlay>({
  id: UNKNOWN_OVERLAY_ID,
  name: 'unknown',
  text: '',
  kind: 'character',
  gender: null,
  lastUsed: Number.MAX_SAFE_INTEGER,
});

export const isUnknownOverlay = (overlay: Overlay) => overlay.id === UNKNOWN_OVERLAY_ID;

export function clearUnknownOverlay() {
  unknownOverlay.text = '';
  unknownOverlay.gender = null;
}

// reactive cache of Danbooru tag categories populated by OverlayBox / ensureTagCategories
export const knownCategories = new SvelteMap<string, TagCategory>();

export async function ensureTagCategories(tags: readonly string[]): Promise<Map<string, TagCategory>> {
  for (const [key, category] of cachedTagCategories()) {
    if (knownCategories.get(key) !== category) knownCategories.set(key, category);
  }
  const found = await tagCategories(tags);
  for (const [key, category] of found) {
    if (knownCategories.get(key) !== category) knownCategories.set(key, category);
  }
  return found;
}

// session-only fallback pins for checkbox-enabled overlays (helps small <5-tag OCs stay matched while being edited)
const pinnedCharacterLines = new Map<string, number>();

export function resetCharacterOverlaySession() {
  clearUnknownOverlay();
  pinnedCharacterLines.clear();
  knownCategories.clear();
}

// prompt text names the overlays inside it, stored text points at their ids
const byName = (name: string) => overlayStore.overlays.find((overlay) => overlay.name === name);
export const toStored = (text: string) => renameSpans(text, (name) => (byName(name) ? `@${byName(name)!.id}` : undefined));
export const fromStored = (text: string) =>
  renameSpans(text, (name) => overlayStore.overlays.find((overlay) => `@${overlay.id}` === name)?.name);

const characterNamed = (name: string) => {
  const overlay = byName(name);
  return overlay?.kind === 'character' ? overlay : undefined;
};

// the prompt finds an overlay by name, so two can't share one
function uniqueName(name: string) {
  const taken = new Set(overlayStore.overlays.map((overlay) => overlay.name));
  let unique = name;
  for (let number = 2; taken.has(unique); number++) unique = `${name} ${number}`;
  return unique;
}

export function addOverlay(name: string, text: string, kind: OverlayKind, gender: Gender | null = null, lora: LoraChoice | null = null) {
  const normalizedLora = lora?.file ? { file: lora.file, strength: lora.strength } : null;
  const overlay: Overlay = {
    id: crypto.randomUUID(),
    name: uniqueName(name),
    text,
    kind,
    gender: kind === 'character' ? gender : null,
    lastUsed: Date.now(),
    ...(normalizedLora ? { lora: normalizedLora } : {}),
  };
  overlayStore.overlays.push(overlay);
  return overlay;
}

// an overlay's block ends at a blank line, so the chunk's paragraphs are joined
export function addChunkOverlays(chunks: readonly string[]) {
  for (const chunk of chunks) {
    const text = chunk.trim().replace(/\n\s*\n/g, '\n');
    if (!text || overlayStore.overlays.some((overlay) => overlay.text === text)) continue;
    addOverlay('Unnamed', text, 'tags');
  }
}

// gives an overlay new content, and carries the change into the overlays that hold a copy of it
export function setOverlayText(overlay: Overlay, text: string, updated = new Set<string>()) {
  const before = overlay.text;
  overlay.text = text;
  overlay.lastUsed = Date.now();
  // an overlay can't end up updating itself through the ones inside it
  updated.add(overlay.id);
  for (const parent of overlayStore.overlays) {
    if (updated.has(parent.id)) continue;
    const merged = overlaySpans(parent.text)
      .filter((span) => span.name === `@${overlay.id}`)
      .reduceRight((result, span) => {
        const copy = mergeOverlayChange(spanBody(result, span), before, text);
        return `${result.slice(0, span.nameEnd)}\n${copy}${span.closed ? '\n' : ''}${result.slice(span.bodyEnd)}`;
      }, parent.text);
    if (merged !== parent.text) setOverlayText(parent, merged, updated);
  }
}

export function overlayTags(overlay: Overlay) {
  return tagKeys(fromStored(overlay.text));
}

const CHARACTER_LINE = new RegExp(`^\\s*${CHARACTER}(?=[\\s,]|$)`);
const EXTRAS_LINE = new RegExp(`^\\s*${EXTRAS}(?=[\\s,]|$)`);
const INLINE_EXTRAS = new RegExp(`(?<=^|[\\s,])${EXTRAS}(?=[\\s,]|$)`);
const MIN_TAG_MATCH = 5;

const nonGenderKeys = (tags: readonly string[]) =>
  [...new Set(tags.map(bareTag).map(tagKey).filter((key) => key && !isGenderWord(key)))];

const blockOwnTagKeys = (block: Block) => nonGenderKeys(parseTags(block.ownPositive));

export type CharacterBlockMatch = {
  readonly block: Block;
  readonly overlay: Overlay;
  readonly isUnknown: boolean;
};

// Matches every non-empty /c block in the prompt to a saved character overlay (or unknownOverlay when none match):
// 1. Danbooru `character` tag match (best overall tag overlap wins if multiple overlays share a character tag)
// 2. Overlays without any Danbooru `character` tag: >= 5 matching tags (or all tags if the overlay has < 5 tags)
// 3. Checkbox-pinned fallback for small edited overlays
// 4. Unmatched non-empty /c blocks tie to the `unknown` placeholder overlay
export function matchCharacterBlocks(
  text: string,
  categories: ReadonlyMap<string, TagCategory> = knownCategories,
  blocks: readonly Block[] = parsePrompt(text).blocks,
): CharacterBlockMatch[] {
  const charBlocks = blocks.filter((block) => block.character && !block.freeSlot && !block.emptyCharacterSlot);
  if (!charBlocks.length) return [];

  const savedCharacters = overlayStore.overlays.filter((overlay) => overlay.kind === 'character');
  const overlayInfo = savedCharacters.map((overlay) => {
    const keys = nonGenderKeys(parseTags(fromStored(overlay.text)));
    const keySet = new Set(keys);
    const charTagKeys = keys.filter((key) => categories.get(key) === 'character');
    const nameKey = tagKey(overlay.name);
    if (nameKey && categories.get(nameKey) === 'character' && !charTagKeys.includes(nameKey)) {
      charTagKeys.push(nameKey);
    }
    return { overlay, keys, keySet, charTagKeys };
  });

  const blockKeysList = charBlocks.map((block) => new Set(blockOwnTagKeys(block)));
  const assigned = new Array<Overlay | null>(charBlocks.length).fill(null);
  const claimed = new Set<string>();

  const overlapCount = (blockKeys: ReadonlySet<string>, overlayKeys: readonly string[]) => {
    let count = 0;
    for (const key of overlayKeys) if (blockKeys.has(key)) count++;
    return count;
  };

  // Pass 1: match by Danbooru character tag
  for (let i = 0; i < charBlocks.length; i++) {
    const blockKeys = blockKeysList[i];
    const blockCharTags = [...blockKeys].filter((key) => categories.get(key) === 'character');
    if (!blockCharTags.length) continue;

    let best: { overlay: Overlay; score: number } | null = null;
    for (const info of overlayInfo) {
      if (claimed.has(info.overlay.id)) continue;
      const matchesCharTag = blockCharTags.some(
        (tag) => info.charTagKeys.includes(tag) || info.keySet.has(tag) || tagKey(info.overlay.name) === tag,
      );
      if (!matchesCharTag) continue;
      const score = overlapCount(blockKeys, info.keys);
      if (!best || score > best.score) best = { overlay: info.overlay, score };
    }
    if (best) {
      assigned[i] = best.overlay;
      claimed.add(best.overlay.id);
    }
  }

  // Pass 2: overlays without Danbooru character tags match by shared tag count (>= 5, or all tags if < 5)
  for (let i = 0; i < charBlocks.length; i++) {
    if (assigned[i]) continue;
    const blockKeys = blockKeysList[i];
    let best: { overlay: Overlay; overlap: number; ratio: number } | null = null;
    for (const info of overlayInfo) {
      if (claimed.has(info.overlay.id) || info.charTagKeys.length > 0 || !info.keys.length) continue;
      const overlap = overlapCount(blockKeys, info.keys);
      const needed = info.keys.length >= MIN_TAG_MATCH ? MIN_TAG_MATCH : info.keys.length;
      if (overlap < needed) continue;
      const ratio = overlap / info.keys.length;
      if (!best || overlap > best.overlap || (overlap === best.overlap && ratio > best.ratio)) {
        best = { overlay: info.overlay, overlap, ratio };
      }
    }
    if (best) {
      assigned[i] = best.overlay;
      claimed.add(best.overlay.id);
    }
  }

  // Pass 3: checkbox-pinned fallback for small overlays whose tags were edited after enabling
  for (let i = 0; i < charBlocks.length; i++) {
    if (assigned[i]) continue;
    const block = charBlocks[i];
    const blockKeys = blockKeysList[i];
    for (const info of overlayInfo) {
      if (claimed.has(info.overlay.id)) continue;
      if (pinnedCharacterLines.get(info.overlay.id) !== block.startLine) continue;
      if (overlapCount(blockKeys, info.keys) > 0) {
        assigned[i] = info.overlay;
        claimed.add(info.overlay.id);
        break;
      }
    }
  }

  // Pass 4: any remaining unmatched /c block maps to the unknown placeholder overlay
  return charBlocks.map((block, index) => {
    const matched = assigned[index];
    return matched ? { block, overlay: matched, isUnknown: false } : { block, overlay: unknownOverlay, isUnknown: true };
  });
}

// Updates unknownOverlay when an unmatched /c block is present; preserves its stored tags when switched off
export function syncUnknownOverlay(text: string, categories: ReadonlyMap<string, TagCategory> = knownCategories) {
  const unmatched = matchCharacterBlocks(text, categories).find((match) => match.isUnknown);
  if (!unmatched) return;
  const tags = characterTags(characterBlockText(unmatched.block));
  if (!tags) return;
  const gender = genderOf(parseTags(unmatched.block.ownPositive));
  if (unknownOverlay.text !== tags) unknownOverlay.text = tags;
  if (unknownOverlay.gender !== gender) unknownOverlay.gender = gender;
}

// Migrates legacy prompts containing `/co Name` header lines into plain `/c` blocks (filling saved tags if missing)
export function withSavedCharacterTags(text: string) {
  const headers = characterHeaders(text);
  if (!headers.length) return text;
  const lines = text.split('\n');
  for (const header of headers.toReversed()) {
    const overlay = characterNamed(header.name);
    const hasCharacterLine = CHARACTER_LINE.test(lines[header.line + 1] ?? '');
    const typed = hasCharacterLine ? lines[header.line + 1].replace(CHARACTER_LINE, '').trim() : '';
    const indent = hasCharacterLine ? lines[header.line + 1].match(/^\s*/)![0] : lines[header.line].match(/^\s*/)![0];
    if (overlay) {
      const saved = fromStored(overlay.text);
      const needsSaved = !typed || !tagKeys(typed).some((key) => tagKeys(saved).includes(key));
      const merged = needsSaved ? characterTags(`${CHARACTER} ${saved}\n${CHARACTER} ${typed}`) : typed;
      const replacement = [CHARACTER, merged].filter(Boolean).join(' ');
      lines.splice(header.line, hasCharacterLine ? 2 : 1, `${indent}${replacement}`);
    } else if (hasCharacterLine) {
      lines.splice(header.line, 1);
    } else {
      lines.splice(header.line, 1, `${indent}${CHARACTER}`);
    }
  }
  return lines.join('\n');
}

// the count tags the prompt's characters add up to, shown in front of it and sent with it. none when one is written
// in the prompt. an empty /x or empty /c sends nothing, so it isn't a character
export function characterCount(
  text: string,
  blocks: readonly Block[] = parsePrompt(text).blocks,
  categories: ReadonlyMap<string, TagCategory> = knownCategories,
) {
  if (hasCountTag(blocks)) return '';
  const matches = new Map(matchCharacterBlocks(text, categories, blocks).map((match) => [match.block, match]));
  const characters = blocks.filter((block) => block.character && !block.emptyCharacterSlot && (block.positive.trim() || block.undesired.trim()));
  return countTags(
    characters.map((block) => {
      const match = matches.get(block);
      return match?.overlay.gender ?? genderOf(parseTags(block.positive));
    }),
  );
}

// the prompt as it's sent: each matched character's /c line gets its overlay's gender word in front if it doesn't
// already have one, and the count tags go in front
export function expandOverlays(text: string, categories: ReadonlyMap<string, TagCategory> = knownCategories) {
  const cleaned = withSavedCharacterTags(text);
  const { blocks } = parsePrompt(cleaned);
  const count = characterCount(cleaned, blocks, categories);
  const matches = matchCharacterBlocks(cleaned, categories, blocks);
  const lines = cleaned.split('\n');
  for (const match of matches.toReversed()) {
    const gender = match.overlay.gender;
    if (!gender) continue;
    if (parseTags(match.block.ownPositive).some(isGenderWord)) continue;
    const lineIndex = match.block.startLine;
    const line = lines[lineIndex];
    if (!line) continue;
    const markerMatch = line.match(new RegExp(`(${CHARACTER})(?=[\\s,]|$)`));
    if (!markerMatch || markerMatch.index === undefined) continue;
    const afterMarker = markerMatch.index + markerMatch[0].length;
    const rest = line.slice(afterMarker).trimStart();
    const word = GENDER_WORD[gender];
    const joined = rest ? `${word}, ${rest}` : word;
    lines[lineIndex] = `${line.slice(0, afterMarker)} ${joined}`;
  }
  const expanded = lines.join('\n');
  return count ? withCountTags(expanded, count) : expanded;
}

const hasTags = (line: string) => tagKeys(line).length > 0;

const lineStartOffset = (lines: readonly string[], lineIndex: number) =>
  lines.slice(0, lineIndex).reduce((sum, line) => sum + line.length + 1, 0);

const inTemplate = (text: string, offset: number) =>
  overlaySpans(text).some((span) => span.marker === TEMPLATE && span.start <= offset && offset < span.end);

const savedCharacterText = (overlay: Overlay) => (isUnknownOverlay(overlay) ? overlay.text : fromStored(overlay.text));

// splits a character block's line range into its own lines (/c + own /u) and its extras lines (/x + extras /u)
function characterBlockParts(lines: readonly string[], block: Block) {
  const firstLine = lines[block.startLine] ?? '';
  const inlineExtras = firstLine.match(INLINE_EXTRAS);
  if (inlineExtras && inlineExtras.index !== undefined) {
    return {
      inlineExtrasAt: inlineExtras.index,
      ownEnd: block.startLine + 1,
      extrasStart: block.startLine,
      end: block.endLine + 1,
      hasExtras: true,
    };
  }
  let extrasStart = block.endLine + 1;
  for (let i = block.startLine + 1; i <= block.endLine; i++) {
    if (EXTRAS_LINE.test(lines[i] ?? '')) {
      extrasStart = i;
      break;
    }
  }
  return {
    inlineExtrasAt: -1,
    ownEnd: extrasStart,
    extrasStart,
    end: block.endLine + 1,
    hasExtras: extrasStart <= block.endLine,
  };
}

function removeCharacterBlock(text: string, block: Block) {
  const lines = text.split('\n');
  const parts = characterBlockParts(lines, block);
  const startOffset = lineStartOffset(lines, block.startLine);

  let extrasHaveTags = false;
  if (parts.inlineExtrasAt !== -1) {
    const inlineRest = lines[block.startLine].slice(parts.inlineExtrasAt);
    extrasHaveTags = hasTags(inlineRest) || lines.slice(block.startLine + 1, parts.end).some(hasTags);
  } else if (parts.hasExtras) {
    extrasHaveTags = lines.slice(parts.extrasStart, parts.end).some(hasTags);
  }

  const keepsExtras = parts.hasExtras && (inTemplate(text, startOffset) || extrasHaveTags);
  if (parts.inlineExtrasAt !== -1) {
    if (keepsExtras) {
      lines[block.startLine] = lines[block.startLine].slice(parts.inlineExtrasAt).trimStart();
    } else {
      lines.splice(block.startLine, parts.end - block.startLine);
    }
  } else if (keepsExtras) {
    lines.splice(block.startLine, parts.ownEnd - block.startLine);
  } else {
    lines.splice(block.startLine, parts.end - block.startLine);
  }
  return withoutBlankEnd(lines.join('\n').replace(/\n{3,}/g, '\n\n')).trimStart();
}

function insertCharacterLines(text: string, ownLines: readonly string[]): { text: string; insertedLine: number } {
  const counted = withCountTags(text, '');
  const blocks = parsePrompt(counted).blocks;

  const emptySlot = blocks.find((block) => block.emptyCharacterSlot);
  if (emptySlot) {
    const lines = counted.split('\n');
    const line = lines[emptySlot.startLine];
    const match = line.match(new RegExp(`${CHARACTER}(?=[\\s,]|$)`));
    if (match && match.index !== undefined) {
      const beforeMarker = line.slice(0, match.index).trimEnd();
      const afterMarker = line.slice(match.index + match[0].length).trimStart();
      const replacement = [...(beforeMarker ? [beforeMarker] : []), ...ownLines, ...(afterMarker ? [afterMarker] : [])];
      const insertedLine = emptySlot.startLine + (beforeMarker ? 1 : 0);
      lines.splice(emptySlot.startLine, 1, ...replacement);
      return { text: lines.join('\n'), insertedLine };
    }
  }

  const slot = blocks.find((block) => block.freeSlot);
  if (!slot) {
    const prefix = withoutBlankEnd(counted);
    const blockText = [...ownLines, `${EXTRAS} `].join('\n');
    const result = [prefix, blockText].filter((part) => part.trim()).join('\n\n');
    const insertedLine = prefix.trim() ? prefix.split('\n').length + 1 : 0;
    return { text: result, insertedLine };
  }
  const lines = counted.split('\n');
  lines.splice(slot.startLine, 0, ...ownLines);
  return { text: lines.join('\n'), insertedLine: slot.startLine };
}

// a character fills the first empty /c block in-place if one exists, else goes above the first free /x slot, else
// at the end with a /x of its own. no /co header is written
function withCharacter(text: string, overlay: Overlay, tags = savedCharacterText(overlay)) {
  const own = [[CHARACTER, tags].filter(Boolean).join(' ')];
  const { text: next, insertedLine } = insertCharacterLines(text, own);
  if (!isUnknownOverlay(overlay)) pinnedCharacterLines.set(overlay.id, insertedLine);
  return next;
}

// a template keeps its /x for the next character. anywhere else a /x with nothing typed goes with the character
function withoutCharacter(text: string, overlay: Overlay, categories: ReadonlyMap<string, TagCategory> = knownCategories) {
  pinnedCharacterLines.delete(overlay.id);
  const matches = matchCharacterBlocks(text, categories);
  const match = matches.find((each) => each.overlay.id === overlay.id);
  if (!match) return text;
  if (isUnknownOverlay(overlay)) {
    const tags = characterTags(characterBlockText(match.block));
    if (tags) {
      unknownOverlay.text = tags;
      unknownOverlay.gender = genderOf(parseTags(match.block.ownPositive));
    }
  }
  return removeCharacterBlock(text, match.block);
}

export function toggleCharacter(
  text: string,
  overlay: Overlay,
  on: boolean,
  categories: ReadonlyMap<string, TagCategory> = knownCategories,
) {
  if (!isUnknownOverlay(overlay)) overlay.lastUsed = Date.now();
  return on ? withCharacter(text, overlay) : withoutCharacter(text, overlay, categories);
}

export function toggleTags(text: string, overlay: Overlay, on: boolean) {
  overlay.lastUsed = Date.now();
  return on ? withOverlay(text, overlay.name, fromStored(overlay.text)) : withoutOverlay(text, overlay.name);
}

// the characters inside a template span, as their own /c lines
function charactersIn(text: string, span: OverlaySpan) {
  const lines = text.split('\n');
  const { blocks } = parsePrompt(text);
  const result: string[][] = [];
  for (const block of blocks) {
    if (!block.character || block.freeSlot || block.emptyCharacterSlot) continue;
    const offset = lineStartOffset(lines, block.startLine);
    if (span.start > offset || offset >= span.end) continue;
    const parts = characterBlockParts(lines, block);
    if (parts.inlineExtrasAt !== -1) {
      const ownLine = lines[block.startLine].slice(0, parts.inlineExtrasAt).trimEnd();
      if (ownLine) result.push([ownLine]);
    } else {
      result.push(lines.slice(block.startLine, parts.ownEnd));
    }
  }
  return result;
}

// one template at a time, null takes it out. the characters stay: they move out of the old one, and the ones with
// nothing typed on their /x lines move into the new one's free /x lines
export function pickTemplate(text: string, template: Overlay | null) {
  let next = text;
  for (let span = overlaySpans(next).find((each) => each.marker === TEMPLATE); span; span = overlaySpans(next).find((each) => each.marker === TEMPLATE)) {
    const characters = charactersIn(next, span);
    next = withoutOverlay(next, span.name);
    for (const ownLines of characters) next = insertCharacterLines(next, ownLines).text;
  }
  if (!template) return next;
  template.lastUsed = Date.now();
  next = withOverlay(next, template.name, fromStored(template.text), TEMPLATE);
  const lines = next.split('\n');
  const { blocks } = parsePrompt(next);
  const movable: { ownLines: string[]; startLine: number }[] = [];
  for (const block of blocks) {
    if (!block.character || block.freeSlot || block.emptyCharacterSlot) continue;
    const offset = lineStartOffset(lines, block.startLine);
    if (inTemplate(next, offset)) continue;
    const parts = characterBlockParts(lines, block);
    const extrasHaveTags =
      parts.inlineExtrasAt !== -1
        ? hasTags(lines[block.startLine].slice(parts.inlineExtrasAt)) || lines.slice(block.startLine + 1, parts.end).some(hasTags)
        : parts.hasExtras && lines.slice(parts.extrasStart, parts.end).some(hasTags);
    if (extrasHaveTags) continue;
    const ownLines =
      parts.inlineExtrasAt !== -1
        ? [lines[block.startLine].slice(0, parts.inlineExtrasAt).trimEnd()]
        : lines.slice(block.startLine, parts.ownEnd);
    movable.push({ ownLines, startLine: block.startLine });
  }
  for (const item of movable) {
    if (!parsePrompt(next).blocks.some((block) => block.freeSlot || block.emptyCharacterSlot)) break;
    const currentBlocks = parsePrompt(next).blocks;
    const target = currentBlocks.find(
      (block) => block.character && !block.freeSlot && !block.emptyCharacterSlot && !inTemplate(next, lineStartOffset(next.split('\n'), block.startLine)),
    );
    if (!target) break;
    next = removeCharacterBlock(next, target);
    next = insertCharacterLines(next, item.ownLines).text;
  }
  return next;
}

export const isOverlayOn = (text: string, overlay: Overlay, categories: ReadonlyMap<string, TagCategory> = knownCategories) => {
  if (overlay.kind === 'character') {
    return matchCharacterBlocks(text, categories).some((match) => match.overlay.id === overlay.id);
  }
  return overlayNames(text).has(overlay.name);
};

// a template's copy as the template saves it: without the characters put in it and the count tags
export function asTemplate(body: string) {
  const lines = body.split('\n');
  const { blocks } = parsePrompt(body);
  for (const block of blocks.toReversed()) {
    if (!block.character || block.freeSlot || block.emptyCharacterSlot) continue;
    const parts = characterBlockParts(lines, block);
    if (parts.inlineExtrasAt !== -1) {
      lines[block.startLine] = lines[block.startLine].slice(parts.inlineExtrasAt).trimStart();
    } else if (parts.hasExtras) {
      lines.splice(block.startLine, parts.ownEnd - block.startLine);
    } else {
      lines.splice(block.startLine, parts.end - block.startLine);
    }
  }
  return withCountTags(lines.join('\n'), '').trim();
}

export type PreparedOverlayItem = {
  readonly overlay: Overlay;
  readonly displayText: string;
  readonly tagCount: number;
  readonly on: boolean;
  // the tags its copy in the prompt has gained and lost, which Update saves. a character's copy is its /c line
  readonly changes: { readonly added: number; readonly removed: number } | null;
};

// builds the overlay list state from a single parse of the prompt so typing doesn't re-parse per overlay
export function prepareOverlayItems(
  text: string,
  spans: readonly OverlaySpan[],
  categories: ReadonlyMap<string, TagCategory> = knownCategories,
): PreparedOverlayItem[] {
  const overlayById = new Map(overlayStore.overlays.map((overlay) => [overlay.id, overlay]));
  const spanByName = new Map<string, OverlaySpan>();
  for (const span of spans) {
    if (!spanByName.has(span.name)) spanByName.set(span.name, span);
  }
  const matches = matchCharacterBlocks(text, categories);
  const matchByOverlayId = new Map<string, CharacterBlockMatch>();
  for (const match of matches) {
    if (!matchByOverlayId.has(match.overlay.id)) matchByOverlayId.set(match.overlay.id, match);
  }

  const items: PreparedOverlayItem[] = overlayStore.overlays.map((overlay) => {
    const displayText = renameSpans(overlay.text, (name) => (name.startsWith('@') ? overlayById.get(name.slice(1))?.name : undefined));
    const saved = tagKeys(displayText);
    const span = spanByName.get(overlay.name);
    const charMatch = overlay.kind === 'character' ? matchByOverlayId.get(overlay.id) : undefined;

    let changes: PreparedOverlayItem['changes'] = null;
    if (overlay.kind === 'character' && charMatch) {
      const current = nonGenderKeys(parseTags(charMatch.block.ownPositive));
      const savedNonGender = saved.filter((key) => !isGenderWord(key));
      changes = {
        added: current.filter((key) => !savedNonGender.includes(key)).length,
        removed: savedNonGender.filter((key) => !current.includes(key)).length,
      };
    } else if (span) {
      const body = spanBody(text, span);
      const template = overlay.kind === 'template';
      const current = tagKeys(template ? asTemplate(body) : body);
      const counts = (key: string) => !template || !isCountTag(key);
      changes = {
        added: current.filter((key) => counts(key) && !saved.includes(key)).length,
        removed: saved.filter((key) => counts(key) && !current.includes(key)).length,
      };
    }
    return { overlay, displayText, tagCount: saved.length, on: !!span || !!charMatch, changes };
  });

  // show the placeholder `unknown` overlay whenever it holds a character's tags (or an unmatched /c block is active)
  const unknownMatch = matchByOverlayId.get(UNKNOWN_OVERLAY_ID);
  const unknownText = unknownMatch ? characterTags(characterBlockText(unknownMatch.block)) || unknownOverlay.text : unknownOverlay.text;
  if (unknownText) {
    const saved = tagKeys(unknownText);
    items.unshift({
      overlay: unknownOverlay,
      displayText: unknownText,
      tagCount: saved.length,
      on: !!unknownMatch,
      changes: null,
    });
  }

  return items;
}

// saves what the overlay's copy in the prompt has gained and lost. a character's copy is its /c line
export function updateOverlay(text: string, overlay: Overlay, categories: ReadonlyMap<string, TagCategory> = knownCategories) {
  if (overlay.kind === 'character') {
    const match = matchCharacterBlocks(text, categories).find((each) => each.overlay.id === overlay.id);
    if (match) setOverlayText(overlay, toStored(characterTags(characterBlockText(match.block))));
    return text;
  }
  const span = overlaySpans(text).find((each) => each.name === overlay.name);
  if (span) {
    const body = spanBody(text, span);
    setOverlayText(overlay, toStored(overlay.kind === 'template' ? asTemplate(body) : body));
  }
  return text;
}

// normalizes a typed character block to its saved overlay's /c and /x lines (without /co)
export function withBlockAsCharacter(text: string, block: Block, name: string) {
  const overlay = characterNamed(name);
  if (!overlay) return text;
  if (!block.startsAtLineStart) return withCharacter(text, overlay);
  const lines = text.split('\n');
  const closing = overlayTokens(lines[block.endLine])
    .filter((token) => token.name === null)
    .map((token) => ` ${token.marker}`)
    .join('');
  const own = [CHARACTER, savedCharacterText(overlay)].filter(Boolean).join(' ');
  lines.splice(block.startLine, block.endLine - block.startLine + 1, own, `${extrasLine(block)}${closing}`);
  pinnedCharacterLines.set(overlay.id, block.startLine);
  return lines.join('\n');
}

// a character named only in the base prompt is taken out of it, and goes in as the character overlay
export function withNameAsCharacter(text: string, tag: string, name: string) {
  const overlay = characterNamed(name);
  if (!overlay) return text;
  const { blocks } = parsePrompt(text);
  const lines = text.split('\n').map((line, index) => {
    if (blocks.some((block) => block.character && block.startLine <= index && index <= block.endLine)) return line;
    const pieces = line.split(',');
    const kept = pieces.filter((piece) => tagKeys(piece)[0] !== tagKeys(tag)[0]);
    return kept.length === pieces.length ? line : kept.join(',').trim();
  });
  return withCharacter(lines.join('\n'), overlay);
}

// the whole prompt as a template, between /t lines
export function withPromptAsTemplate(text: string, name: string) {
  return withOverlay('', name, text, TEMPLATE);
}

// typing /c automatically expands into `/c\n/x ` with the caret left right after `/c`
export function autoExpandCharacterMarker(text: string, caret: number): { readonly insert: string; readonly caret: number } | null {
  const lineStart = text.lastIndexOf('\n', caret - 1) + 1;
  const lineEndIndex = text.indexOf('\n', caret);
  const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex;
  const before = text.slice(lineStart, caret);
  const after = text.slice(caret, lineEnd);
  if (after.trim()) return null;
  if (!/(?:^|[\s,])\/c$/.test(before)) return null;
  const nextLine = lineEndIndex === -1 ? '' : text.slice(lineEndIndex + 1).split('\n', 1)[0];
  if (CONTINUES_CHARACTER.test(nextLine)) return null;
  return { insert: '\n/x ', caret };
}

// what a line break typed at the end of a /t or /o line naming a saved overlay puts after it: the template's or
// overlay's content and its closing marker. null when there's nothing to put in, like a template that's already closed
export function overlayLinesAt(text: string, caret: number): { readonly insert: string; readonly caret: number } | null {
  if (text[caret - 1] !== '\n') return null;
  const lineStart = text.lastIndexOf('\n', caret - 2) + 1;
  const line = text.slice(lineStart, caret - 1);
  const [current = ''] = text.slice(caret).split('\n');
  if (current.trim()) return null;

  const [token, ...rest] = overlayTokens(line);
  if (!token?.name || rest.length) return null;
  const overlay = byName(token.name);
  const span = overlaySpans(text).find((each) => each.nameEnd === lineStart + token.end);
  if (!overlay || overlay.kind !== (token.marker === TEMPLATE ? 'template' : 'tags') || span?.closed) return null;
  const body = fromStored(overlay.text).trim();
  return { insert: `${body}\n${token.marker}`, caret: caret + body.length };
}

export function removeOverlay(removed: Overlay) {
  if (isUnknownOverlay(removed)) {
    clearUnknownOverlay();
    return;
  }
  pinnedCharacterLines.delete(removed.id);
  // the overlays holding it keep its content under its name
  for (const overlay of overlayStore.overlays) {
    overlay.text = renameSpans(overlay.text, (name) => (name === `@${removed.id}` ? removed.name : undefined));
  }
  overlayStore.overlays = overlayStore.overlays.filter((each) => each !== removed);
  overlayStore.removedIds.push(removed.id);
}

// overlays from a backup or another device that aren't saved here. one with the same id or the same content is,
// even if it was edited since. skippedIds leaves out more, like the ones deleted here
export function overlayAdditions(incoming: readonly Overlay[], skippedIds: ReadonlySet<string> = new Set()) {
  return incoming.filter(
    (overlay) => !skippedIds.has(overlay.id) && !overlayStore.overlays.some((saved) => saved.id === overlay.id || saved.text === overlay.text),
  );
}

const sameLora = (first: LoraChoice | null | undefined, second: LoraChoice | null | undefined) =>
  (first?.file ?? '') === (second?.file ?? '') && (first?.strength ?? 1) === (second?.strength ?? 1);

// another device's copies of overlays saved here, where it has changed them
export function changedOverlays(incoming: readonly Overlay[]) {
  return incoming.filter((overlay) => {
    const saved = overlayStore.overlays.find((each) => each.id === overlay.id);
    return (
      saved &&
      (saved.text !== overlay.text ||
        saved.name !== overlay.name ||
        saved.kind !== overlay.kind ||
        (saved.gender ?? null) !== (overlay.gender ?? null) ||
        !sameLora(saved.lora, overlay.lora))
    );
  });
}

// replaces a saved overlay with another device's version of it. the overlays holding it get the change too. returns
// its name before and after, for the prompt's /o and /t lines
export function takeOverlayVersion(version: Overlay) {
  const saved = overlayStore.overlays.find((overlay) => overlay.id === version.id);
  if (!saved) return null;
  if (saved.text !== version.text) setOverlayText(saved, version.text);
  saved.kind = version.kind;
  saved.gender = version.gender ?? null;
  saved.lora = version.lora?.file ? { file: version.lora.file, strength: version.lora.strength } : null;
  const oldName = saved.name;
  if (version.name !== oldName) {
    const taken = overlayStore.overlays.some((overlay) => overlay !== saved && overlay.name === version.name);
    saved.name = taken ? uniqueName(version.name) : version.name;
  }
  return { oldName, newName: saved.name };
}

// they keep their ids so the overlays inside others still find them. one inside that's saved here under another id
// is pointed at that one instead. the prompt finds overlays by name, so a taken name gets a number
export function importOverlays(incoming: readonly Overlay[], skippedIds?: ReadonlySet<string>) {
  const savedIds = new Map<string, string>();
  for (const overlay of incoming) {
    const duplicate = overlayStore.overlays.find((saved) => saved.text === overlay.text && saved.id !== overlay.id);
    if (duplicate && overlay.id) savedIds.set(overlay.id, duplicate.id);
  }
  const added = overlayAdditions(incoming, skippedIds);
  for (const overlay of added) {
    const text = renameSpans(overlay.text, (name) => {
      const savedId = name.startsWith('@') ? savedIds.get(name.slice(1)) : undefined;
      return savedId && `@${savedId}`;
    });
    overlayStore.overlays.push({
      ...overlay,
      id: overlay.id || crypto.randomUUID(),
      name: uniqueName(overlay.name),
      text,
      gender: overlay.gender ?? null,
      lastUsed: overlay.lastUsed ?? 0,
    });
  }
  return added.length;
}

// migrate any legacy /co lines from stored prompts on startup
prompt.text = withSavedCharacterTags(prompt.text);

// a character's type is its gender
export type OverlayType = 'template' | Gender | 'tags';

export const isCharacterType = (type: OverlayType): type is Gender => type !== 'template' && type !== 'tags';

// what the prompt has that can be saved: its unmatched characters, the /o and /t lines with names that aren't saved,
// and the whole prompt. convert rewrites the prompt to use the overlay once it's saved under its final name
export type OverlaySuggestion = {
  readonly key: string;
  readonly name: string;
  readonly type: OverlayType;
  readonly tags: string;
  readonly convert: (text: string, name: string) => string;
};

// Danbooru's categories say which of the prompt's tags are named characters
export function overlaySuggestions(source: string, categories: ReadonlyMap<string, TagCategory>): OverlaySuggestion[] {
  const whole = source.trim();
  if (!whole) return [];
  const { blocks, spans } = parsePrompt(source);
  const isCharacter = (tag: string) => categories.get(tagKey(tag)) === 'character';
  const savedTexts = new Set(overlayStore.overlays.map((overlay) => overlay.text));
  const savedNames = new Set(overlayStore.overlays.map((overlay) => overlay.name));
  const savedCharacters = new Set(overlayStore.overlays.filter((overlay) => overlay.kind === 'character').flatMap(overlayTags));
  const matches = matchCharacterBlocks(source, categories, blocks);
  const unmatchedBlocks = matches.filter((match) => match.isUnknown).map((match) => match.block);
  const matchedBlockSet = new Set(matches.filter((match) => !match.isUnknown).map((match) => match.block));
  const tagsOf = (block: Block) => parseTags(block.positive).map(bareTag);
  const genderFor = (tags: readonly string[]) => genderOf(tags) ?? baseGender(blocks) ?? 'female';
  const list: OverlaySuggestion[] = [];

  // a named character's own unmatched block, if it has one, is saved with it
  const names = [...new Set(blocks.filter((block) => !matchedBlockSet.has(block)).flatMap(tagsOf).filter(isCharacter))];
  for (const name of names.filter((each) => !savedCharacters.has(tagKey(each)))) {
    const own = unmatchedBlocks.find((block) => tagsOf(block).some((tag) => tagKey(tag) === tagKey(name)));
    list.push({
      key: `name ${name}`,
      name,
      type: genderFor(own ? parseTags(own.positive) : []),
      tags: own ? characterTags(characterBlockText(own)) : name,
      convert: (text, saved) => (own ? withBlockAsCharacter(text, own, saved) : withNameAsCharacter(text, name, saved)),
    });
  }

  unmatchedBlocks.forEach((block, index) => {
    const tags = characterTags(characterBlockText(block));
    if (!tags || tagsOf(block).some(isCharacter) || savedTexts.has(toStored(tags))) return;
    const name = `character ${index + 1}`;
    list.push({ key: `block ${block.startLine}`, name, type: genderFor(parseTags(block.positive)), tags, convert: (text, saved) => withBlockAsCharacter(text, block, saved) });
  });

  // an unclosed one is closed, so it doesn't run on into what's typed after it
  for (const span of spans) {
    const body = spanBody(source, span);
    if (savedNames.has(span.name) || !body) continue;
    const template = span.marker === TEMPLATE;
    list.push({
      key: `span ${span.start}`,
      name: span.name,
      type: template ? 'template' : 'tags',
      tags: template ? asTemplate(body) : body,
      convert: (text, saved) => {
        const closed = span.closed ? text : `${text.slice(0, span.bodyEnd)}\n${span.marker}${text.slice(span.bodyEnd)}`;
        return renameSpans(closed, (name) => (name === span.name ? saved : undefined));
      },
    });
  }

  if (!savedTexts.has(toStored(whole))) {
    list.push({ key: 'prompt', name: 'Prompt', type: 'tags', tags: whole, convert: (text, saved) => withOverlay('', saved, text) });
  }
  const template = asTemplate(whole);
  if (template && !spans.some((span) => span.marker === TEMPLATE) && !savedTexts.has(toStored(template))) {
    list.push({ key: 'template', name: 'Template', type: 'template', tags: template, convert: withPromptAsTemplate });
  }
  return list;
}

// a character keeps only its own tags, without a gender word or extras
export function saveOverlay(name: string, tags: string, type: OverlayType, lora: LoraChoice | null = null) {
  return isCharacterType(type)
    ? addOverlay(name, toStored(characterTags(tags)), 'character', type, lora)
    : addOverlay(name, toStored(tags.trim()), type, null, lora);
}

// updates an existing overlay's name, type/gender, tags, and LoRA binding
export function editOverlay(
  overlay: Overlay,
  updates: { name: string; text: string; type: OverlayType; lora: LoraChoice | null },
): { oldName: string; newName: string } {
  const oldName = overlay.name;
  const trimmedName = updates.name.trim();
  if (trimmedName && trimmedName !== oldName) {
    const taken = overlayStore.overlays.some((each) => each !== overlay && each.name === trimmedName);
    overlay.name = taken ? uniqueName(trimmedName) : trimmedName;
  }
  overlay.kind = isCharacterType(updates.type) ? 'character' : updates.type;
  overlay.gender = isCharacterType(updates.type) ? updates.type : null;
  overlay.lora = updates.lora?.file ? { file: updates.lora.file, strength: updates.lora.strength } : null;
  const body = isCharacterType(updates.type) ? characterTags(updates.text) : updates.text.trim();
  setOverlayText(overlay, toStored(body));
  return { oldName, newName: overlay.name };
}

const matchesLoraFile = (file: string, target: string) => file === target || matchLora(target, [file]) !== undefined;

export function applyOverlayLora(
  currentLoras: readonly LoraChoice[],
  overlay: Overlay,
  on: boolean,
  activeOverlays: readonly Overlay[],
): LoraChoice[] {
  const target = overlay.lora;
  if (!target?.file) return [...currentLoras];
  if (on) {
    const existingIndex = currentLoras.findIndex((lora) => matchesLoraFile(lora.file, target.file));
    if (existingIndex === -1) return [...currentLoras, { file: target.file, strength: target.strength }];
    return currentLoras.map((lora, index) => (index === existingIndex ? { ...lora, strength: target.strength } : lora));
  }
  const keptByOther = activeOverlays.some(
    (other) => other !== overlay && !!other.lora?.file && matchesLoraFile(other.lora.file, target.file),
  );
  if (keptByOther) return [...currentLoras];
  return currentLoras.filter((lora) => !matchesLoraFile(lora.file, target.file));
}

export function activeOverlaysIn(text: string, categories: ReadonlyMap<string, TagCategory> = knownCategories): Overlay[] {
  const activeNames = overlayNames(text);
  const activeCharIds = new Set(
    matchCharacterBlocks(text, categories)
      .filter((match) => !match.isUnknown)
      .map((match) => match.overlay.id),
  );
  return overlayStore.overlays.filter((overlay) =>
    overlay.kind === 'character' ? activeCharIds.has(overlay.id) : activeNames.has(overlay.name),
  );
}

// saves a suggestion as it is, and the prompt uses the overlay in place of what it came from
export function saveSuggestion(text: string, suggestion: OverlaySuggestion) {
  const overlay = saveOverlay(suggestion.name, suggestion.tags, suggestion.type);
  return suggestion.convert(text, overlay.name);
}
