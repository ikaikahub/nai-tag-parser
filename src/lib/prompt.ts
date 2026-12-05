import { formatTags, joinTags, parseTags, tagKey } from '$lib/tags';
import { innermostSpan, overlaySpans, overlayTokens, unwrapOverlays, type OverlaySpan } from '$lib/overlayText';
import type { TagCategory } from '$lib/tagSuggestions';

// markers: // disables the rest of the block, /c starts a character block, /u starts its undesired part
const DISABLED = '//';
const CHARACTER = '/c';
const UNDESIRED = '/u';
// a lone / ends the block, so the rest of the line starts a new one
const BLOCK_END = '/';
const MARKER = /\/\/|\/c|\/u/g;
const MARKER_RUN = /^(?:\/\/|\/c|\/u)+/;
// stands where a character goes, until an overlay with a gender fills it
export const PLACEHOLDER = '<char>';

// NovelAI emphasis: { ] multiply by 1.05, } [ divide, 1.5:: sets a weight and :: resets it
const EMPHASIS = /(-?\d*\.?\d+::|::|[{}[\]])/;
const BRACKET_STEP = 1.05;

export type Segment = {
  readonly text: string;
  readonly kind: 'marker' | 'emphasis' | 'text';
  readonly disabled: boolean;
  readonly weight: number;
  // inside weight syntax, even one that works out to 1 like 1::tag::
  readonly emphasised: boolean;
  // which character this is, counting /c blocks only, so stray / or base blocks don't renumber them
  readonly characterNumber: number | null;
};

export type Block = {
  readonly character: boolean;
  readonly positive: string;
  readonly undesired: string;
  // the overlay's name when the block is under a /o line
  readonly overlay: string | null;
  // where the block starts, and whether nothing from another block comes before it on that line
  readonly startLine: number;
  readonly startsAtLineStart: boolean;
};

export type BuiltPrompt = {
  readonly base: string;
  readonly undesired: string;
  readonly characters: readonly { prompt: string; undesired: string }[];
  readonly blocks: readonly string[];
};

type DraftSegment = { -readonly [K in keyof Segment]: Segment[K] };

// blocks are runs of non-blank lines, which a lone / can also split
export function parsePrompt(text: string): { lines: Segment[][]; blocks: Block[]; spans: OverlaySpan[] } {
  const lines: Segment[][] = [];
  const blocks: Block[] = [];
  const emptyBlock = () => ({
    character: false,
    positive: '',
    undesired: '',
    overlay: null as string | null,
    startLine: -1,
    startsAtLineStart: false,
  });
  let block = emptyBlock();
  let inUndesired = false;
  let disabled = false;
  let numericWeight = 1;
  let numericSet = false;
  let openBrackets = 0;
  let bracketWeight = 1;
  let characterCount = 0;

  const finishBlock = () => {
    if (block.positive.trim() || block.undesired.trim()) blocks.push(block);
    block = emptyBlock();
    inUndesired = disabled = false;
    numericWeight = bracketWeight = 1;
    numericSet = false;
    openBrackets = 0;
  };

  const addContent = (content: string) => {
    if (disabled) return;
    if (inUndesired) block.undesired += content;
    else block.positive += content;
  };

  const spans = overlaySpans(text);
  let lineOffset = 0;
  for (const [lineIndex, line] of text.split('\n').entries()) {
    const offset = lineOffset;
    lineOffset += line.length + 1;
    const segments: DraftSegment[] = [];
    lines.push(segments);
    if (!line.trim()) {
      finishBlock();
      continue;
    }
    const emit = (segmentText: string, kind: Segment['kind']) => {
      if (block.startLine === -1 && segmentText.trim()) {
        block.startLine = lineIndex;
        block.startsAtLineStart = !segments.some((segment) => segment.text.trim() && !segment.text.startsWith('/o'));
        block.overlay = innermostSpan(spans, offset + line.length - line.trimStart().length)?.name ?? null;
      }
      const weight = kind === 'text' ? numericWeight * bracketWeight : 1;
      const emphasised = kind === 'text' && (numericSet || openBrackets > 0);
      const characterNumber = block.character ? characterCount - 1 : null;
      const last = segments.at(-1);
      if (
        last &&
        last.kind === kind &&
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

    const readText = (part: string) => {
    for (const token of part.split(/(\s+)/)) {
      if (!token) continue;
      if (!token.trim()) {
        emit(token, 'text');
        addContent(token);
      } else if (token === BLOCK_END) {
        emit(token, 'marker');
        finishBlock();
      } else {
        // markers can be written together like /c// as long as the word is only markers,
        // or ends in // with text after it like //tag, so words like /cat stay text
        const run = token.match(MARKER_RUN)?.[0] ?? '';
        if (!run || (run !== token && !run.endsWith(DISABLED))) {
          emitContent(token);
          continue;
        }
        for (const marker of run.match(MARKER)!) {
          // a /c after some content starts the next character, only disabled text runs on to a blank line or /
          const startsNextBlock = marker === CHARACTER && !disabled && (block.positive.trim() || block.undesired.trim());
          if (startsNextBlock) finishBlock();
          if (marker === CHARACTER && !block.character) {
            block.character = true;
            characterCount++;
          }
          else if (marker === UNDESIRED) inUndesired = true;
          else disabled = true;
          emit(marker, 'marker');
        }
        if (run !== token) emitContent(token.slice(run.length));
      }
    }
    };

    // the /o markers aren't sent. one ends a character's block, the base prompt runs on through them
    const tokens = overlayTokens(line);
    let read = 0;
    for (const token of tokens) {
      readText(line.slice(read, token.start));
      if (block.character) finishBlock();
      segments.push({ text: line.slice(token.start, token.end), kind: 'marker', disabled: false, weight: 1, emphasised: false, characterNumber: null });
      read = token.end;
    }
    readText(line.slice(read));
    // a line of only markers leaves no empty line behind
    if (!tokens.length || segments.some((segment) => segment.kind !== 'marker' && segment.text.trim())) addContent('\n');
  }
  finishBlock();
  return { lines, blocks, spans };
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

// a /c block's name is the tag Danbooru has as a character. a name it knows as something else, like sunna which is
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
// artist, general, with each /c character's name in the character spot. the line breaks typed are kept, general tags
// stay on their own lines. under it each /c character with more than a name gets "name: tags", an original one is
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

// the word a character's /c block starts with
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

// a /c block written back out on one line, the way an overlay saves it
export function characterBlockText(block: Block) {
  const positive = formatTags(parseTags(block.positive));
  const undesired = formatTags(parseTags(block.undesired));
  return [CHARACTER, positive, undesired && `${UNDESIRED} ${undesired}`].filter(Boolean).join(' ');
}

// a character's tags the way a new overlay saves them, without the /c and gender word that go in when it's used
export function characterTags(text: string) {
  const blocks = parsePrompt(text).blocks;
  const positive = formatTags(blocks.flatMap((block) => parseTags(block.positive)).filter((tag) => !isGenderWord(tag)));
  const undesired = formatTags(blocks.flatMap((block) => parseTags(block.undesired)));
  return [positive, undesired && `${UNDESIRED} ${undesired}`].filter(Boolean).join(' ');
}

// what a character overlay saved without its /c puts in the prompt
export const withCharacterMarker = (tags: string, gender: Gender) => `${CHARACTER} ${GENDER_WORD[gender]}, ${tags}`;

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
  const startsBlock = (line: string) => /^\s*\/[ocu/]/.test(line);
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
// goes in after a /c, the base prompt gets a count tag instead
export function placeholderFiller(overlayText: string, gender: Gender) {
  const blocks = parsePrompt(overlayText).blocks;
  const tags = blocks.flatMap((block) => parseTags(block.positive)).filter((tag) => !isGenderWord(tag));
  return {
    tags: formatTags(tags),
    word: GENDER_WORD[gender],
    undesired: formatTags(blocks.flatMap((block) => parseTags(block.undesired))),
  };
}

type Filler = ReturnType<typeof placeholderFiller>;

const inCharacterBlock = (text: string, line: number, blocks: readonly Block[] = parsePrompt(text).blocks) =>
  !!blocks.findLast((block) => block.startLine <= line)?.character;

// where the filled tags are, only as whole tags, so a name doesn't match inside a longer one like name (series)
export function findFilled(text: string, filler: Filler, blocks?: readonly Block[]) {
  const lines = text.split('\n');
  for (const filled of [`${filler.word}, ${filler.tags}`, filler.tags]) {
    const escaped = filled.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wholeTags = new RegExp(`(?<=(?:^|,|/c)\\s*)${escaped}(?=\\s*(?:,|$|/u|/o))`);
    const line = lines.findIndex((each) => wholeTags.test(each));
    if (line !== -1) return { line, wholeTags, character: inCharacterBlock(text, line, blocks) };
  }
  return null;
}

// the line after the block that holds the given line, where its undesired tags go
function blockEnd(lines: readonly string[], index: number) {
  let end = index + 1;
  while (end < lines.length && lines[end].trim() && !/^\s*\/(c|o|$)/.test(lines[end])) end++;
  return end;
}

export function fillPlaceholder(text: string, filler: Filler) {
  const lines = text.split('\n');
  const index = lines.findIndex((line) => line.includes(PLACEHOLDER));
  if (index === -1) return text;
  const filled = inCharacterBlock(text, index) ? `${filler.word}, ${filler.tags}` : filler.tags;
  lines[index] = lines[index].replace(PLACEHOLDER, () => filled);
  if (filler.undesired) {
    const end = blockEnd(lines, index);
    // it goes before a /o closing the block, to stay inside it
    const [, content, closes] = lines[end - 1].match(/^(.*?)((?:\s*\/o)*)\s*$/)!;
    lines.splice(end - 1, 1, content, `${UNDESIRED} ${filler.undesired}${closes}`);
  }
  return lines.join('\n');
}

// puts the placeholder back where the filled tags still are as they were filled in
export function emptyPlaceholder(text: string, filler: Filler) {
  const found = findFilled(text, filler);
  if (!found) return text;
  const lines = text.split('\n');
  lines[found.line] = lines[found.line].replace(found.wholeTags, () => PLACEHOLDER);
  const unwanted = `${UNDESIRED} ${filler.undesired}`;
  const undesired = lines.findIndex((line, index) => index > found.line && line.startsWith(unwanted));
  if (filler.undesired && undesired !== -1) {
    const closes = lines[undesired].slice(unwanted.length);
    lines[undesired - 1] += closes;
    lines.splice(undesired, 1);
  }
  return lines.join('\n');
}

// takes a character's name off the lines outside /c blocks, for one that has its own block. generation puts the names
// at the front itself
export function withoutBaseTag(text: string, tag: string) {
  const { blocks } = parsePrompt(text);
  if (!blocks.some((block) => block.character && parseTags(block.positive).some((each) => tagKey(plainTag(each)) === tagKey(tag)))) return text;
  return text
    .split('\n')
    .map((line, index) => {
      if (/^\s*\/c/.test(line) || blocks.findLast((block) => block.startLine <= index)?.character) return line;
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

// the prompt as a template: each named character becomes <char>. a /c block with one loses its gender word, and the
// count tags go, filling a placeholder brings them back
export function placeholderPrompt(text: string, isCharacter: (tag: string) => boolean) {
  const hasCharacter = (body: string) => parsePrompt(body).blocks.some((block) => parseTags(block.positive).some((tag) => isCharacter(plainTag(tag))));
  const unwrapped = unwrapOverlays(text, (span) => hasCharacter(text.slice(span.nameEnd, span.bodyEnd)));
  const lines = unwrapped.split('\n');
  const { blocks } = parsePrompt(unwrapped);
  // which lines belong to a /c block with a named character
  const named = blocks.map((block, index) => ({
    start: block.startLine,
    end: blocks[index + 1]?.startLine ?? lines.length,
    character: block.character,
    replaces: block.character && parseTags(block.positive).some((tag) => isCharacter(plainTag(tag))),
  }));
  const placed = new Set<number>();

  return lines
    .map((whole, lineIndex) => {
      // the /o markers at the end of a line are kept as they are
      const [, line, tail] = whole.match(/^(.*?)((?:\s*(?<=^|[\s,])\/o(?:\s+[^/]+)?)*)\s*$/)!;
      const blockIndex = named.findLastIndex((block) => block.start <= lineIndex);
      const block = named[blockIndex];
      if (!line.trim() || (block?.character && !block.replaces)) return whole;
      const [, marker, wanted, undesired] = line.match(/^(\s*(?:\/c\s*)?)(.*?)(\s*\/u.*)?$/)!;
      const pieces = wanted.split(',').map((piece) => piece.trim()).filter(Boolean);
      const kept = pieces.flatMap((piece) => {
        const tag = plainTag(piece);
        if (block?.replaces) {
          if (GENDER_WORDS.has(tagKey(tag))) return [];
          if (!isCharacter(tag)) return [piece];
          // one placeholder per /c block
          if (placed.has(blockIndex)) return [];
          placed.add(blockIndex);
          return [PLACEHOLDER];
        }
        if (COUNT_TAG.test(tagKey(tag))) return [];
        return [isCharacter(tag) ? PLACEHOLDER : piece];
      });
      if (!kept.length && !marker.trim() && !undesired) return tail.trim() || null;
      const comma = kept.length && wanted.trim().endsWith(',') ? ',' : '';
      return `${marker}${kept.join(', ')}${comma}${undesired ?? ''}${tail}`.trimEnd();
    })
    .filter((line) => line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
