import { formatTags, joinTags, parseTags, tagKey } from '$lib/tags';
import { bareTag, headerName, innermostSpan, overlaySpans, overlayTokens, spanBody, type OverlaySpan } from '$lib/overlayText';
import type { TagCategory } from '$lib/tagSuggestions';
import {
  BLOCK_END,
  CHARACTER,
  CHARACTER_OVERLAY,
  CONTINUES_CHARACTER,
  CONTINUES_CHARACTER_OVERLAY,
  DISABLED,
  EXTRAS,
  MARKER,
  MARKER_RUN,
  OVERLAY,
  TEMPLATE,
  UNDESIRED,
} from '$lib/promptMarkers';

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
  // the overlay's name when the block is under a /o or /t line
  readonly overlay: string | null;
  // the character overlay a /co line puts in, whose tags aren't written out
  readonly characterOverlay: string | null;
  // a character started by a /x with no character before it, which a character overlay can take
  readonly freeSlot: boolean;
  // an empty /c slot waiting to be filled by a character overlay
  readonly emptyCharacterSlot: boolean;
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
    characterOverlay: null as string | null,
    freeSlot: false,
    emptyCharacterSlot: false,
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
    block.emptyCharacterSlot =
      block.character &&
      block.characterOverlay === null &&
      !block.freeSlot &&
      !block.ownPositive.trim() &&
      !block.ownUndesired.trim();
    // keep character blocks even with nothing typed yet so empty /c slots and free /x slots can be filled
    if (block.positive.trim() || block.undesired.trim() || block.character) blocks.push(block);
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
    // nothing but the /o and /t markers before it on its line
    const startsLine = () =>
      !segments.some((segment) => segment.text.trim() && !segment.text.startsWith(OVERLAY) && !segment.text.startsWith(TEMPLATE));
    const emit = (segmentText: string, kind: Segment['kind']) => {
      if (block.startLine === -1 && segmentText.trim()) {
        block.startLine = lineIndex;
        block.startsAtLineStart = startsLine();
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
            // the block before it ends, whether it's the base prompt, an un-overlaid character, or a character with tags already
            if (block.positive.trim() || block.undesired.trim() || (block.character && block.characterOverlay === null)) finishBlock();
            if (!block.character) {
              block.character = true;
              characterCount++;
            }
            emit(marker, 'marker');
          } else {
            if (marker === UNDESIRED) inUndesired = true;
            else if (marker === EXTRAS && !block.character && !disabled && startsLine()) {
              // a /x with no character before it is a character of its own, until a character overlay takes it
              finishBlock();
              block.character = true;
              block.freeSlot = true;
              characterCount++;
              inExtras = true;
            } else if (marker === EXTRAS && block.character) {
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

    // a /co line starts a character whose tags are the overlay's, so its name isn't sent
    const characterOverlay = headerName(line);
    const isHeader = characterOverlay !== null;
    if (isHeader) {
      finishBlock();
      block.character = true;
      block.characterOverlay = characterOverlay;
      characterCount++;
      const markerEnd = line.indexOf(CHARACTER_OVERLAY) + CHARACTER_OVERLAY.length;
      emit(line.slice(0, markerEnd), 'marker');
      // the name is its own segment, so only the /co gets the character's colour
      segments.push({ text: line.slice(markerEnd), kind: 'marker', disabled: false, weight: 1, emphasised: false, characterNumber: characterCount - 1 });
    }

    // the /o and /t markers aren't sent. the base prompt runs on through them, a character block too, and the tags on
    // either side of one stay apart
    // a /co with no name yet is still a marker, like a bare /t, so it shows as one while it's being typed
    if (!isHeader && BARE_CHARACTER_OVERLAY.test(line)) {
      segments.push({ text: line, kind: 'marker', disabled: false, weight: 1, emphasised: false, characterNumber: null });
      if (block.character) finishBlock();
      continue;
    }

    const tokens = isHeader ? [] : overlayTokens(line);
    let read = 0;
    for (const token of tokens) {
      readText(line.slice(read, token.start));
      segments.push({ text: line.slice(token.start, token.end), kind: 'marker', disabled: false, weight: 1, emphasised: false, characterNumber: null });
      read = token.end;
      if (/[^\s,]$/.test(line.slice(0, token.start).trimEnd()) && /^\s*[^\s,]/.test(line.slice(read))) addContent(',');
    }
    if (!isHeader) readText(line.slice(read));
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
    // a /co line's character also carries on through the /c line its typed tags go on
    const continues = isHeader ? CONTINUES_CHARACTER_OVERLAY : CONTINUES_CHARACTER;
    if (block.character && !continues.test(textLines[lineIndex + 1] ?? '')) finishBlock();
  }
  finishBlock();
  return { lines, blocks, spans };
}

export type HighlightedLine = readonly { readonly segment: Segment; readonly parts: readonly { readonly piece: string; readonly ghost: boolean }[] }[];

// the segments cut at their commas, with the tags that came from an overlay marked: ones the overlay around them has
// saved, by its name
export function highlightLines(
  text: string,
  { lines, spans }: Pick<ReturnType<typeof parsePrompt>, 'lines' | 'spans'>,
  savedTags: ReadonlyMap<string, ReadonlySet<string>>,
): HighlightedLine[] {
  const textLines = text.split('\n');
  let lineStart = 0;
  return lines.map((segments, lineIndex) => {
    // a line of only spaces has no segments, so each line starts where the text says
    let offset = lineStart;
    lineStart += textLines[lineIndex].length + 1;
    return segments.map((segment) => {
      const parts = segment.text.split(/(,)/).map((piece) => {
        let ghost = false;
        if (segment.kind === 'text' && piece !== ',' && piece.trim()) {
          const span = innermostSpan(spans, offset);
          const key = tagKey(bareTag(piece));
          ghost = !!span && !!key && (savedTags.get(span.name)?.has(key) ?? false);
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
// unclosed overlay's /o or template's /t. a character followed by another on its line ends where that one starts, so it gets none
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
    ends[text.slice(0, span.end).split('\n').length - 1]?.push({ marker: span.marker, characterNumber: null });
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
  // an empty /x or /co sends nothing
  const characters = blocks
    .filter((block) => block.character && (block.positive.trim() || block.undesired.trim()))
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

// for a model trained on sentences, the prompt goes as written with each block in its place and the quality tags last.
// only the weights, disabled lines, LoRA tags and undesired content are worked out like for Anima
export function buildTypedPrompt(text: string, quality: string, ucPresetTags: string) {
  const { blocks } = parsePrompt(text);
  const built = buildPromptFromBlocks(blocks);
  const typed = blocks
    .map((block) => block.positive.trim())
    .filter(Boolean)
    .join('\n\n');
  const positive = toAnimaText([typed, quality].filter(Boolean).join(', '));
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

// a character block's extras written back out on one line, after their /x
export const extrasLine = (block: Block) => `${EXTRAS} ${partText(block.extrasPositive, block.extrasUndesired)}`;

// a character's tags the way a new overlay saves them, without the /c and gender word that go in when it's used, and
// without any extras. its LoRA tags stay, since the blocks leave them out
export function characterTags(text: string) {
  const blocks = parsePrompt(text).blocks;
  const positive = blocks.flatMap((block) => parseTags(ownPositive(block))).filter((tag) => !isGenderWord(tag));
  return partText(formatTags([...positive, ...promptLoras(text).map(loraTag)]), blocks.map(ownUndesired).join(','));
}

// a /co still waiting for its name
const BARE_CHARACTER_OVERLAY = new RegExp(`^\\s*${CHARACTER_OVERLAY}\\s*$`);

// a line the base prompt's first paragraph doesn't run on into
const STARTS_BLOCK = new RegExp(`^\\s*(?:${[OVERLAY, CHARACTER, UNDESIRED, BLOCK_END].join('|')})`);

const countTag = (count: number, word: string) => (count >= 6 ? `6+${word}s` : count === 1 ? `1${word}` : `${count}${word}s`);

// the count tags for these characters, like 1girl, 1boy. none when there are no characters or one's gender isn't known
export function countTags(genders: readonly (Gender | null)[]) {
  if (!genders.length || genders.includes(null)) return '';
  const count = (gender: Gender) => genders.filter((each) => each === gender).length;
  return [[count('female'), 'girl'] as const, [count('male'), 'boy'] as const, [count('other'), 'other'] as const]
    .flatMap(([number, word]) => (number ? [countTag(number, word)] : []))
    .join(', ');
}

export const isCountTag = (tag: string) => COUNT_TAG.test(tagKey(plainTag(tag)));

// whether the base prompt has a count tag written in it
export const hasCountTag = (blocks: readonly Block[]) => blocks.some((block) => !block.character && parseTags(block.positive).some(isCountTag));

// swaps the count tags in the prompt's first paragraph for these, like 1girl, 1boy. a template's or overlay's /t or /o
// line before it is skipped, and a prompt that starts with a character gets a line of its own for them
export function withCountTags(text: string, count: string) {
  const lines = text.split('\n');
  const startsBlock = (line: string) => STARTS_BLOCK.test(line);
  let first = 0;
  while (first < lines.length - 1) {
    const tokens = overlayTokens(lines[first]);
    const isHeader = tokens.length === 1 && tokens[0].name !== null && tokens[0].end === lines[first].trimEnd().length;
    if (!isHeader) break;
    first++;
  }
  // the text is otherwise kept as it is, so a /x waiting for its tags keeps the space after it
  if (!lines[first]?.trim() || startsBlock(lines[first])) return count ? `${count}\n\n${text.trimStart()}` : text;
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

// a piece that's only a tag, without weight syntax, a marker, a LoRA or disabled text
const isPlainPiece = (piece: string) => !!piece.trim() && !EMPHASIS.test(piece) && !/[/<>]/.test(piece);

// the tags shuffleTags needs Danbooru's categories for
export const shuffleLookupTags = (text: string) => [...new Set(text.split(/[,\n]/).filter(isPlainPiece).map((piece) => piece.trim()))];

// each line's general Danbooru tags in a random order. one only swaps places with others of the same weight and
// between the same markers, so nothing changes weight or moves into another part. the rest stay where they are:
// count tags, gender words, characters, artists, ratings and words Danbooru doesn't know, like a sentence
export function shuffleTags(text: string, categories: ReadonlyMap<string, TagCategory>, random = Math.random) {
  // weights carry on across lines, like they do when the prompt is read
  let numericWeight = 1;
  let bracketWeight = 1;
  const movable = (piece: string) => isPlainPiece(piece) && categories.get(tagKey(piece)) === 'tag' && !isCountTag(piece) && !isGenderWord(piece);

  return text
    .split('\n')
    .map((line) => {
      const pieces = line.split(',');
      const groups = new Map<string, number[]>();
      let part = 0;
      let disabled = false;
      for (const [index, piece] of pieces.entries()) {
        if (piece.includes(DISABLED)) disabled = true;
        if (/\//.test(piece)) part++;
        const weight = numericWeight * bracketWeight;
        for (const emphasis of piece.match(new RegExp(EMPHASIS, 'g')) ?? []) {
          if (emphasis === '{' || emphasis === ']') bracketWeight *= BRACKET_STEP;
          else if (emphasis === '}' || emphasis === '[') bracketWeight /= BRACKET_STEP;
          else {
            numericWeight = emphasis === '::' ? 1 : Number(emphasis.slice(0, -2));
            bracketWeight = 1;
          }
        }
        if (disabled || !movable(piece)) continue;
        const key = `${part} ${weight}`;
        groups.set(key, [...(groups.get(key) ?? []), index]);
      }

      // Fisher-Yates over each group's tags, each keeping the spaces of the place it lands in
      for (const indexes of groups.values()) {
        const tags = indexes.map((index) => pieces[index].trim());
        for (let last = tags.length - 1; last > 0; last--) {
          const swap = Math.floor(random() * (last + 1));
          [tags[last], tags[swap]] = [tags[swap], tags[last]];
        }
        indexes.forEach((index, order) => (pieces[index] = pieces[index].replace(pieces[index].trim(), tags[order])));
      }
      return pieces.join(',');
    })
    .join('\n');
}
