import { formatTags, joinTags, parseTags, tagKey } from '$lib/tags';
import type { TagCategory } from '$lib/tagSuggestions';

// markers: // disables the rest of the block, /c starts a character block, /u starts its undesired part
const DISABLED = '//';
const CHARACTER = '/c';
const UNDESIRED = '/u';
// a lone / ends the block, so the rest of the line starts a new one
const BLOCK_END = '/';
const MARKER = /\/\/|\/c|\/u/g;
const MARKER_RUN = /^(?:\/\/|\/c|\/u)+/;
// a line of its own that names the overlay the block below it came from. the name isn't sent
const OVERLAY_HEADER = /^\s*\/o\s+(\S.*?)\s*$/;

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

// blocks are runs of non-blank lines, which a lone / can also split
export function parsePrompt(text: string): { lines: Segment[][]; blocks: Block[] } {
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

  for (const [lineIndex, line] of text.split('\n').entries()) {
    const segments: Segment[] = [];
    lines.push(segments);
    if (!line.trim()) {
      finishBlock();
      continue;
    }
    const overlay = line.match(OVERLAY_HEADER)?.[1];
    if (overlay) {
      finishBlock();
      Object.assign(block, { overlay, startLine: lineIndex, startsAtLineStart: true });
      segments.push({ text: line, kind: 'marker', disabled: false, weight: 1, emphasised: false, characterNumber: null });
      continue;
    }

    const emit = (segmentText: string, kind: Segment['kind']) => {
      if (block.startLine === -1 && segmentText.trim()) {
        block.startLine = lineIndex;
        block.startsAtLineStart = !segments.some((segment) => segment.text.trim());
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
        segments[segments.length - 1] = { ...last, text: last.text + segmentText };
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

    for (const token of line.split(/(\s+)/)) {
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
    addContent('\n');
  }
  finishBlock();
  return { lines, blocks };
}

export function buildPrompt(text: string): BuiltPrompt {
  const { blocks } = parsePrompt(text);
  const base = blocks.filter((block) => !block.character);
  const tags = (texts: string[]) => formatTags(parseTags(joinTags(...texts.map((part) => formatTags(parseTags(part))))));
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
      weight === 1 ? part : part.replace(/[^,]+/g, (piece) => (piece.trim() ? piece.replace(piece.trim(), `(${piece.trim()}:${weight})`) : piece));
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

// the base tags whose group only Danbooru can tell, so they can be looked up before the prompt is built
export function animaLookupTags(text: string) {
  const built = buildPrompt(text);
  return parseTags(built.base)
    .map((tag) => tag.replace(/[{}[\]]|-?[\d.]+::|::/g, '').trim())
    .filter((tag) => {
      const key = tagKey(tag);
      return tag && !tag.startsWith('@') && !/^artist:/.test(key) && !isQualityWord(key) && !COUNT_TAG.test(key) && !/\(series\)$/.test(key);
    });
}

// Anima has no character prompts, so every tag goes in one list ordered quality, count, character, series, artist,
// general, with each /c character's name in the character spot. a character with more tags than its name also gets
// a "name: tags" line under the list, and their undesired tags join the overall undesired content
export function buildAnimaPrompt(text: string, quality: string, ucPresetTags: string, categories: ReadonlyMap<string, TagCategory> = new Map()) {
  const built = buildPrompt(text);
  const characters = built.characters
    .map((character) => {
      const [name = '', ...traits] = parseTags(character.prompt);
      return { name, traits };
    })
    .filter((character) => character.name);
  const characterKeys = new Set(characters.map((character) => tagKey(pieceTag(toAnimaText(character.name)))));

  // weights are worked out over the whole text first, so each tag then moves as one piece with its own weight
  const pieces = toAnimaText(joinTags(quality, built.base, ...characters.map((character) => character.name)))
    .split(',')
    .map((piece) => piece.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const unique = pieces.filter((piece) => {
    const key = tagKey(pieceTag(piece));
    return !seen.has(key) && !!seen.add(key);
  });
  const grouped = orderByGroup(unique, (piece) => animaGroup(piece, characterKeys, categories));

  const characterLines = characters
    .filter((character) => character.traits.length)
    .map((character) => toAnimaText(`${character.name}: ${character.traits.join(', ')}`));
  const positive = [grouped.join(', '), characterLines.join('\n')].filter(Boolean).join('\n\n');
  const negative = toAnimaText(joinTags(ucPresetTags, built.undesired, ...built.characters.map((character) => character.undesired)));
  return { positive, negative };
}

export type Gender = 'female' | 'male';

const FEMALE_TAGS = new Set(['girl', '1girl', 'woman', 'female']);
const MALE_TAGS = new Set(['boy', '1boy', 'man', 'male']);

// only when the tags say one and not the other
export function genderOf(tags: readonly string[]): Gender | null {
  const keys = tags.map(tagKey);
  const female = keys.some((key) => FEMALE_TAGS.has(key));
  const male = keys.some((key) => MALE_TAGS.has(key));
  return female === male ? null : female ? 'female' : 'male';
}

// the gender every character shares when the base prompt's count tags only name one, like 2girls
export function baseGender(blocks: readonly Block[]): Gender | null {
  const words = blocks
    .filter((block) => !block.character)
    .flatMap((block) => parseTags(block.positive))
    .flatMap((tag) => tagKey(tag).match(COUNT_TAG)?.[2] ?? []);
  if (words.length && words.every((word) => word === 'girl')) return 'female';
  if (words.length && words.every((word) => word === 'boy')) return 'male';
  return null;
}

// a /c block written back out on one line, the way an overlay saves it
export function characterBlockText(block: Block) {
  const positive = formatTags(parseTags(block.positive));
  const undesired = formatTags(parseTags(block.undesired));
  return [CHARACTER, positive, undesired && `${UNDESIRED} ${undesired}`].filter(Boolean).join(' ');
}

// an overlay's block runs from its /o line to a blank line, the next /o line or a /c starting the next character
function overlayLines(lines: readonly string[], name: string) {
  const start = lines.findIndex((line) => line.match(OVERLAY_HEADER)?.[1] === name);
  if (start === -1) return null;
  let end = start + 1;
  const endsBlock = (line: string, index: number) => !line.trim() || OVERLAY_HEADER.test(line) || (index > start + 1 && /^\s*\/c/.test(line));
  while (end < lines.length && !endsBlock(lines[end], end)) end++;
  return { start, end };
}

export const overlayNames = (text: string) => new Set(text.split('\n').flatMap((line) => line.match(OVERLAY_HEADER)?.[1] ?? []));

export function withOverlay(text: string, overlay: { readonly name: string; readonly text: string }) {
  return [text.trimEnd(), `/o ${overlay.name}\n${overlay.text.trim()}`].filter(Boolean).join('\n\n');
}

export function withoutOverlay(text: string, name: string) {
  const lines = text.split('\n');
  const range = overlayLines(lines, name);
  if (!range) return text;
  // the blank line that separated it goes too
  const blankAfter = range.end < lines.length && !lines[range.end].trim();
  const blankBefore = range.start === 0 || !lines[range.start - 1].trim();
  lines.splice(range.start, range.end - range.start + (blankAfter && blankBefore ? 1 : 0));
  return lines.join('\n').trimEnd();
}

export function withOverlayRenamed(text: string, oldName: string, newName: string) {
  return text
    .split('\n')
    .map((line) => (line.match(OVERLAY_HEADER)?.[1] === oldName ? `/o ${newName}` : line))
    .join('\n');
}

// puts a /o line above a block that's already in the prompt, in a paragraph of its own
export function withOverlayHeader(text: string, startLine: number, name: string) {
  const lines = text.split('\n');
  const header = startLine > 0 && lines[startLine - 1].trim() ? ['', `/o ${name}`] : [`/o ${name}`];
  lines.splice(startLine, 0, ...header);
  return lines.join('\n');
}

const countTag = (count: number, word: string) => (count >= 6 ? `6+${word}s` : count === 1 ? `1${word}` : `${count}${word}s`);

// swaps the count tags in the prompt's first paragraph for these, like 1girl, 1boy. a prompt that starts with a
// character or an overlay gets a line of its own for them
export function withCountTags(text: string, girls: number, boys: number) {
  const count = [girls && countTag(girls, 'girl'), boys && countTag(boys, 'boy')].filter(Boolean).join(', ');
  const lines = text.split('\n');
  const startsBlock = (line: string) => /^\s*\/[ocu/]/.test(line);
  if (!lines[0]?.trim() || startsBlock(lines[0])) return [count, text.trim()].filter(Boolean).join('\n\n');
  for (let index = 0; index < lines.length && lines[index].trim() && !startsBlock(lines[index]); index++) {
    lines[index] = lines[index]
      .split(',')
      .filter((piece) => !COUNT_TAG.test(tagKey(piece)))
      .join(',')
      .replace(/^\s*,\s*/, '');
  }
  lines[0] = [count, lines[0].trim()].filter(Boolean).join(', ');
  return lines.join('\n');
}
