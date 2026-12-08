import { tagKey } from '$lib/tags';
import { BLOCK_END, CHARACTER, DISABLED, EXTRAS, OVERLAY, UNDESIRED } from '$lib/promptMarkers';

// an overlay in a prompt runs from /o Name to the /o that closes it. one that isn't closed runs to the next /o Name
// or the end of the prompt
export type OverlaySpan = {
  readonly name: string;
  // offsets into the text: the /o, where the name ends, where the content ends and where the whole thing ends
  readonly start: number;
  readonly nameStart: number;
  readonly nameEnd: number;
  bodyEnd: number;
  end: number;
  closed: boolean;
};

// a /o on a line, with the name it opens or null when it closes
type OverlayToken = { readonly start: number; readonly end: number; readonly name: string | null; readonly nameStart: number };

const OVERLAY_TOKEN = new RegExp(`(?<=^|[\\s,])${OVERLAY}(?=[\\s,]|$)`, 'g');

// only a /o that starts its line opens an overlay. one after tags closes it, and what follows is tags again
export function overlayTokens(line: string): OverlayToken[] {
  if (!line.includes(OVERLAY)) return [];
  const starts = [...line.matchAll(OVERLAY_TOKEN)].map((match) => match.index);
  return starts.map((start, index) => {
    const opens = index === 0 && !line.slice(0, start).trim();
    const rest = line.slice(start + OVERLAY.length, starts[index + 1] ?? line.length);
    const name = rest.trim();
    if (!opens || !name || name.startsWith(',')) return { start, end: start + OVERLAY.length, name: null, nameStart: start + OVERLAY.length };
    const nameStart = start + OVERLAY.length + rest.indexOf(name);
    return { start, end: nameStart + name.length, name, nameStart };
  });
}

// every overlay in the text, in the order they open
export function overlaySpans(text: string): OverlaySpan[] {
  if (!text.includes(OVERLAY)) return [];
  const spans: OverlaySpan[] = [];
  const open: OverlaySpan[] = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    for (const token of overlayTokens(line)) {
      if (token.name !== null) {
        const nameStart = offset + token.nameStart;
        const nameEnd = offset + token.end;
        const span = { name: token.name, start: offset + token.start, nameStart, nameEnd, bodyEnd: text.length, end: text.length, closed: false };
        spans.push(span);
        open.push(span);
        continue;
      }
      const span = open.pop();
      if (span) Object.assign(span, { bodyEnd: offset + token.start, end: offset + token.end, closed: true });
    }
    offset += line.length + 1;
  }

  for (const span of open) {
    const next = spans.find((each) => each.start > span.start);
    const end = span.nameEnd + text.slice(span.nameEnd, next?.start ?? text.length).trimEnd().length;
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

// the keys of every tag in the text, leaving out the /o lines
export function tagKeys(text: string): string[] {
  const stripped = text.includes(OVERLAY)
    ? text.split('\n').map((line) => overlayTokens(line).reduceRight((rest, token) => rest.slice(0, token.start) + rest.slice(token.end), line))
    : text.split('\n');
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

// swaps every overlay's name for what rename gives, leaving the ones it has nothing for
export function renameSpans(text: string, rename: (name: string) => string | undefined) {
  return overlaySpans(text).reduceRight((result, span) => {
    const name = rename(span.name);
    return name === undefined ? result : result.slice(0, span.nameStart) + name + result.slice(span.nameEnd);
  }, text);
}

export const overlayNames = (text: string) => new Set(overlaySpans(text).map((span) => span.name));

const closed = (name: string, body: string) => `${OVERLAY} ${name}\n${body.trim()} ${OVERLAY}`;

export function withOverlay(text: string, name: string, body: string) {
  return [text.trimEnd(), closed(name, body)].filter(Boolean).join('\n\n');
}

export function withoutOverlay(text: string, name: string) {
  const span = overlaySpans(text).find((each) => each.name === name);
  if (!span) return text;
  const before = text.slice(0, span.start).replace(/[ \t]+$/, '');
  const after = text.slice(span.end).replace(/^[ \t]*,?[ \t]*/, '');
  const gap = before.endsWith(',') && /^[^\s,]/.test(after) ? ' ' : '';
  // the blank line that separated it goes too
  return `${before}${gap}${after}`.replace(/\n{3,}/g, '\n\n').trim();
}

// puts /o lines around the lines of a block that's already in the prompt
export function withOverlayAround(text: string, startLine: number, endLine: number, name: string) {
  const lines = text.split('\n');
  lines[endLine] = `${lines[endLine].trimEnd()} ${OVERLAY}`;
  lines.splice(startLine, 0, `${OVERLAY} ${name}`);
  return lines.join('\n');
}

// takes off the /o lines of the overlays that match, keeping their content
export function unwrapOverlays(text: string, matches: (span: OverlaySpan) => boolean) {
  const cuts = overlaySpans(text)
    .filter(matches)
    .flatMap((span) => [[span.start, span.nameEnd], ...(span.closed ? [[span.bodyEnd, span.end]] : [])])
    .toSorted((first, second) => second[0] - first[0]);
  return cuts
    .reduce((result, [start, end]) => result.slice(0, start) + result.slice(end), text)
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
