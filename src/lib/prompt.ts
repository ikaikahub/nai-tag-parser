import { formatTags, joinTags, parseTags, tagKey } from '$lib/tags';
import { bareTag, innermostSpan, overlaySpans, overlayTokens, spanBody, unwrapOverlays, type OverlaySpan } from '$lib/overlayText';
import type { TagCategory } from '$lib/tagSuggestions';
import { BLOCK_END, CHARACTER, CONTINUES_CHARACTER, DISABLED, EXTRAS, MARKER, MARKER_RUN, OVERLAY, UNDESIRED } from '$lib/promptMarkers';

// stands where a character goes, until an overlay with a gender fills it
export const PLACEHOLDER = '<char>';

// <lora:name:strength> picks an Anima LoRA by its file name, the strength can be left out. it isn't sent as a tag
const LORA_TAG = /(<lora:[^<>\n]*>)/i;
const LORA_TAGS = new RegExp(LORA_TAG.source, 'gi');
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

// base blocks are runs of non-blank lines, which a lone / can also split. a character block runs from /c to the end of
// its line, and on through the lines after it that start with /x or /u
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
  const textLines = text.split('\n');
  let lineOffset = 0;
  for (const [lineIndex, line] of textLines.entries()) {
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

    // a marker stands between spaces or commas, so long hair,/x sitting has one too
    const readWords = (part: string) => {
    for (const token of part.split(/(\s+|,)/)) {
      if (!token) continue;
      if (!token.trim()) {
        emit(token, 'text');
        addContent(token);
      } else if (token === ',') {
        emitContent(token);
      } else if (token === BLOCK_END) {
        emit(token, 'marker');
        // in a character block it only ends disabled text
        if (block.character) disabled = false;
        else finishBlock();
      } else {
        // markers can be written together like /c// as long as the word is only markers,
        // or ends in // with text after it like //tag, so words like /cat stay text
        const run = token.match(MARKER_RUN)?.[0] ?? '';
        if (!run || (run !== token && !run.endsWith(DISABLED))) {
          emitContent(token);
          continue;
        }
        for (const marker of run.match(MARKER)!) {
          if (marker === CHARACTER && !disabled) {
            // the block before it ends, whether it's the base prompt or a character with tags already
            if (block.positive.trim() || block.undesired.trim()) finishBlock();
            if (!block.character) {
              block.character = true;
              characterCount++;
            }
            emit(marker, 'marker');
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

    // the /o markers aren't sent. the base prompt runs on through them, a character block too, and the tags on either
    // side of one stay apart
    const tokens = overlayTokens(line);
    let read = 0;
    for (const token of tokens) {
      readText(line.slice(read, token.start));
      segments.push({ text: line.slice(token.start, token.end), kind: 'marker', disabled: false, weight: 1, emphasised: false, characterNumber: null });
      read = token.end;
      if (/[^\s,]$/.test(line.slice(0, token.start).trimEnd()) && /^\s*[^\s,]/.test(line.slice(read))) addContent(',');
    }
    readText(line.slice(read));
    // one that ends the line takes the comma before it instead
    if (afterLora) {
      if (inUndesired) block.undesired = block.undesired.replace(/,\s*$/, '');
      else block.positive = block.positive.replace(/,\s*$/, '');
      afterLora = false;
    }
    // disabled text ends with its line. a line with no tags sent, like one of only markers, LoRAs or disabled text,
    // leaves no empty line behind
    const sendsTags = segments.some((segment) => (segment.kind === 'text' || segment.kind === 'emphasis') && !segment.disabled && segment.text.trim());
    disabled = false;
    if (sendsTags) addContent('\n');
    if (block.character && !CONTINUES_CHARACTER.test(textLines[lineIndex + 1] ?? '')) finishBlock();
  }
  finishBlock();
  return { lines, blocks, spans };
}

export type HighlightedLine = readonly { readonly segment: Segment; readonly parts: readonly { readonly piece: string; readonly ghost: boolean }[] }[];

// keeps each comma and <char> as its own part
const PIECE_SPLIT = new RegExp(`(,|${PLACEHOLDER})`);

// the segments cut at their commas and <char>s, with the tags that came from an overlay marked: ones the overlay
// around them has saved, by its name, or a filled character's, by where they are in the text
export function highlightLines(
  text: string,
  { lines, spans }: Pick<ReturnType<typeof parsePrompt>, 'lines' | 'spans'>,
  savedTags: ReadonlyMap<string, ReadonlySet<string>>,
  filled: readonly { readonly start: number; readonly end: number }[],
): HighlightedLine[] {
  const textLines = text.split('\n');
  let lineStart = 0;
  return lines.map((segments, lineIndex) => {
    // a line of only spaces has no segments, so each line starts where the text says
    let offset = lineStart;
    lineStart += textLines[lineIndex].length + 1;
    return segments.map((segment) => {
      const parts = segment.text.split(PIECE_SPLIT).map((piece) => {
        let ghost = false;
        if (segment.kind === 'text' && piece !== ',' && piece !== PLACEHOLDER && piece.trim()) {
          const span = innermostSpan(spans, offset);
          const key = tagKey(bareTag(piece));
          const tagStart = offset + piece.length - piece.trimStart().length;
          ghost =
            filled.some((range) => range.start <= tagStart && tagStart < range.end) ||
            (!!span && !!key && (savedTags.get(span.name)?.has(key) ?? false));
        }
        offset += piece.length;
        return { piece, ghost };
      });
      return { segment, parts };
    });
  });
}

export type BlockEnd = { readonly marker: string; readonly characterNumber: number | null };

// for each line, the markers that would close what ends there without one being typed: a character's /c and an
// unclosed overlay's /o. a character followed by another on its line ends where that one starts, so it gets none
export function blockEnds(text: string, { lines, spans }: Pick<ReturnType<typeof parsePrompt>, 'lines' | 'spans'>): BlockEnd[][] {
  const lastLineOf = new Map<number, number>();
  for (const [lineIndex, segments] of lines.entries()) {
    for (const { characterNumber } of segments) if (characterNumber !== null) lastLineOf.set(characterNumber, lineIndex);
  }
  const ends = lines.map((segments, lineIndex): BlockEnd[] => {
    const characterNumber = segments.findLast((segment) => segment.characterNumber !== null)?.characterNumber ?? null;
    return characterNumber !== null && lastLineOf.get(characterNumber) === lineIndex ? [{ marker: CHARACTER, characterNumber }] : [];
  });
  for (const span of spans) {
    if (span.closed || !spanBody(text, span)) continue;
    ends[text.slice(0, span.end).split('\n').length - 1]?.push({ marker: OVERLAY, characterNumber: null });
  }
  return ends;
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
// taken out, and new ones go on a line of their own at the end, or join a last line that only has LoRA tags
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
  if (!trimmed) return added.join(', ');
  const lastLine = trimmed.slice(trimmed.lastIndexOf('\n') + 1);
  const onlyLoras = !lastLine.replace(LORA_TAGS, '').replace(/[\s,]/g, '');
  if (!onlyLoras) return `${trimmed}\n${added.join(', ')}`;
  return trimmed + (trimmed.endsWith(',') ? ' ' : ', ') + added.join(', ');
}

function buildPromptFromBlocks(blocks: readonly Block[]): BuiltPrompt {
  const base = blocks.filter((block) => !block.character);
  // the typed line breaks are kept, with a blank line between blocks. each line is tidied on its own, keeping a comma
  // it ended with. a tag written again stays, since writing it twice can be on purpose
  const tags = (texts: string[]) =>
    texts
      .map((text) =>
        text
          .split('\n')
          .flatMap((line) => {
            const lineTags = parseTags(line);
            return lineTags.length ? [formatTags(lineTags) + (line.trim().endsWith(',') ? ',' : '')] : [];
          })
          .join('\n'),
      )
      .filter(Boolean)
      .join('\n\n');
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
  const groupOf = (piece: string) => animaGroup(piece, characterKeys, categories);
  const keyOf = (piece: string) => tagKey(pieceTag(piece));
  const qualityPieces = piecesOf(toAnimaText(quality));
  const [firstLine = [], ...laterLines] = toAnimaText(baseText).split('\n').map(piecesOf);

  // a later line's tags that aren't general move up to the first line. one already there stays where it was typed, so
  // writing it twice keeps it twice, and a character's name already there isn't added again
  const inHeader = new Set([...qualityPieces, ...firstLine].map(keyOf));
  const takeIntoHeader = (piece: string) => !inHeader.has(keyOf(piece)) && !!inHeader.add(keyOf(piece));
  const later = laterLines.map((line) => {
    const movesUp = line.map((piece) => groupOf(piece) !== 'general' && takeIntoHeader(piece));
    return { moved: line.filter((_, index) => movesUp[index]), stays: line.filter((_, index) => !movesUp[index]) };
  });
  const namePieces = names.flatMap((name) => piecesOf(toAnimaText(name))).filter(takeIntoHeader);
  const header = orderByGroup([...qualityPieces, ...firstLine, ...later.flatMap((line) => line.moved), ...namePieces], groupOf);

  const typedLines = baseText.split('\n');
  const comma = (index: number) => (typedLines[index].trim().endsWith(',') ? ',' : '');
  const body = later.map((line, index) => {
    const stays = line.stays.join(', ');
    // a line emptied by moving its tags up goes, a blank one that was typed stays
    return { text: stays && stays + comma(index + 1), blank: !typedLines[index + 1].trim() };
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
export const characterBlockText = (block: Block) => [CHARACTER, partText(block.ownPositive, block.ownUndesired)].filter(Boolean).join(' ');

// a character's tags the way a new overlay saves them, without the /c and gender word that go in when it's used, and
// without any extras. its LoRA tags stay, since the blocks leave them out
export function characterTags(text: string) {
  const blocks = parsePrompt(text).blocks;
  const positive = blocks.flatMap((block) => parseTags(ownPositive(block))).filter((tag) => !isGenderWord(tag));
  return partText(formatTags([...positive, ...promptLoras(text).map(loraTag)]), blocks.map(ownUndesired).join(','));
}

// every character block's extras in the text, which an overlay's copy can have without it counting as a change
export const extrasText = (text: string) =>
  parsePrompt(text)
    .blocks.flatMap((block) => [block.extrasPositive, block.extrasUndesired])
    .join(',');

// the text without its character blocks' extras, from each /x to the end of the character, the way a character
// overlay saves it. they go with whoever uses the character. the /o markers among them stay, and so do the lines
const isOverlayMarker = (segment: Segment) => segment.kind === 'marker' && segment.text.startsWith(OVERLAY);
export function withoutExtras(text: string) {
  const textLines = text.split('\n');
  const parsedLines = parsePrompt(text).lines;
  // whose extras the segments are in, by the character's number
  let extrasOf: number | null = null;
  const kept = textLines.map((line, lineIndex) => {
    let result = '';
    for (const segment of parsedLines[lineIndex]) {
      if (segment.characterNumber !== extrasOf && !isOverlayMarker(segment)) extrasOf = null;
      if (extrasOf === null && segment.kind === 'marker' && !segment.disabled && segment.characterNumber !== null && segment.text.includes(EXTRAS)) {
        extrasOf = segment.characterNumber;
      }
      if (extrasOf === null || isOverlayMarker(segment)) result += segment.text;
    }
    // a line of only spaces has no segments
    return parsedLines[lineIndex].length ? result : line;
  });
  // a line that only held extras goes, the others lose the spaces the extras leave at their end
  return kept
    .flatMap((line, lineIndex) => (!line.trim() && textLines[lineIndex].trim() ? [] : [line === textLines[lineIndex] ? line : line.trimEnd()]))
    .join('\n');
}

// what a character overlay saved without its /c puts in the prompt
export const withCharacterMarker = (tags: string, gender: Gender) => `${CHARACTER} ${GENDER_WORD[gender]}, ${tags}`;

// a line the base prompt's first paragraph doesn't run on into
const STARTS_BLOCK = new RegExp(`^\\s*(?:${[OVERLAY, CHARACTER, UNDESIRED, BLOCK_END].join('|')})`);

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
    const before = `(?:^|,|${CHARACTER})`;
    const after = `(?:,|$|${[UNDESIRED, EXTRAS, OVERLAY].join('|')})`;
    const wholeTags = new RegExp(`(?<=${before}\\s*)${escapeRegex(filled)}(?=\\s*${after})`);
    const line = lines.findIndex((each) => wholeTags.test(each));
    if (line !== -1) return { line, wholeTags, character: inCharacterBlock(text, line, blocks) };
  }
  return null;
}

// a <char> in a character block is filled first. the base prompt's <char>s beside one are the same characters again
// and are taken out, generation puts the names at the front itself
const BASE_PLACEHOLDER = new RegExp(`${PLACEHOLDER}\\s*,\\s*|\\s*,?\\s*${PLACEHOLDER}`, 'g');

// a character block gets the undesired tags right after the character's, before any extras. in the base prompt they
// go on a line of their own at the end of its block
export function fillPlaceholder(text: string, filler: Filler) {
  const lines = text.split('\n');
  const blocks = parsePrompt(text).blocks;
  const slots = lines.flatMap((line, index) => (line.includes(PLACEHOLDER) ? [index] : []));
  const characterSlot = slots.find((index) => inCharacterBlock(text, index, blocks));
  if (characterSlot !== undefined) {
    const undesired = filler.undesired ? ` ${UNDESIRED} ${filler.undesired}` : '';
    lines[characterSlot] = lines[characterSlot].replace(PLACEHOLDER, () => `${filler.word}, ${filler.tags}${undesired}`);
    return lines
      .flatMap((line, index) => {
        if (!slots.includes(index) || inCharacterBlock(text, index, blocks)) return [line];
        const emptied = line.replace(BASE_PLACEHOLDER, '').trimEnd();
        return emptied.trim() ? [emptied] : [];
      })
      .join('\n');
  }
  const index = slots[0];
  if (index === undefined) return text;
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

const CHARACTER_TOKEN = new RegExp(`(?<=^|[\\s,])${CHARACTER}(?=[\\s,/]|$)`);
// the /o markers closing overlays at the end of a line
const CLOSING_OVERLAYS = new RegExp(`(?:\\s+${OVERLAY}(?=\\s|$))+\\s*$`);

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
    const before = first.slice(0, Math.max(first.search(CHARACTER_TOKEN), 0));
    const after = last.match(CLOSING_OVERLAYS)?.[0].trimEnd() ?? '';
    const extras = partText(block.extrasPositive, block.extrasUndesired);
    const rebuilt = [CHARACTER, PLACEHOLDER, extras && `${EXTRAS} ${extras}`].filter(Boolean).join(' ');
    lines.splice(block.startLine, block.endLine - block.startLine + 1, `${before}${rebuilt}${after}`);
  }

  // the base prompt's characters become <char> too, and its count tags go. beside a character block's <char> they're
  // the same characters again, so they go as well
  const rebuiltText = lines.join('\n');
  const blocks = parsePrompt(rebuiltText).blocks;
  const hasCharacterSlot = blocks.some((block) => block.character && block.positive.includes(PLACEHOLDER));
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
        if (isCharacter(tag) || piece === PLACEHOLDER) return hasCharacterSlot ? [] : [PLACEHOLDER];
        return [piece];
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
