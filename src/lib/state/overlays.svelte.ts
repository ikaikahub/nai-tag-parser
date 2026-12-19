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
  headerName,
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
import { CHARACTER, CHARACTER_OVERLAY, CONTINUES_CHARACTER, CONTINUES_CHARACTER_OVERLAY, EXTRAS, TEMPLATE } from '$lib/promptMarkers';
import { matchLora } from '$lib/comfy';
import type { TagCategory } from '$lib/tagSuggestions';
import { joinTags, parseTags, tagKey } from '$lib/tags';
import { prompt, type LoraChoice } from './generate.svelte';
import { persisted } from './persisted.svelte';

// a character's tags are written on the /c line under its /co, a template is the prompt's base with a /x where each
// character goes, and tags are added on at the end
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

// a /co line's /c line with the tags typed for it, if it has one, and where its /x and /u lines end
function characterLines(lines: readonly string[], header: number) {
  const typedLine = CHARACTER_LINE.test(lines[header + 1] ?? '') ? header + 1 : null;
  let end = (typedLine ?? header) + 1;
  while (end < lines.length && CONTINUES_CHARACTER.test(lines[end])) end++;
  return { typedLine, typed: typedLine === null ? '' : lines[typedLine].replace(CHARACTER_LINE, '').trim(), partsEnd: (typedLine ?? header) + 1, end };
}

// prompts from before a character's tags were written out have only the extra ones typed on its /c line. a /c line
// with none of the saved tags gets them put in front
export function withSavedCharacterTags(text: string) {
  const lines = text.split('\n');
  for (const header of characterHeaders(text).toReversed()) {
    const overlay = characterNamed(header.name);
    if (!overlay) continue;
    const saved = fromStored(overlay.text);
    const { typedLine, typed } = characterLines(lines, header.line);
    if (tagKeys(typed).some((key) => tagKeys(saved).includes(key))) continue;
    const merged = characterTags(`${CHARACTER} ${saved}\n${CHARACTER} ${typed}`);
    if (typedLine === null) lines.splice(header.line + 1, 0, `${CHARACTER} ${merged}`);
    else lines[typedLine] = `${lines[typedLine].match(/^\s*/)![0]}${CHARACTER} ${merged}`;
  }
  return lines.join('\n');
}

// the count tags the prompt's characters add up to, shown in front of it and sent with it. none when one is written
// in the prompt. an empty /x sends nothing, so it isn't a character
export function characterCount(text: string, blocks: readonly Block[] = parsePrompt(text).blocks) {
  if (hasCountTag(blocks)) return '';
  const characters = blocks.filter((block) => block.character && (block.characterOverlay !== null || block.positive.trim() || block.undesired.trim()));
  return countTags(
    characters.map((block) =>
      block.characterOverlay !== null ? (characterNamed(block.characterOverlay)?.gender ?? null) : genderOf(parseTags(block.positive)),
    ),
  );
}

// the prompt as it's sent: each /co line and the /c line after it become one /c line with the character's gender word
// in front of its tags, and the count tags go in front
export function expandOverlays(text: string) {
  const count = characterCount(text);
  const lines = text.split('\n');
  for (const header of characterHeaders(text).toReversed()) {
    const overlay = characterNamed(header.name);
    const { typedLine, typed } = characterLines(lines, header.line);
    const word = overlay?.gender ? GENDER_WORD[overlay.gender] : '';
    lines.splice(header.line, (typedLine ?? header.line) - header.line + 1, `${CHARACTER} ${joinTags(word, typed)}`.trimEnd());
  }
  const expanded = lines.join('\n');
  return count ? withCountTags(expanded, count) : expanded;
}

const hasTags = (line: string) => tagKeys(line).length > 0;

const inTemplate = (text: string, offset: number) =>
  overlaySpans(text).some((span) => span.marker === TEMPLATE && span.start <= offset && offset < span.end);

const savedCharacterText = (name: string) => fromStored(characterNamed(name)?.text ?? '');

// a character fills the first empty /c block in-place if one exists, else goes above the first free /x slot, else
// at the end with a /x of its own. its /c line has its saved tags unless it's moving with what was on it. the count
// tags written in the prompt go, the count is worked out from the characters
function withCharacter(text: string, name: string, tags = savedCharacterText(name)) {
  const counted = withCountTags(text, '');
  const own = [`${CHARACTER_OVERLAY} ${name}`, [CHARACTER, tags].filter(Boolean).join(' ')];
  const blocks = parsePrompt(counted).blocks;

  const emptySlot = blocks.find((block) => block.emptyCharacterSlot);
  if (emptySlot) {
    const lines = counted.split('\n');
    const line = lines[emptySlot.startLine];
    const match = line.match(new RegExp(`${CHARACTER}(?=[\\s,]|$)`));
    if (match && match.index !== undefined) {
      const beforeMarker = line.slice(0, match.index).trimEnd();
      const afterMarker = line.slice(match.index + match[0].length).trimStart();
      const replacement = [...(beforeMarker ? [beforeMarker] : []), ...own, ...(afterMarker ? [afterMarker] : [])];
      lines.splice(emptySlot.startLine, 1, ...replacement);
      return lines.join('\n');
    }
  }

  const slot = blocks.find((block) => block.freeSlot);
  if (!slot) return [withoutBlankEnd(counted), [...own, `${EXTRAS} `].join('\n')].filter((part) => part.trim()).join('\n\n');
  const lines = counted.split('\n');
  lines.splice(slot.startLine, 0, ...own);
  return lines.join('\n');
}

// a template keeps its /x for the next character. anywhere else a /x with nothing typed goes with the character
function withoutCharacter(text: string, name: string) {
  const header = characterHeaders(text).find((each) => each.name === name);
  if (!header) return text;
  const lines = text.split('\n');
  const { partsEnd, end } = characterLines(lines, header.line);
  const keepsExtras = inTemplate(text, header.start) || lines.slice(partsEnd, end).some(hasTags);
  lines.splice(header.line, (keepsExtras ? partsEnd : end) - header.line);
  return withoutBlankEnd(lines.join('\n').replace(/\n{3,}/g, '\n\n')).trimStart();
}

export function toggleCharacter(text: string, overlay: Overlay, on: boolean) {
  overlay.lastUsed = Date.now();
  return on ? withCharacter(text, overlay.name) : withoutCharacter(text, overlay.name);
}

export function toggleTags(text: string, overlay: Overlay, on: boolean) {
  overlay.lastUsed = Date.now();
  return on ? withOverlay(text, overlay.name, fromStored(overlay.text)) : withoutOverlay(text, overlay.name);
}

// the characters in a template, with the tags typed on their /c lines
function charactersIn(text: string, span: OverlaySpan) {
  const lines = text.split('\n');
  return characterHeaders(text)
    .filter((header) => span.start <= header.start && header.start < span.end)
    .map((header) => ({ name: header.name, typed: characterLines(lines, header.line).typed }));
}

// one template at a time, null takes it out. the characters stay: they move out of the old one, and the ones with
// nothing typed on their /x lines move into the new one's free /x lines
export function pickTemplate(text: string, template: Overlay | null) {
  let next = text;
  for (let span = overlaySpans(next).find((each) => each.marker === TEMPLATE); span; span = overlaySpans(next).find((each) => each.marker === TEMPLATE)) {
    const characters = charactersIn(next, span);
    next = withoutOverlay(next, span.name);
    for (const character of characters) next = withCharacter(next, character.name, character.typed);
  }
  if (!template) return next;
  template.lastUsed = Date.now();
  next = withOverlay(next, template.name, fromStored(template.text), TEMPLATE);
  const lines = next.split('\n');
  const movable = characterHeaders(next).filter((header) => {
    const { partsEnd, end } = characterLines(lines, header.line);
    return !inTemplate(next, header.start) && !lines.slice(partsEnd, end).some(hasTags);
  });
  for (const { name } of movable) {
    if (!parsePrompt(next).blocks.some((block) => block.freeSlot || block.emptyCharacterSlot)) break;
    const header = characterHeaders(next).find((each) => each.name === name)!;
    const { typed } = characterLines(next.split('\n'), header.line);
    next = withCharacter(withoutCharacter(next, name), name, typed);
  }
  return next;
}

export const isOverlayOn = (text: string, overlay: Overlay) => overlayNames(text).has(overlay.name);

// a template's copy as the template saves it: without the characters put in it and the count tags
export function asTemplate(body: string) {
  const lines = body.split('\n');
  for (const header of characterHeaders(body).toReversed()) {
    lines.splice(header.line, characterLines(lines, header.line).partsEnd - header.line);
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
export function prepareOverlayItems(text: string, spans: readonly OverlaySpan[]): PreparedOverlayItem[] {
  const overlayById = new Map(overlayStore.overlays.map((overlay) => [overlay.id, overlay]));
  const spanByName = new Map<string, OverlaySpan>();
  for (const span of spans) {
    if (!spanByName.has(span.name)) spanByName.set(span.name, span);
  }
  const lines = text.split('\n');
  const headerByName = new Map(characterHeaders(text).map((header) => [header.name, header]));

  return overlayStore.overlays.map((overlay) => {
    const displayText = renameSpans(overlay.text, (name) => (name.startsWith('@') ? overlayById.get(name.slice(1))?.name : undefined));
    const saved = tagKeys(displayText);
    const span = spanByName.get(overlay.name);
    const header = headerByName.get(overlay.name);

    let changes: PreparedOverlayItem['changes'] = null;
    if (overlay.kind === 'character' && header) {
      const current = tagKeys(characterLines(lines, header.line).typed).filter((key) => !isGenderWord(key));
      changes = { added: current.filter((key) => !saved.includes(key)).length, removed: saved.filter((key) => !current.includes(key)).length };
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
    return { overlay, displayText, tagCount: saved.length, on: !!span || !!header, changes };
  });
}

// saves what the overlay's copy in the prompt has gained and lost. a character's copy is its /c line
export function updateOverlay(text: string, overlay: Overlay) {
  if (overlay.kind === 'character') {
    const header = characterHeaders(text).find((each) => each.name === overlay.name);
    if (header) setOverlayText(overlay, toStored(characterTags(`${CHARACTER} ${characterLines(text.split('\n'), header.line).typed}`)));
    return text;
  }
  const span = overlaySpans(text).find((each) => each.name === overlay.name);
  if (span) {
    const body = spanBody(text, span);
    setOverlayText(overlay, toStored(overlay.kind === 'template' ? asTemplate(body) : body));
  }
  return text;
}

// a typed character block becomes the character overlay's /co lines, keeping its extras on a /x line and the markers
// closing overlays at its end
export function withBlockAsCharacter(text: string, block: Block, name: string) {
  if (!block.startsAtLineStart) return withCharacter(text, name);
  const lines = text.split('\n');
  const closing = overlayTokens(lines[block.endLine])
    .filter((token) => token.name === null)
    .map((token) => ` ${token.marker}`)
    .join('');
  const own = [CHARACTER, savedCharacterText(name)].filter(Boolean).join(' ');
  lines.splice(block.startLine, block.endLine - block.startLine + 1, `${CHARACTER_OVERLAY} ${name}`, own, `${extrasLine(block)}${closing}`);
  return lines.join('\n');
}

// a character named only in the base prompt is taken out of it, and goes in as the character overlay
export function withNameAsCharacter(text: string, tag: string, name: string) {
  const { blocks } = parsePrompt(text);
  const lines = text.split('\n').map((line, index) => {
    if (blocks.some((block) => block.character && block.startLine <= index && index <= block.endLine)) return line;
    const pieces = line.split(',');
    const kept = pieces.filter((piece) => tagKeys(piece)[0] !== tagKeys(tag)[0]);
    return kept.length === pieces.length ? line : kept.join(',').trim();
  });
  return withCharacter(lines.join('\n'), name);
}

// the whole prompt as a template, between /t lines
export function withPromptAsTemplate(text: string, name: string) {
  return withOverlay('', name, text, TEMPLATE);
}

// what a line break typed at the end of a /co, /t or /o line naming a saved overlay puts after it: a character's /c and
// /x lines, or a template's or overlay's content and its closing marker. null when there's nothing to put in, like a
// template that's already closed. the caret goes to the end of what's put in, before a closing marker
export function overlayLinesAt(text: string, caret: number): { readonly insert: string; readonly caret: number } | null {
  if (text[caret - 1] !== '\n') return null;
  const lineStart = text.lastIndexOf('\n', caret - 2) + 1;
  const line = text.slice(lineStart, caret - 1);
  const [current = '', following] = text.slice(caret).split('\n');
  if (current.trim()) return null;

  const characterName = headerName(line);
  if (characterName !== null) {
    if (!characterNamed(characterName) || CONTINUES_CHARACTER_OVERLAY.test(following ?? '')) return null;
    const own = [CHARACTER, savedCharacterText(characterName)].filter(Boolean).join(' ');
    const insert = `${own}\n${EXTRAS} `;
    return { insert, caret: caret + insert.length };
  }
  const [token, ...rest] = overlayTokens(line);
  if (!token?.name || rest.length) return null;
  const overlay = byName(token.name);
  const span = overlaySpans(text).find((each) => each.nameEnd === lineStart + token.end);
  if (!overlay || overlay.kind !== (token.marker === TEMPLATE ? 'template' : 'tags') || span?.closed) return null;
  const body = fromStored(overlay.text).trim();
  return { insert: `${body}\n${token.marker}`, caret: caret + body.length };
}

export function removeOverlay(removed: Overlay) {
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
// its name before and after, for the prompt's /o, /t and /co lines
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

// the prompt box's prompt from before a character's tags were written out
prompt.text = withSavedCharacterTags(prompt.text);

// a character's type is its gender
export type OverlayType = 'template' | Gender | 'tags';

export const isCharacterType = (type: OverlayType): type is Gender => type !== 'template' && type !== 'tags';

// what the prompt has that can be saved: its characters, the /o and /t lines with names that aren't saved, and the
// whole prompt. convert rewrites the prompt to use the overlay once it's saved under its final name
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
  const typed = blocks.filter((block) => block.character && block.characterOverlay === null && !block.freeSlot && !block.emptyCharacterSlot);
  const tagsOf = (block: Block) => parseTags(block.positive).map(bareTag);
  const genderFor = (tags: readonly string[]) => genderOf(tags) ?? baseGender(blocks) ?? 'female';
  const list: OverlaySuggestion[] = [];

  // a named character's own block, if it has one, is saved with it
  const names = [...new Set(blocks.filter((block) => block.characterOverlay === null).flatMap(tagsOf).filter(isCharacter))];
  for (const name of names.filter((each) => !savedCharacters.has(tagKey(each)))) {
    const own = typed.find((block) => tagsOf(block).some((tag) => tagKey(tag) === tagKey(name)));
    list.push({
      key: `name ${name}`,
      name,
      type: genderFor(own ? parseTags(own.positive) : []),
      tags: own ? characterTags(characterBlockText(own)) : name,
      convert: (text, saved) => (own ? withBlockAsCharacter(text, own, saved) : withNameAsCharacter(text, name, saved)),
    });
  }

  typed.forEach((block, index) => {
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

export function activeOverlaysIn(text: string): Overlay[] {
  const active = overlayNames(text);
  return overlayStore.overlays.filter((overlay) => active.has(overlay.name));
}

// saves a suggestion as it is, and the prompt uses the overlay in place of what it came from
export function saveSuggestion(text: string, suggestion: OverlaySuggestion) {
  const overlay = saveOverlay(suggestion.name, suggestion.tags, suggestion.type);
  return suggestion.convert(text, overlay.name);
}
