import {
  baseGender,
  characterBlockText,
  characterTags,
  emptyPlaceholder,
  extrasText,
  fillPlaceholder,
  findFilled,
  genderOf,
  isGenderWord,
  parsePrompt,
  PLACEHOLDER,
  placeholderFiller,
  placeholderPrompt,
  withCharacterMarker,
  withCountTags,
  withoutBaseTag,
  withoutFilled,
  type Block,
  type Gender,
} from '$lib/prompt';
import {
  mergeOverlayChange,
  overlayNames,
  overlaySpans,
  renameSpans,
  spanBody,
  tagKeys,
  withOverlay,
  withOverlayAround,
  withoutOverlay,
  type OverlaySpan,
} from '$lib/overlayText';
import { fromOldSyntax } from '$lib/oldPromptSyntax';
import { parseTags } from '$lib/tags';
import { favourites } from './favourites.svelte';
import { persisted } from './persisted.svelte';

export type Overlay = {
  readonly id: string;
  name: string;
  // the content between its /o lines, a character's starts with /c. overlays inside it are /o @id, so renames follow
  text: string;
  gender: Gender | null;
  lastUsed: number;
};

// filled: the ids of the overlays whose tags are standing in a <char>'s place. removedIds: the ones deleted here, which
// importing other devices' additions automatically doesn't bring back
export const overlayStore = await persisted('overlays.json', {
  overlays: [] as Overlay[],
  filled: [] as string[],
  removedIds: [] as string[],
});

// overlays written with /char ... /c, from here or another device or a backup, are converted
export const withNewSyntax = (overlays: readonly Overlay[]) => overlays.map((overlay) => ({ ...overlay, text: fromOldSyntax(overlay.text) }));

// overlays saved before they had ids get one
overlayStore.overlays = withNewSyntax(overlayStore.overlays).map((overlay) => ({
  ...overlay,
  id: overlay.id ?? crypto.randomUUID(),
  lastUsed: overlay.lastUsed ?? 0,
}));

// prompt text names the overlays inside it, stored text points at their ids
const byName = (name: string) => overlayStore.overlays.find((overlay) => overlay.name === name);
export const toStored = (text: string) => renameSpans(text, (name) => (byName(name) ? `@${byName(name)!.id}` : undefined));
export const fromStored = (text: string) =>
  renameSpans(text, (name) => overlayStore.overlays.find((overlay) => `@${overlay.id}` === name)?.name);

// the prompt finds an overlay by name, so two can't share one
function uniqueName(name: string) {
  const taken = new Set(overlayStore.overlays.map((overlay) => overlay.name));
  let unique = name;
  for (let number = 2; taken.has(unique); number++) unique = `${name} ${number}`;
  return unique;
}

export function addOverlay(name: string, text: string, gender: Gender | null) {
  const overlay = { id: crypto.randomUUID(), name: uniqueName(name), text, gender, lastUsed: Date.now() };
  overlayStore.overlays.push(overlay);
  return overlay;
}

// an overlay's block ends at a blank line, so the chunk's paragraphs are joined
export function addChunkOverlays(chunks: readonly string[]) {
  for (const chunk of chunks) {
    const text = chunk.trim().replace(/\n\s*\n/g, '\n');
    if (!text || overlayStore.overlays.some((overlay) => overlay.text === text)) continue;
    addOverlay('Unnamed', text, null);
  }
}

// the saved chunks from before overlays become overlays once
if (favourites.chunks.length) {
  addChunkOverlays(favourites.chunks.map(fromOldSyntax));
  favourites.chunks = [];
}

// a character saved without its /c gets one when it goes in the prompt, along with its gender's word
export function addsCharacterMarker(overlay: Overlay) {
  const body = fromStored(overlay.text);
  return !!overlay.gender && !body.includes(PLACEHOLDER) && !parsePrompt(body).blocks.some((block) => block.character);
}

// what ticking an overlay puts in the prompt
export function overlayBody(overlay: Overlay) {
  const body = fromStored(overlay.text);
  return addsCharacterMarker(overlay) ? withCharacterMarker(characterTags(body), overlay.gender!) : body;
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
        return `${result.slice(0, span.nameEnd)}\n${copy}${span.closed ? ' ' : ''}${result.slice(span.bodyEnd)}`;
      }, parent.text);
    if (merged !== parent.text) setOverlayText(parent, merged, updated);
  }
}

// the tags an overlay's copy in the prompt has gained and lost. a template's characters, counts and <char> don't count
export function overlayTags(overlay: Overlay) {
  return tagKeys(fromStored(overlay.text));
}

export function overlayChanges(text: string, overlay: Overlay) {
  const span = overlaySpans(text).find((each) => each.name === overlay.name);
  if (!span) return null;
  const saved = overlayTags(overlay);
  const body = spanBody(text, span);
  const template = overlay.text.includes(PLACEHOLDER);
  // the extras of a character's /c block aren't part of the character
  const extras = new Set(template ? [] : tagKeys(extrasText(body)));
  const current = tagKeys(body);
  const ignored = new Set(
    template
      ? [PLACEHOLDER, 'girl', 'boy', 'other', ...overlayStore.overlays.filter((each) => each.gender).flatMap(overlayTags)]
      : [],
  );
  const marked = addsCharacterMarker(overlay);
  const counts = (key: string) =>
    !ignored.has(key) && !(template && /^(\d+\+?|multiple) ?(girl|boy|other)s?$/.test(key)) && !(marked && isGenderWord(key));
  return {
    added: current.filter((key) => counts(key) && !saved.includes(key) && !extras.has(key)).length,
    removed: saved.filter((key) => counts(key) && !current.includes(key)).length,
    body,
  };
}

// where an overlay's tags stand in for a <char>, if they do
function filledPlace(text: string, overlay: Overlay) {
  if (!overlay.gender || !overlayStore.filled.includes(overlay.id)) return null;
  return findFilled(text, placeholderFiller(fromStored(overlay.text), overlay.gender));
}

// a template's copy as the template saves it. the characters filled into it go back to <char>, and so does any other
// name Danbooru has as a character
export function asTemplate(body: string, isCharacter: (tag: string) => boolean) {
  const emptied = overlayStore.overlays.reduce(
    (result, overlay) =>
      overlay.gender && overlayStore.filled.includes(overlay.id) ? emptyPlaceholder(result, placeholderFiller(fromStored(overlay.text), overlay.gender)) : result,
    body,
  );
  return placeholderPrompt(emptied, isCharacter);
}

// where the filled characters' tags are, as offsets into the text, so they show as coming from their overlays
export function filledRanges(text: string, blocks: readonly Block[]) {
  const lines = text.split('\n');
  return overlayStore.overlays.flatMap((overlay) => {
    if (!overlay.gender || !overlayStore.filled.includes(overlay.id)) return [];
    const found = findFilled(text, placeholderFiller(fromStored(overlay.text), overlay.gender), blocks);
    const match = found && lines[found.line].match(found.wholeTags);
    if (!found || !match) return [];
    const start = lines.slice(0, found.line).reduce((offset, line) => offset + line.length + 1, 0) + match.index!;
    return [{ start, end: start + match[0].length }];
  });
}

// the genders of every character currently in the prompt: /c blocks, gendered /o overlays without /c, and
// overlays filled into a <char> in the base prompt
function characterGenders(text: string) {
  const characters = parsePrompt(text).blocks.filter((block) => block.character && !block.positive.includes(PLACEHOLDER));
  const spanGenders = overlaySpans(text).flatMap((span) => {
    const overlay = byName(span.name);
    if (!overlay?.gender) return [];
    const body = spanBody(text, span);
    if (body.includes(PLACEHOLDER) || parsePrompt(body).blocks.some((block) => block.character)) return [];
    return [overlay.gender];
  });
  const names = overlayNames(text);
  return [
    ...characters.map((block) => byName(block.overlay ?? '')?.gender ?? genderOf(parseTags(block.positive))),
    ...spanGenders,
    ...overlayStore.overlays
      .filter((overlay) => !names.has(overlay.name) && filledPlace(text, overlay)?.character === false)
      .map((overlay) => overlay.gender),
  ];
}

// the count tags follow the characters, but only when every one's gender is known. with none left they stay as they are
export function withCharacterCount(text: string) {
  const genders = characterGenders(text);
  if (!genders.length || genders.includes(null)) return text;
  const count = (gender: Gender) => genders.filter((each) => each === gender).length;
  return withCountTags(text, count('female'), count('male'), count('other'), (name) => !!byName(name)?.text.includes(PLACEHOLDER));
}

export function isOverlayOn(text: string, overlay: Overlay) {
  return overlayNames(text).has(overlay.name) || !!filledPlace(text, overlay);
}

export type PreparedOverlayItem = {
  readonly overlay: Overlay;
  readonly displayText: string;
  readonly tagCount: number;
  readonly on: boolean;
  readonly changes: { readonly added: number; readonly removed: number; readonly body: string } | null;
};

// builds the overlay list state from a single parse of the prompt so typing doesn't re-parse per overlay. asTemplate
// turns a template's copy back into what it saves, with <char> where its characters are
export function prepareOverlayItems(
  text: string,
  parsed: { readonly blocks: readonly Block[]; readonly spans: readonly OverlaySpan[] },
  asTemplate: (body: string) => string = (body) => body,
): PreparedOverlayItem[] {
  const overlayById = new Map(overlayStore.overlays.map((overlay) => [overlay.id, overlay]));
  const spanByName = new Map<string, OverlaySpan>();
  for (const span of parsed.spans) {
    if (!spanByName.has(span.name)) spanByName.set(span.name, span);
  }
  const filledSet = new Set(overlayStore.filled);

  const entries = overlayStore.overlays.map((overlay) => {
    const displayText = renameSpans(overlay.text, (name) => (name.startsWith('@') ? overlayById.get(name.slice(1))?.name : undefined));
    const saved = tagKeys(displayText);
    return { overlay, displayText, saved };
  });

  const templateIgnored = new Set([PLACEHOLDER, 'girl', 'boy', 'other']);
  for (const { overlay, saved } of entries) {
    if (!overlay.gender) continue;
    for (const key of saved) templateIgnored.add(key);
  }

  return entries
    .map(({ overlay, displayText, saved }) => {
      const span = spanByName.get(overlay.name);
      const on =
        !!span ||
        (!!overlay.gender &&
          filledSet.has(overlay.id) &&
          !!findFilled(text, placeholderFiller(displayText, overlay.gender), parsed.blocks));

      let changes: PreparedOverlayItem['changes'] = null;
      if (span) {
        const body = spanBody(text, span);
        const template = overlay.text.includes(PLACEHOLDER);
        // a template compares what Update would save, so the character standing in a <char> isn't a change
        const current = tagKeys(template ? asTemplate(body) : body);
        const extras = new Set(template ? [] : tagKeys(extrasText(body)));
        const savedSet = new Set(saved);
        const currentSet = new Set(current);
        const marked = addsCharacterMarker(overlay);
        const counts = (key: string) =>
          (!template || (!templateIgnored.has(key) && !/^(\d+\+?|multiple) ?(girl|boy|other)s?$/.test(key))) &&
          !(marked && isGenderWord(key));
        changes = {
          added: current.filter((key) => counts(key) && !savedSet.has(key) && !extras.has(key)).length,
          removed: saved.filter((key) => counts(key) && !currentSet.has(key)).length,
          body,
        };
      }

      return { overlay, displayText, tagCount: saved.length, on, changes };
    });
}

// a template takes in the characters already ticked, in the order they were. one whose copy in the prompt was edited
// stays where it is, so the edit isn't lost
function addTemplate(text: string, template: Overlay) {
  // with a <char> in a character block, the base prompt's are the same characters again
  const templateText = fromStored(template.text);
  const characterSlots = parsePrompt(templateText).blocks.filter((block) => block.character && block.positive.includes(PLACEHOLDER)).length;
  const slots = characterSlots || templateText.split(PLACEHOLDER).length - 1;
  const characters = overlayStore.overlays
    .filter((overlay) => overlay.gender && overlay !== template && isOverlayOn(text, overlay))
    .filter((overlay) => {
      const changes = overlayChanges(text, overlay);
      return changes ? !changes.added && !changes.removed : filledPlace(text, overlay)?.character === false;
    })
    .toSorted((first, second) => first.lastUsed - second.lastUsed)
    .slice(0, slots);

  let next = text;
  for (const overlay of characters) {
    const filler = placeholderFiller(fromStored(overlay.text), overlay.gender!);
    next = overlayNames(next).has(overlay.name) ? withoutOverlay(next, overlay.name) : withoutFilled(next, filler);
    overlayStore.filled = overlayStore.filled.filter((id) => id !== overlay.id);
  }
  next = withOverlay(next.trim(), template.name, templateText);
  for (const overlay of characters) {
    next = fillPlaceholder(next, placeholderFiller(fromStored(overlay.text), overlay.gender!));
    overlayStore.filled.push(overlay.id);
  }
  return next;
}

// an overlay with a gender fills the first <char> there is, anything else is added at the end
export function toggleOverlay(text: string, overlay: Overlay, on: boolean) {
  const body = overlayBody(overlay);
  const filler = overlay.gender ? placeholderFiller(body, overlay.gender) : null;
  const wasFilled = overlayStore.filled.includes(overlay.id);
  overlayStore.filled = overlayStore.filled.filter((id) => id !== overlay.id);
  overlay.lastUsed = Date.now();
  if (on && filler && text.includes(PLACEHOLDER)) {
    overlayStore.filled.push(overlay.id);
    return withCharacterCount(fillPlaceholder(text, filler));
  }
  if (on) return withCharacterCount(body.includes(PLACEHOLDER) ? addTemplate(text, overlay) : withOverlay(text, overlay.name, body));
  const emptied = wasFilled && filler && !overlayNames(text).has(overlay.name) ? emptyPlaceholder(text, filler) : withoutOverlay(text, overlay.name);
  return withCharacterCount(emptied);
}

// a /c block saved as an overlay, which then gets /o lines around it so it shows ticked
export function addBlockOverlay(text: string, block: Block, name: string) {
  const gender = genderOf(parseTags(block.positive)) ?? baseGender(parsePrompt(text).blocks);
  const overlay = addOverlay(name, characterBlockText(block), gender);
  return block.startsAtLineStart ? withOverlayAround(text, block.startLine, block.endLine, overlay.name) : text;
}

// a named character is saved as just its tag. it counts as filled in, so it shows ticked
export function addCharacterOverlay(text: string, name: string) {
  const { blocks } = parsePrompt(text);
  const own = blocks.find((block) => block.character && parseTags(block.positive).includes(name));
  const gender = (own && genderOf(parseTags(own.positive))) ?? baseGender(blocks);
  const overlay = addOverlay(name, name, gender);
  if (gender) overlayStore.filled.push(overlay.id);
  return withoutBaseTag(text, name);
}

// a named character with a /c block of its own is saved with the block's other tags too, and the block gets /o lines
// around it. one with a gender is saved without the /c and gender word, which go back in when it's used
export function addCharacterBlockOverlay(text: string, name: string) {
  const { blocks } = parsePrompt(text);
  const own = blocks.find((block) => block.character && parseTags(block.positive).includes(name));
  if (!own) return addCharacterOverlay(text, name);
  const gender = genderOf(parseTags(own.positive)) ?? baseGender(blocks);
  const blockText = characterBlockText(own);
  const overlay = addOverlay(name, toStored(gender ? characterTags(blockText) : blockText), gender);
  return own.startsAtLineStart ? withOverlayAround(text, own.startLine, own.endLine, overlay.name) : text;
}

export function removeOverlay(removed: Overlay) {
  // the overlays holding it keep its content under its name
  for (const overlay of overlayStore.overlays) {
    overlay.text = renameSpans(overlay.text, (name) => (name === `@${removed.id}` ? removed.name : undefined));
  }
  overlayStore.overlays = overlayStore.overlays.filter((each) => each !== removed);
  overlayStore.filled = overlayStore.filled.filter((id) => id !== removed.id);
  overlayStore.removedIds.push(removed.id);
}

// overlays from a backup or another device that aren't saved here. one with the same id or the same content is,
// even if it was edited since. skippedIds leaves out more, like the ones deleted here
export function overlayAdditions(incoming: readonly Overlay[], skippedIds: ReadonlySet<string> = new Set()) {
  return incoming.filter(
    (overlay) => !skippedIds.has(overlay.id) && !overlayStore.overlays.some((saved) => saved.id === overlay.id || saved.text === overlay.text),
  );
}

// another device's copies of overlays saved here, where it has changed them
export function changedOverlays(incoming: readonly Overlay[]) {
  return incoming.filter((overlay) => {
    const saved = overlayStore.overlays.find((each) => each.id === overlay.id);
    return saved && (saved.text !== overlay.text || saved.name !== overlay.name || (saved.gender ?? null) !== (overlay.gender ?? null));
  });
}

// replaces a saved overlay with another device's version of it. the overlays holding it get the change too. returns
// its name before and after, for the prompt's /o lines
export function takeOverlayVersion(version: Overlay) {
  const saved = overlayStore.overlays.find((overlay) => overlay.id === version.id);
  if (!saved) return null;
  if (saved.text !== version.text) setOverlayText(saved, version.text);
  saved.gender = version.gender ?? null;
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
