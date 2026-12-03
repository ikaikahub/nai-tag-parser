import { tagKey } from '$lib/tags';

// an overlay in a prompt runs from /o Name to the /o that closes it, and can hold others. one that isn't closed
// runs to a blank line, the next /o Name or a /c starting the next character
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

const OVERLAY_TOKEN = /(?<=^|[\s,])\/o(?=[\s,]|$)/g;

export function overlayTokens(line: string): OverlayToken[] {
  if (!line.includes('/o')) return [];
  const starts = [...line.matchAll(OVERLAY_TOKEN)].map((match) => match.index);
  return starts.map((start, index) => {
    const rest = line.slice(start + 2, starts[index + 1] ?? line.length);
    const name = rest.trim();
    if (!name || name.startsWith(',')) return { start, end: start + 2, name: null, nameStart: start + 2 };
    const nameStart = start + 2 + rest.indexOf(name);
    return { start, end: nameStart + name.length, name, nameStart };
  });
}

// every overlay in the text, in the order they open
export function overlaySpans(text: string): OverlaySpan[] {
  if (!text.includes('/o')) return [];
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
    const lines = text.slice(span.nameEnd).split('\n');
    let end = span.nameEnd + lines[0].length;
    for (let index = 1; index < lines.length; index++) {
      const line = lines[index];
      const startsNext = overlayTokens(line).some((token) => token.name !== null) || (index > 1 && /^\s*\/c/.test(line));
      if (!line.trim() || startsNext) break;
      end += line.length + 1;
    }
    Object.assign(span, { bodyEnd: end, end });
  }
  return spans;
}

export const innermostSpan = (spans: readonly OverlaySpan[], offset: number) => spans.findLast((span) => span.start <= offset && offset < span.end);

export const spanBody = (text: string, span: OverlaySpan) => text.slice(span.nameEnd, span.bodyEnd).trim();

// a tag without the markers and weight syntax around it
export const bareTag = (piece: string) => piece.replace(/\/\/|\/[cu](?=\s|$)|(?<=^|\s)\/(?=\s|$)|[{}[\]]|-?[\d.]+::|::/g, '').trim();

// the keys of every tag in the text, leaving out the /o lines
export function tagKeys(text: string): string[] {
  const stripped = text.includes('/o')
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
    .map((piece) => bareTag(piece.replace(/\/o.*$/, '')))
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

const closed = (name: string, body: string) => `/o ${name}\n${body.trim()} /o`;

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

// puts /o lines around the lines of a block that's already in the prompt, up to the next blank line, /c or /o
export function withOverlayAround(text: string, startLine: number, name: string) {
  const lines = text.split('\n');
  let end = startLine + 1;
  while (end < lines.length && lines[end].trim() && !/^\s*\/(c|o)/.test(lines[end])) end++;
  lines[end - 1] = `${lines[end - 1].trimEnd()} /o`;
  lines.splice(startLine, 0, `/o ${name}`);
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

// what to insert after a /o Name was typed: its tags go under it when there's nothing there. a name that starts
// another one's waits for Enter, so typing the longer one isn't filled early. null when nothing should change
export function overlayFill(previous: string, next: string, caret: number, overlays: readonly { readonly name: string; readonly body: string }[]) {
  if (!next.includes('/o')) return null;
  const lineStart = next.lastIndexOf('\n', caret - 1) + 1;
  const pressedEnter = next.length === previous.length + 1 && next[caret - 1] === '\n';
  const span = overlaySpans(next).find((each) =>
    pressedEnter ? each.nameEnd === caret - 1 : each.start >= lineStart && each.nameEnd === caret,
  );
  const overlay = span && overlays.find((each) => each.name === span.name);
  if (!span || !overlay) return null;
  if (!pressedEnter && overlays.some((each) => each !== overlay && each.name.startsWith(overlay.name))) return null;

  const after = next.slice(pressedEnter ? caret : span.nameEnd);
  const closesAlready = /^\s*\/o(?!\s*[^\s,/])/.test(after);
  // the line the tags would go on, and the one after it, are empty or the next overlay starts there
  const nothingUnder = /^[ \t]*($|\n[ \t]*($|\n|\/o\s+\S))/.test(after);
  if (!nothingUnder && !closesAlready) return null;

  const body = closesAlready ? overlay.body.trim() : `${overlay.body.trim()} /o`;
  // after Enter the caret is already on the new line
  return { start: caret, end: caret, insert: pressedEnter ? body : `\n${body}` };
}
