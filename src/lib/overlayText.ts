import { tagKey } from '$lib/tags';
import { BLOCK_END, CHARACTER, CHARACTER_OVERLAY, DISABLED, EXTRAS, OVERLAY, TEMPLATE, UNDESIRED } from '$lib/promptMarkers';

export type SpanMarker = typeof OVERLAY | typeof TEMPLATE;

// an overlay in a prompt runs from /o Name to the /o that closes it, a template from /t Name to /t. one that isn't
// closed runs to the next one opening, the next /co line or the end of the prompt
export type OverlaySpan = {
  readonly marker: SpanMarker;
  readonly name: string;
  // offsets into the text: the /o, where the name ends, where the content ends and where the whole thing ends
  readonly start: number;
  readonly nameStart: number;
  readonly nameEnd: number;
  bodyEnd: number;
  end: number;
  closed: boolean;
};

// a /o or /t on a line, with the name it opens or null when it closes
type OverlayToken = {
  readonly marker: SpanMarker;
  readonly start: number;
  readonly end: number;
  readonly name: string | null;
  readonly nameStart: number;
};

const OVERLAY_TOKEN = new RegExp(`(?<=^|[\\s,])(?:${OVERLAY}|${TEMPLATE})(?=[\\s,]|$)`, 'g');

// only a /o that starts its line opens an overlay. one after tags closes it, and what follows is tags again
export function overlayTokens(line: string): OverlayToken[] {
  if (!line.includes(OVERLAY) && !line.includes(TEMPLATE)) return [];
  const matches = [...line.matchAll(OVERLAY_TOKEN)];
  return matches.map((match, index) => {
    const start = match.index;
    const marker = match[0] as SpanMarker;
    const opens = index === 0 && !line.slice(0, start).trim();
    const rest = line.slice(start + marker.length, matches[index + 1]?.index ?? line.length);
    const name = rest.trim();
    if (!opens || !name || name.startsWith(',')) {
      return { marker, start, end: start + marker.length, name: null, nameStart: start + marker.length };
    }
    const nameStart = start + marker.length + rest.indexOf(name);
    return { marker, start, end: nameStart + name.length, name, nameStart };
  });
}

// /co Name on a line of its own, with where its name is in the text
export type CharacterHeader = { readonly name: string; readonly line: number; readonly start: number; readonly nameStart: number; readonly nameEnd: number };

const CHARACTER_HEADER = new RegExp(`^\\s*${CHARACTER_OVERLAY}[ \\t]+(\\S(?:.*\\S)?)\\s*$`);

export const headerName = (line: string) => line.match(CHARACTER_HEADER)?.[1] ?? null;

export function characterHeaders(text: string): CharacterHeader[] {
  if (!text.includes(CHARACTER_OVERLAY)) return [];
  const headers: CharacterHeader[] = [];
  let offset = 0;
  for (const [index, line] of text.split('\n').entries()) {
    const name = headerName(line);
    if (name !== null) {
      const nameStart = offset + line.indexOf(name, line.indexOf(CHARACTER_OVERLAY) + CHARACTER_OVERLAY.length);
      headers.push({ name, line: index, start: offset, nameStart, nameEnd: nameStart + name.length });
    }
    offset += line.length + 1;
  }
  return headers;
}

// every overlay in the text, in the order they open. a closing marker closes the innermost one it matches
export function overlaySpans(text: string): OverlaySpan[] {
  if (!text.includes(OVERLAY) && !text.includes(TEMPLATE)) return [];
  const spans: OverlaySpan[] = [];
  const open: OverlaySpan[] = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    for (const token of overlayTokens(line)) {
      if (token.name !== null) {
        const nameStart = offset + token.nameStart;
        const nameEnd = offset + token.end;
        const span = {
          marker: token.marker,
          name: token.name,
          start: offset + token.start,
          nameStart,
          nameEnd,
          bodyEnd: text.length,
          end: text.length,
          closed: false,
        };
        spans.push(span);
        open.push(span);
        continue;
      }
      const index = open.findLastIndex((span) => span.marker === token.marker);
      if (index === -1) continue;
      const [span] = open.splice(index, 1);
      Object.assign(span, { bodyEnd: offset + token.start, end: offset + token.end, closed: true });
    }
    offset += line.length + 1;
  }

  const headerStarts = characterHeaders(text).map((header) => header.start);
  for (const span of open) {
    const next = Math.min(
      spans.find((each) => each.start > span.start)?.start ?? text.length,
      headerStarts.find((start) => start > span.start) ?? text.length,
    );
    const end = span.nameEnd + text.slice(span.nameEnd, next).trimEnd().length;
    Object.assign(span, { bodyEnd: end, end });
  }
  return spans;
}

export const innermostSpan = (spans: readonly OverlaySpan[], offset: number) => spans.findLast((span) => span.start <= offset && offset < span.end);

export const spanBody = (text: string, span: OverlaySpan) => text.slice(span.nameEnd, span.bodyEnd).trim();

// a tag without the markers and weight syntax around it
const MARKERS_AND_WEIGHTS = new RegExp(
  `${DISABLED}|(?:${[CHARACTER, UNDESIRED, EXTRAS].join('|')})(?=\\s|$)|(?<=^|\\s)${BLOCK_END}(?=\\s|$)|[{}[\\]]|-?[\\d.]+::|::`,
  'g',
);
export const bareTag = (piece: string) => piece.replace(MARKERS_AND_WEIGHTS, '').trim();

// the keys of every tag in the text, leaving out the /o, /t and /co lines
export function tagKeys(text: string): string[] {
  const stripped = text
    .split('\n')
    .map((line) =>
      headerName(line) !== null ? '' : overlayTokens(line).reduceRight((rest, token) => rest.slice(0, token.start) + rest.slice(token.end), line),
    );
  return [...new Set(stripped.flatMap((line) => line.split(',')).map((piece) => tagKey(bareTag(piece))))].filter(Boolean);
}

// an overlay's content after the overlay it came from changed: what was added to this copy stays, and what was taken
// out of it stays out
export function mergeOverlayChange(copy: string, before: string, after: string) {
  const beforeKeys = new Set(tagKeys(before));
  const copyKeys = new Set(tagKeys(copy));
  const added = copy
    .split(/[,\n]/)
    .map((piece) => bareTag(piece.slice(0, overlayTokens(piece)[0]?.start)))
    .filter((tag) => tag && !beforeKeys.has(tagKey(tag)));
  const removed = new Set([...beforeKeys].filter((key) => !copyKeys.has(key)));
  const kept = removed.size
    ? after
        .split('\n')
        .map((line) =>
          line
            .split(',')
            .filter((piece) => !removed.has(tagKey(bareTag(piece))))
            .join(',')
            .trim(),
        )
        .join('\n')
    : after;
  const addedNew = added.filter((tag) => !tagKeys(kept).includes(tagKey(tag)));
  return [kept.replace(/,\s*$/, ''), ...addedNew].filter(Boolean).join(', ');
}

// swaps every overlay's name, the /co lines' too, for what rename gives, leaving the ones it has nothing for
export function renameSpans(text: string, rename: (name: string) => string | undefined) {
  return [...overlaySpans(text), ...characterHeaders(text)]
    .toSorted((first, second) => second.nameStart - first.nameStart)
    .reduce((result, named) => {
      const name = rename(named.name);
      return name === undefined ? result : result.slice(0, named.nameStart) + name + result.slice(named.nameEnd);
    }, text);
}

export const overlayNames = (text: string) => new Set([...overlaySpans(text), ...characterHeaders(text)].map((named) => named.name));

// takes off the blank lines at the end, but not the spaces ending the last line, so a /x waiting for its tags keeps
// the space after it
export const withoutBlankEnd = (text: string) => text.replace(/\n\s*$/, '');

const closed = (marker: SpanMarker, name: string, body: string) => `${marker} ${name}\n${body.trim()}\n${marker}`;

export function withOverlay(text: string, name: string, body: string, marker: SpanMarker = OVERLAY) {
  return [withoutBlankEnd(text), closed(marker, name, body)].filter((part) => part.trim()).join('\n\n');
}

export function withoutOverlay(text: string, name: string) {
  const span = overlaySpans(text).find((each) => each.name === name);
  if (!span) return text;
  const before = text.slice(0, span.start).replace(/[ \t]+$/, '');
  const after = text.slice(span.end).replace(/^[ \t]*,?[ \t]*/, '');
  const gap = before.endsWith(',') && /^[^\s,]/.test(after) ? ' ' : '';
  // the blank line that separated it goes too
  return withoutBlankEnd(`${before}${gap}${after}`.replace(/\n{3,}/g, '\n\n')).trimStart();
}
