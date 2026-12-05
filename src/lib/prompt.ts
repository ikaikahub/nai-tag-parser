import { formatTags, joinTags, parseTags, tagKey } from '$lib/tags';
import { innermostSpan, overlaySpans, overlayTokens, unwrapOverlays, type OverlaySpan } from '$lib/overlayText';
import type { TagCategory } from '$lib/tagSuggestions';
import { BLOCK_END, CHARACTER_END, CHARACTER_START, DISABLED, EXTRAS, MARKER, MARKER_RUN, OVERLAY, UNDESIRED } from '$lib/promptMarkers';

// stands where a character goes, until an overlay with a gender fills it
export const PLACEHOLDER = '<char>';

// <lora:name:strength> picks an Anima LoRA by its file name, the strength can be left out. it isn't sent as a tag
const LORA_TAG = /(<lora:[^<>\n]*>)/i;
const LORA_PARTS = /^<lora:(.+?)(?::\s*(-?\d*\.?\d+)\s*)?>$/i;

// NovelAI emphasis: { ] multiply by 1.05, } [ divide, 1.5:: sets a weight and :: resets it
const EMPHASIS = /(-?\d*\.?\d+::|::|[{}[\]])/;
const BRACKET_STEP = 1.05;

export type Segment = {
  readonly text: string;
  readonly kind: 'marker' | 'emphasis' | 'text' | 'lora';
  readonly disabled: boolean;
  readonly weight: number;
  // inside weight syntax, even one that works out to 1 like 1::tag::
  readonly emphasised: boolean;
  // which character this is, counting character blocks only, so stray / or base blocks don't renumber them
  readonly characterNumber: number | null;
};

export type Block = {
  readonly character: boolean;
  // all of it, which is what's sent
  readonly positive: string;
  readonly undesired: string;
  // a character block's own tags, the ones before its /x, and its extras after it, which go with whoever is in it
  readonly ownPositive: string;
  readonly ownUndesired: string;
  readonly extrasPositive: string;
  readonly extrasUndesired: string;
  // the overlay's name when the block is under a /o line
  readonly overlay: string | null;
  // the lines it starts and ends on, and whether nothing from another block comes before it on its first line
  readonly startLine: number;
  readonly endLine: number;
  readonly startsAtLineStart: boolean;
};

export type BuiltPrompt = {
  readonly base: string;
  readonly undesired: string;
  readonly characters: readonly { prompt: string; undesired: string }[];
  readonly blocks: readonly string[];
};

type DraftSegment = { -readonly [K in keyof Segment]: Segment[K] };

// base blocks are runs of non-blank lines, which a lone / can also split. a character block runs from /char to /c,
// through blank lines
export function parsePrompt(text: string): { lines: Segment[][]; blocks: Block[]; spans: OverlaySpan[] } {
  const lines: Segment[][] = [];
  const blocks: Block[] = [];
  const emptyBlock = () => ({
    character: false,
    positive: '',
    undesired: '',
    ownPositive: '',
    ownUndesired: '',
    extrasPositive: '',
    extrasUndesired: '',
    overlay: null as string | null,
    startLine: -1,
    endLine: -1,
    startsAtLineStart: false,
  });
  let block = emptyBlock();
  let inUndesired = false;
  let inExtras = false;
  let disabled = false;
  let numericWeight = 1;
  let numericSet = false;
  let openBrackets = 0;
  let bracketWeight = 1;
  let characterCount = 0;

  const finishBlock = () => {
    if (block.positive.trim() || block.undesired.trim()) blocks.push(block);
    block = emptyBlock();
    inUndesired = inExtras = disabled = false;
    numericWeight = bracketWeight = 1;
    numericSet = false;
    openBrackets = 0;
  };

  // a LoRA tag isn't sent, so the comma that follows it isn't either
  let afterLora = false;
  const addContent = (content: string) => {
    if (disabled) return;
    if (afterLora && content.trim()) {
      content = content.replace(/^\s*,/, '');
      afterLora = false;
    }
    if (inUndesired) block.undesired += content;
    else block.positive += content;
    if (inExtras && inUndesired) block.extrasUndesired += content;
    else if (inExtras) block.extrasPositive += content;
    else if (inUndesired) block.ownUndesired += content;
    else block.ownPositive += content;
  };

  const spans = overlaySpans(text);
  let lineOffset = 0;
  for (const [lineIndex, line] of text.split('\n').entries()) {
    const offset = lineOffset;
    lineOffset += line.length + 1;
    const segments: DraftSegment[] = [];
    lines.push(segments);
    // a blank line ends a base block, and in a character block only ends disabled text
    if (!line.trim()) {
      if (block.character) disabled = false;
      else finishBlock();
      continue;
    }
    const emit = (segmentText: string, kind: Segment['kind']) => {
      if (block.startLine === -1 && segmentText.trim()) {
        block.startLine = lineIndex;
        block.startsAtLineStart = !segments.some((segment) => segment.text.trim() && !segment.text.startsWith(OVERLAY));
        block.overlay = innermostSpan(spans, offset + line.length - line.trimStart().length)?.name ?? null;
      }
      if (segmentText.trim()) block.endLine = lineIndex;
      const weight = kind === 'text' ? numericWeight * bracketWeight : 1;
      const emphasised = kind === 'text' && (numericSet || openBrackets > 0);
      const characterNumber = block.character ? characterCount - 1 : null;
      const last = segments.at(-1);
      if (
        last &&
        last.kind === kind &&
        kind !== 'lora' &&
        last.disabled === disabled &&
        last.weight === weight &&
        last.emphasised === emphasised &&
        last.characterNumber === characterNumber
      ) {
        last.text += segmentText;
      } else {
        segments.push({ text: segmentText, kind, disabled, weight, emphasised, characterNumber });
      }
    };

    const emitContent = (content: string) => {
      addContent(content);
      for (const part of content.split(EMPHASIS)) {
        if (!part) continue;
        if (!EMPHASIS.test(part)) {
          emit(part, 'text');
          continue;
        }
        if (part === '{' || part === ']') bracketWeight *= BRACKET_STEP;
        else if (part === '}' || part === '[') bracketWeight /= BRACKET_STEP;
        if (part === '{' || part === '[') openBrackets++;
        else if (part === '}' || part === ']') openBrackets = Math.max(openBrackets - 1, 0);
        else {
          numericWeight = part === '::' ? 1 : Number(part.slice(0, -2));
          numericSet = part !== '::';
          openBrackets = 0;
          bracketWeight = 1;
        }
        emit(part, 'emphasis');
      }
    };

    // a LoRA tag is one piece even with spaces in its name, and stays out of the blocks
    const readText = (part: string) => {
      for (const piece of part.split(LORA_TAG)) {
        if (LORA_TAG.test(piece)) {
          emit(piece, 'lora');
          afterLora = !disabled;
        } else readWords(piece);
      }
    };

    const readWords = (part: string) => {
    for (const token of part.split(/(\s+)/)) {
      if (!token) continue;
      if (!token.trim()) {
        emit(token, 'text');
        addContent(token);
      } else if (token === BLOCK_END) {
        emit(token, 'marker');
        // in a character block it only ends disabled text
        if (block.character) disabled = false;
        else finishBlock();
      } else {
        // markers can be written together like /char// as long as the word is only markers,
        // or ends in // with text after it like //tag, so words like /cat stay text
        const run = token.match(MARKER_RUN)?.[0] ?? '';
        if (!run || (run !== token && !run.endsWith(DISABLED))) {
          emitContent(token);
          continue;
        }
        for (const marker of run.match(MARKER)!) {
          if (marker === CHARACTER_START) {
            // a base block before it ends, a /char inside a character block does nothing
            if (!block.character) {
              if (!disabled && (block.positive.trim() || block.undesired.trim())) finishBlock();
              block.character = true;
              characterCount++;
            }
            emit(marker, 'marker');
          } else if (marker === CHARACTER_END) {
            emit(marker, 'marker');
            if (block.character) finishBlock();
          } else {
            if (marker === UNDESIRED) inUndesired = true;
            else if (marker === EXTRAS && block.character) {
              inExtras = true;
              inUndesired = false;
              // keeps the tags on either side of it from running together, like a line end does
              block.positive += '\n';
              block.undesired += '\n';
            } else if (marker === DISABLED) disabled = true;
            emit(marker, 'marker');
          }
        }
        if (run !== token) emitContent(token.slice(run.length));
      }
    }
    };

    // the /o markers aren't sent. the base prompt runs on through them, a character block too
    const tokens = overlayTokens(line);
    let read = 0;
    for (const token of tokens) {
      readText(line.slice(read, token.start));
      segments.push({ text: line.slice(token.start, token.end), kind: 'marker', disabled: false, weight: 1, emphasised: false, characterNumber: null });
      read = token.end;
    }
    readText(line.slice(read));
    // one that ends the line takes the comma before it instead
    if (afterLora) {
      if (inUndesired) block.undesired = block.undesired.replace(/,\s*$/, '');
      else block.positive = block.positive.replace(/,\s*$/, '');
      afterLora = false;
    }
    // a line of only markers leaves no empty line behind
    if (!tokens.length || segments.some((segment) => segment.kind !== 'marker' && segment.text.trim())) addContent('\n');
  }
  finishBlock();
  return { lines, blocks, spans };
}

// a LoRA by its file name without the folder and extension, which is how <lora:> tags name it
export type PromptLora = { name: string; strength: number };

const loraTag = (lora: PromptLora) => `<lora:${lora.name}:${lora.strength}>`;

export function parseLoraTag(tag: string): PromptLora | null {
  const match = tag.match(LORA_PARTS);
  const name = match?.[1].trim();
  return name ? { name, strength: match![2] ? Number(match![2]) : 1 } : null;
}

// the LoRA tags that aren't disabled, where they are in the text. a name written twice counts once
function loraTagsIn(text: string) {
  const found: (PromptLora & { start: number; end: number })[] = [];
  const textLines = text.split('\n');
  let lineStart = 0;
  // a line of only spaces has no segments, so each line starts where the text says
  for (const [lineIndex, segments] of parsePrompt(text).lines.entries()) {
    let offset = lineStart;
    for (const segment of segments) {
      const lora = segment.kind === 'lora' && !segment.disabled ? parseLoraTag(segment.text) : null;
      if (lora) found.push({ ...lora, start: offset, end: offset + segment.text.length });
      offset += segment.text.length;
    }
    lineStart += textLines[lineIndex].length + 1;
  }
  return found;
}

export function promptLoras(text: string): PromptLora[] {
  const byName = new Map<string, PromptLora>();
  for (const { name, strength } of loraTagsIn(text)) {
    if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), { name, strength });
  }
  return [...byName.values()];
}

// the text with these LoRAs' tags. ones already written keep their place and get the new strength, the others are
// taken out, and new ones go at the very end
export function withPromptLoras(text: string, loras: readonly PromptLora[]) {
  const wanted = new Map(loras.map((lora) => [lora.name.toLowerCase(), lora]));
  const written = new Set<string>();
  const tags = loraTagsIn(text);
  let result = text;
  for (const tag of tags.toReversed()) {
    const key = tag.name.toLowerCase();
    const lora = wanted.get(key);
    // the first time a name is written is the one that stays
    const keeps = lora && !tags.some((other) => other.start < tag.start && other.name.toLowerCase() === key);
    if (keeps) {
      written.add(key);
      result = result.slice(0, tag.start) + loraTag(lora) + result.slice(tag.end);
      continue;
    }
    // the comma after it goes too, or the one before it when it ends the line
    const rest = result.slice(tag.end);
    const after = rest.match(/^[ \t]*,[ \t]*/)?.[0].length ?? 0;
    const endsLine = !after && /^[ \t]*(\n|$)/.test(rest);
    const before = endsLine ? (result.slice(0, tag.start).match(/,?[ \t]*$/)?.[0].length ?? 0) : 0;
    result = result.slice(0, tag.start - before) + result.slice(tag.end + after);
  }
  const added = loras.filter((lora) => !written.has(lora.name.toLowerCase())).map(loraTag);
  if (!added.length) return result;
  const trimmed = result.trimEnd();
  const separator = !trimmed ? '' : trimmed.endsWith(',') ? ' ' : ', ';
  return trimmed + separator + added.join(', ');
}

function buildPromptFromBlocks(blocks: readonly Block[]): BuiltPrompt {
  const base = blocks.filter((block) => !block.character);
  // the typed line breaks are kept, with a blank line between blocks. each line is tidied on its own, keeping a comma
  // it ended with, and a tag written again anywhere is dropped
  const tags = (texts: string[]) => {
    const seen = new Set<string>();
    return texts
      .map((text) =>
        text
          .split('\n')
          .flatMap((line) => {
            const fresh = parseTags(line).filter((tag) => !seen.has(tag) && !!seen.add(tag));
            return fresh.length ? [formatTags(fresh) + (line.trim().endsWith(',') ? ',' : '')] : [];
          })
          .join('\n'),
      )
      .filter(Boolean)
      .join('\n\n');
  };
  return {
    base: tags(base.map((block) => block.positive)),
    undesired: tags(base.map((block) => block.undesired)),
    characters: blocks
      .filter((block) => block.character)
      .map((block) => ({ prompt: tags([block.positive]), undesired: tags([block.undesired]) }))
      .filter((character) => character.prompt || character.undesired),
    blocks: blocks.map((block) => block.positive.trim()).filter(Boolean),
  };
}

export function buildPrompt(text: string): BuiltPrompt {
  return buildPromptFromBlocks(parsePrompt(text).blocks);
}

const ANIMA_RATINGS: Record<string, string> = { general: 'safe', sensitive: 'sensitive', questionable: 'nsfw', explicit: 'explicit' };

// ComfyUI reads (text:1.2) as a weight, so literal brackets are escaped and NovelAI's {text}, [text] and 1.2::text:: are rewritten.
// Anima also writes artists as @name and ratings as safe, sensitive, nsfw or explicit
function toAnimaText(text: string) {
  const renamed = text
    .replace(/[()]/g, '\\$&')
    .replace(/(?<!\w)artist:\s*/g, '@')
    .replace(/(?<!\w)rating:(general|sensitive|questionable|explicit)\b/g, (_, rating: string) => ANIMA_RATINGS[rating]);
  let numericWeight = 1;
  let bracketWeight = 1;
  let output = '';
  for (const part of renamed.split(EMPHASIS)) {
    if (!part) continue;
    if (EMPHASIS.test(part)) {
      if (part === '{' || part === ']') bracketWeight *= BRACKET_STEP;
      else if (part === '}' || part === '[') bracketWeight /= BRACKET_STEP;
      else {
        numericWeight = part === '::' ? 1 : Number(part.slice(0, -2));
        bracketWeight = 1;
      }
      continue;
    }
    const weight = Math.round(numericWeight * bracketWeight * 100) / 100;
    // each tag gets its own weight so the commas between them stay outside the brackets
    output +=
      weight === 1 ? part : part.replace(/[^,\n]+/g, (piece) => (piece.trim() ? piece.replace(piece.trim(), `(${piece.trim()}:${weight})`) : piece));
  }
  return output;
}

// the order Anima reads a tag list in, each group keeping the order the tags were written in. the prompt
// generator's candidates are shown in it too
const ANIMA_GROUPS = ['quality', 'count', 'character', 'series', 'artist', 'general'] as const;
export type AnimaGroup = (typeof ANIMA_GROUPS)[number];

export const orderByGroup = <T>(items: readonly T[], groupOf: (item: T) => AnimaGroup) =>
  ANIMA_GROUPS.flatMap((group) => items.filter((item) => groupOf(item) === group));

const QUALITY_WORDS = new Set([
  'masterpiece',
  'best quality',
  'amazing quality',
  'great quality',
  'high quality',
  'good quality',
  'normal quality',
  'low quality',
  'bad quality',
  'worst quality',
  'very aesthetic',
  'aesthetic',
  'displeasing',
  'very displeasing',
  // the time period tags
  'newest',
  'recent',
  'mid',
  'early',
  'old',
  // Anima's safety tags
  'safe',
  'sensitive',
  'nsfw',
  'explicit',
]);
const isQualityWord = (key: string) => QUALITY_WORDS.has(key) || /^score \d+(\s*up)?$/.test(key) || /^year \d{4}$/.test(key);
const COUNT_TAG = /^(\d+\+?|multiple) ?(girl|boy|other)s?$/;

// a weighted piece is (tag:1.2) and literal brackets are escaped, the tag inside is what decides its group
const pieceTag = (piece: string) => piece.replace(/^\((.*):-?[\d.]+\)$/, '$1').replace(/\\(.)/g, '$1');

// a plain tag's group, from how it's written and its Danbooru category when one is known
export function tagGroup(tag: string, category: TagCategory | undefined, isCharacter = false): AnimaGroup {
  if (tag.startsWith('@')) return 'artist';
  const key = tagKey(tag);
  if (isQualityWord(key) || category === 'meta' || category === 'rating') return 'quality';
  if (COUNT_TAG.test(key)) return 'count';
  if (isCharacter || category === 'character') return 'character';
  if (/\(series\)$/.test(key) || category === 'copyright') return 'series';
  if (category === 'artist') return 'artist';
  return 'general';
}

function animaGroup(piece: string, characterKeys: ReadonlySet<string>, categories: ReadonlyMap<string, TagCategory>) {
  const tag = pieceTag(piece);
  const key = tagKey(tag);
  return tagGroup(tag, categories.get(key), characterKeys.has(key));
}

// the tags whose group only Danbooru can tell, so they can be looked up before the prompt is built
export function animaLookupTags(text: string) {
  const built = buildPrompt(text);
  return parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)))
    .map(plainTag)
    .filter((tag) => {
      const key = tagKey(tag);
      return tag && !tag.startsWith('@') && !/^artist:/.test(key) && !isQualityWord(key) && !COUNT_TAG.test(key) && !/\(series\)$/.test(key);
    });
}

// a tag without NovelAI's weight syntax around it
const plainTag = (tag: string) => tag.replace(/[{}[\]]|-?[\d.]+::|::/g, '').trim();

// words that only say a character's gender, which the count tags already do
const GENDER_WORDS = new Set(['girl', 'boy', 'other', 'woman', 'man', 'female', 'male', '1girl', '1boy', '1other']);

// a character block's name is the tag Danbooru has as a character. a name it knows as something else, like sunna which is
// an artist there, or one matching the block's overlay still counts. without any of those it's an original character
function characterName(tags: readonly string[], overlay: string | null, categories: ReadonlyMap<string, TagCategory>) {
  const categoryOf = (tag: string) => categories.get(tagKey(plainTag(tag)));
  return (
    tags.find((tag) => categoryOf(tag) === 'character') ??
    tags.find((tag) => overlay !== null && tagKey(plainTag(tag)) === tagKey(overlay)) ??
    tags.find((tag) => categoryOf(tag) === 'artist' && !/^(@|artist:)/.test(plainTag(tag))) ??
    null
  );
}

// Anima has no character prompts, so the prompt starts with one list ordered quality, count, character, series,
// artist, general, with each character block's name in the character spot. the line breaks typed are kept, general tags
// stay on their own lines. under it each character with more than a name gets "name: tags", an original one is
// "character 1: tags", and their undesired tags join the overall undesired content
export function buildAnimaPrompt(text: string, quality: string, ucPresetTags: string, categories: ReadonlyMap<string, TagCategory> = new Map()) {
  const { blocks } = parsePrompt(text);
  const built = buildPromptFromBlocks(blocks);
  const characters = blocks
    .filter((block) => block.character)
    .map((block) => {
      const tags = parseTags(block.positive).filter((tag) => !GENDER_WORDS.has(tagKey(plainTag(tag))));
      const name = characterName(tags, block.overlay, categories);
      return { name, traits: tags.filter((tag) => tag !== name) };
    });
  const names = characters.flatMap((character) => character.name ?? []);
  const characterKeys = new Set(names.map((name) => tagKey(pieceTag(toAnimaText(name)))));

  // the base prompt's lines, with a blank one between blocks. weights are worked out over the whole text first, so
  // each tag then moves as one piece with its own weight
  const baseText = blocks
    .filter((block) => !block.character)
    .map((block) => block.positive.trim())
    .filter(Boolean)
    .join('\n\n');
  const piecesOf = (line: string) =>
    line
      .split(',')
      .map((piece) => piece.trim())
      .filter(Boolean);
  const seen = new Set<string>();
  const isNew = (piece: string) => {
    const key = tagKey(pieceTag(piece));
    return !seen.has(key) && !!seen.add(key);
  };
  const groupOf = (piece: string) => animaGroup(piece, characterKeys, categories);
  const qualityPieces = piecesOf(toAnimaText(quality)).filter(isNew);
  const lines = toAnimaText(baseText)
    .split('\n')
    .map((line) => piecesOf(line).filter(isNew));
  const namePieces = names.flatMap((name) => piecesOf(toAnimaText(name))).filter(isNew);

  const [firstLine = [], ...laterLines] = lines;
  const header = orderByGroup(
    [...qualityPieces, ...firstLine, ...laterLines.flat().filter((piece) => groupOf(piece) !== 'general'), ...namePieces],
    groupOf,
  );
  const typedLines = baseText.split('\n');
  const comma = (index: number) => (typedLines[index].trim().endsWith(',') ? ',' : '');
  const body = laterLines.map((line, index) => {
    const general = line.filter((piece) => groupOf(piece) === 'general').join(', ');
    // a line emptied by moving its tags up goes, a blank one that was typed stays
    return { text: general && general + comma(index + 1), blank: !typedLines[index + 1].trim() };
  });
  const headerLine = header.join(', ') + (laterLines.length && header.length ? comma(0) : '');
  const baseLines = [headerLine, ...body.filter((line) => line.text || line.blank).map((line) => line.text)]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const characterLines = characters.flatMap((character, index) =>
    character.traits.length ? [toAnimaText(`${character.name ?? `character ${index + 1}`}: ${character.traits.join(', ')}`)] : [],
  );
  // original characters are set apart with a blank line each
  const separator = characters.some((character) => character.name === null) ? '\n\n' : '\n';
  const positive = [baseLines, characterLines.join(separator)].filter(Boolean).join('\n\n');
  const negative = toAnimaText(joinTags(ucPresetTags, built.undesired, ...built.characters.map((character) => character.undesired)));
  return { positive, negative };
}

export type Gender = 'female' | 'male' | 'other';

// the word a character block starts with
export const GENDER_WORD = { female: 'girl', male: 'boy', other: 'other' } as const satisfies Record<Gender, string>;

const GENDER_TAGS: Readonly<Record<Gender, ReadonlySet<string>>> = {
  female: new Set(['girl', '1girl', 'woman', 'female']),
  male: new Set(['boy', '1boy', 'man', 'male']),
  other: new Set(['other', '1other']),
};

export const isGenderWord = (tag: string) => GENDER_WORDS.has(tagKey(plainTag(tag)));

// only when the tags say one gender and no other
export function genderOf(tags: readonly string[]): Gender | null {
  const keys = tags.map(tagKey);
  const found = (Object.keys(GENDER_TAGS) as Gender[]).filter((gender) => keys.some((key) => GENDER_TAGS[gender].has(key)));
  return found.length === 1 ? found[0] : null;
}

// the gender every character shares when the base prompt's count tags only name one, like 2girls
export function baseGender(blocks: readonly Block[]): Gender | null {
  const words = blocks
    .filter((block) => !block.character)
    .flatMap((block) => parseTags(block.positive))
    .flatMap((tag) => tagKey(tag).match(COUNT_TAG)?.[2] ?? []);
  if (words.length && words.every((word) => word === 'girl')) return 'female';
  if (words.length && words.every((word) => word === 'boy')) return 'male';
  if (words.length && words.every((word) => word === 'other')) return 'other';
  return null;
}

// a block part written out on one line, with its undesired tags after a /u
function partText(positive: string, undesired: string) {
  const wanted = formatTags(parseTags(positive));
  const unwanted = formatTags(parseTags(undesired));
  return [wanted, unwanted && `${UNDESIRED} ${unwanted}`].filter(Boolean).join(' ');
}

// a block's tags without its extras, which aren't the character's. a base block has no extras
const ownPositive = (block: Block) => (block.character ? block.ownPositive : block.positive);
const ownUndesired = (block: Block) => (block.character ? block.ownUndesired : block.undesired);

// a character block's own part written back out on one line, the way an overlay saves it
export const characterBlockText = (block: Block) =>
  [CHARACTER_START, partText(block.ownPositive, block.ownUndesired), CHARACTER_END].filter(Boolean).join(' ');

// a character's tags the way a new overlay saves them, without the /char, /c and gender word that go in when it's
// used, and without any extras
export function characterTags(text: string) {
  const blocks = parsePrompt(text).blocks;
  const positive = blocks.flatMap((block) => parseTags(ownPositive(block))).filter((tag) => !isGenderWord(tag));
  return partText(formatTags(positive), blocks.map(ownUndesired).join(','));
}

// every character block's extras in the text, which an overlay's copy can have without it counting as a change
export const extrasText = (text: string) =>
  parsePrompt(text)
    .blocks.flatMap((block) => [block.extrasPositive, block.extrasUndesired])
    .join(',');

// what a character overlay saved without its /char puts in the prompt
export const withCharacterMarker = (tags: string, gender: Gender) => `${CHARACTER_START} ${GENDER_WORD[gender]}, ${tags} ${CHARACTER_END}`;

// a line the base prompt's first paragraph doesn't run on into
const STARTS_BLOCK = new RegExp(`^\\s*(?:${[OVERLAY, CHARACTER_START, UNDESIRED, BLOCK_END].join('|')})`);

const countTag = (count: number, word: string) => (count >= 6 ? `6+${word}s` : count === 1 ? `1${word}` : `${count}${word}s`);

// swaps the count tags in the prompt's first paragraph for these, like 1girl, 1boy. a prompt that starts with a
// character or an overlay gets a line of its own for them
export function withCountTags(
  text: string,
  girls: number,
  boys: number,
  others: number,
  inLeadingOverlay: (name: string) => boolean = () => false,
) {
  const count = [girls && countTag(girls, 'girl'), boys && countTag(boys, 'boy'), others && countTag(others, 'other')]
    .filter(Boolean)
    .join(', ');
  const lines = text.split('\n');
  const startsBlock = (line: string) => STARTS_BLOCK.test(line);
  let first = 0;
  while (first < lines.length - 1) {
    const tokens = overlayTokens(lines[first]);
    const isHeader = tokens.length === 1 && tokens[0].name !== null && tokens[0].end === lines[first].trimEnd().length;
    if (!isHeader || !inLeadingOverlay(tokens[0].name!)) break;
    first++;
  }
  if (!lines[first]?.trim() || startsBlock(lines[first])) return [count, text.trim()].filter(Boolean).join('\n\n');
  const cleared: number[] = [];
  for (let index = first; index < lines.length && lines[index].trim() && !startsBlock(lines[index]); index++) {
    lines[index] = lines[index]
      .split(',')
      .filter((piece) => !COUNT_TAG.test(tagKey(piece)))
      .join(',')
      .replace(/^\s*,\s*/, '');
    if (!lines[index].trim() && index > first) cleared.push(index);
  }
  lines[first] = [count, lines[first].trim()].filter(Boolean).join(', ');
  if (!lines[first]) cleared.unshift(first);
  for (let index = cleared.length - 1; index >= 0; index--) lines.splice(cleared[index], 1);
  if (first === 0 && !lines[0]?.trim()) {
    while (lines.length && !lines[0].trim()) lines.shift();
  }
  return lines.join('\n');
}

// what fills a placeholder: the overlay's character tags and any undesired tags. the gender word is kept apart, it only
// goes in a character block, the base prompt gets a count tag instead
export function placeholderFiller(overlayText: string, gender: Gender) {
  const blocks = parsePrompt(overlayText).blocks;
  const tags = blocks.flatMap((block) => parseTags(ownPositive(block))).filter((tag) => !isGenderWord(tag));
  return {
    tags: formatTags(tags),
    word: GENDER_WORD[gender],
    undesired: formatTags(blocks.flatMap((block) => parseTags(ownUndesired(block)))),
  };
}

type Filler = ReturnType<typeof placeholderFiller>;

const inCharacterBlock = (text: string, line: number, blocks: readonly Block[] = parsePrompt(text).blocks) =>
  blocks.some((block) => block.character && block.startLine <= line && line <= block.endLine);

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// where the filled tags are, only as whole tags, so a name doesn't match inside a longer one like name (series). in a
// character block its undesired tags were filled in right after them
export function findFilled(text: string, filler: Filler, blocks?: readonly Block[]) {
  const lines = text.split('\n');
  const characterFills = [
    filler.undesired && `${filler.word}, ${filler.tags} ${UNDESIRED} ${filler.undesired}`,
    `${filler.word}, ${filler.tags}`,
  ].filter(Boolean);
  for (const filled of [...characterFills, filler.tags]) {
    const before = `(?:^|,|${CHARACTER_START})`;
    const after = `(?:,|$|${[UNDESIRED, EXTRAS, CHARACTER_END, OVERLAY].join('|')})`;
    const wholeTags = new RegExp(`(?<=${before}\\s*)${escapeRegex(filled)}(?=\\s*${after})`);
    const line = lines.findIndex((each) => wholeTags.test(each));
    if (line !== -1) return { line, wholeTags, character: inCharacterBlock(text, line, blocks) };
  }
  return null;
}

// a character block gets the undesired tags right after the character's, before any extras. in the base prompt they
// go on a line of their own at the end of its block
export function fillPlaceholder(text: string, filler: Filler) {
  const lines = text.split('\n');
  const index = lines.findIndex((line) => line.includes(PLACEHOLDER));
  if (index === -1) return text;
  const blocks = parsePrompt(text).blocks;
  if (inCharacterBlock(text, index, blocks)) {
    const undesired = filler.undesired ? ` ${UNDESIRED} ${filler.undesired}` : '';
    lines[index] = lines[index].replace(PLACEHOLDER, () => `${filler.word}, ${filler.tags}${undesired}`);
    return lines.join('\n');
  }
  lines[index] = lines[index].replace(PLACEHOLDER, () => filler.tags);
  if (filler.undesired) {
    const end = blocks.find((block) => block.startLine <= index && index <= block.endLine)?.endLine ?? index;
    // it goes before a /o closing the block, to stay inside it
    const [, content, closes] = lines[end].match(new RegExp(`^(.*?)((?:\\s*${OVERLAY})*)\\s*$`))!;
    lines.splice(end, 1, content, `${UNDESIRED} ${filler.undesired}${closes}`);
  }
  return lines.join('\n');
}

// puts the placeholder back where the filled tags still are as they were filled in
export function emptyPlaceholder(text: string, filler: Filler) {
  const found = findFilled(text, filler);
  if (!found) return text;
  const lines = text.split('\n');
  lines[found.line] = lines[found.line].replace(found.wholeTags, () => PLACEHOLDER);
  if (found.character) return lines.join('\n');
  const unwanted = `${UNDESIRED} ${filler.undesired}`;
  const undesired = lines.findIndex((line, index) => index > found.line && line.startsWith(unwanted));
  if (filler.undesired && undesired !== -1) {
    const closes = lines[undesired].slice(unwanted.length);
    lines[undesired - 1] += closes;
    lines.splice(undesired, 1);
  }
  return lines.join('\n');
}

// takes a character's name off the lines outside character blocks, for one that has its own block. generation puts the
// names at the front itself
export function withoutBaseTag(text: string, tag: string) {
  const { blocks } = parsePrompt(text);
  if (!blocks.some((block) => block.character && parseTags(block.positive).some((each) => tagKey(plainTag(each)) === tagKey(tag)))) return text;
  return text
    .split('\n')
    .map((line, index) => {
      if (inCharacterBlock(text, index, blocks)) return line;
      const pieces = line.split(',');
      const kept = pieces.filter((piece) => tagKey(plainTag(piece)) !== tagKey(tag));
      return kept.length === pieces.length ? line : kept.join(',').trim();
    })
    .join('\n');
}

// takes filled tags out altogether
export function withoutFilled(text: string, filler: Filler) {
  const found = findFilled(text, filler);
  if (!found) return text;
  const lines = text.split('\n');
  lines[found.line] = lines[found.line]
    .replace(found.wholeTags, '')
    .replace(/,(\s*,)+/g, ',')
    .replace(/^\s*,\s*|\s*,\s*$/g, '');
  return lines.join('\n');
}

const CHARACTER_START_TOKEN = new RegExp(`(?<=^|[\\s,])${CHARACTER_START}(?=[\\s,/]|$)`);
const CHARACTER_END_TOKEN = new RegExp(`(?<=^|[\\s,])${CHARACTER_END}(?=[\\s,]|$)`, 'g');

// the prompt as a template: each named character becomes <char>. a character block with one keeps only its extras,
// so its own tags and gender word go, and the count tags go, filling a placeholder brings them back
export function placeholderPrompt(text: string, isCharacter: (tag: string) => boolean) {
  const namesCharacter = (tags: string) => parseTags(tags).some((tag) => isCharacter(plainTag(tag)));
  const hasCharacter = (body: string) => parsePrompt(body).blocks.some((block) => namesCharacter(ownPositive(block)));
  const lines = unwrapOverlays(text, (span) => hasCharacter(text.slice(span.nameEnd, span.bodyEnd))).split('\n');

  // each character block with a named character, from the last, written again on one line around a <char>
  const named = parsePrompt(lines.join('\n')).blocks.filter((block) => block.character && namesCharacter(block.ownPositive));
  for (const block of named.toReversed()) {
    const first = lines[block.startLine];
    const last = lines[block.endLine];
    const before = first.slice(0, Math.max(first.search(CHARACTER_START_TOKEN), 0));
    const closer = [...last.matchAll(CHARACTER_END_TOKEN)].at(-1);
    const after = closer ? last.slice(closer.index + CHARACTER_END.length) : '';
    const extras = partText(block.extrasPositive, block.extrasUndesired);
    const rebuilt = [CHARACTER_START, PLACEHOLDER, extras && `${EXTRAS} ${extras}`, CHARACTER_END].filter(Boolean).join(' ');
    lines.splice(block.startLine, block.endLine - block.startLine + 1, `${before}${rebuilt}${after}`);
  }

  // the base prompt's characters become <char> too, and its count tags go
  const rebuiltText = lines.join('\n');
  const blocks = parsePrompt(rebuiltText).blocks;
  return lines
    .map((whole, lineIndex) => {
      if (inCharacterBlock(rebuiltText, lineIndex, blocks)) return whole;
      // the /o markers at the end of a line are kept as they are
      const [, line, tail] = whole.match(new RegExp(`^(.*?)((?:\\s*(?<=^|[\\s,])${OVERLAY}(?:\\s+[^/]+)?)*)\\s*$`))!;
      if (!line.trim()) return whole;
      const [, wanted, undesired] = line.match(new RegExp(`^(.*?)(\\s*${UNDESIRED}.*)?$`))!;
      const pieces = wanted.split(',').map((piece) => piece.trim()).filter(Boolean);
      const kept = pieces.flatMap((piece) => {
        const tag = plainTag(piece);
        if (COUNT_TAG.test(tagKey(tag))) return [];
        return [isCharacter(tag) ? PLACEHOLDER : piece];
      });
      if (!kept.length && !undesired) return tail.trim() || null;
      const comma = kept.length && wanted.trim().endsWith(',') ? ',' : '';
      return `${kept.join(', ')}${comma}${undesired ?? ''}${tail}`.trimEnd();
    })
    .filter((line) => line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
