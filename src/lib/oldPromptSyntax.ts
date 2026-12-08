import { CHARACTER, CONTINUES_CHARACTER, OVERLAY } from '$lib/promptMarkers';

// before a character ran to the end of its line, it opened with /char and closed with /c, over as many lines as it liked
const OLD_START = /(?<=^|[\s,])\/char(?=[\s,/]|$)/g;
const OLD_END = /(?<=^|[\s,])\/c(?=[\s,]|$)/;
// the /o markers right after a /c closed overlays the character was in
const CLOSING_OVERLAYS = new RegExp(`^(?:\\s*${OVERLAY}(?=[\\s,]|$))+`);

// rewrites each /char ... /c as a /c line. its lines are joined, except the ones starting with /x or /u, which carry on
// a character. what came after the /c, other than overlays closing, goes on the next line
export function fromOldSyntax(text: string) {
  if (!OLD_START.test(text)) return text;
  OLD_START.lastIndex = 0;
  let result = '';
  let read = 0;
  for (const start of text.matchAll(OLD_START)) {
    if (start.index < read) continue;
    result += text.slice(read, start.index);
    const bodyStart = start.index + start[0].length;
    const end = text.slice(bodyStart).search(OLD_END);
    const bodyEnd = end === -1 ? text.length : bodyStart + end;
    const body = text
      .slice(bodyStart, bodyEnd)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .reduce((joined, line) => {
        if (!joined) return line;
        if (CONTINUES_CHARACTER.test(line)) return `${joined}\n${line}`;
        return `${joined}${joined.endsWith(',') ? ' ' : ', '}${line}`;
      }, '');
    result += [CHARACTER, body].filter(Boolean).join(' ');
    if (end === -1) {
      read = text.length;
      break;
    }
    // the rest of the /c's line, which can hold the next /char too
    const afterEnd = bodyEnd + 2;
    const lineEnd = text.indexOf('\n', afterEnd);
    const rest = text.slice(afterEnd, lineEnd === -1 ? text.length : lineEnd);
    const closes = rest.match(CLOSING_OVERLAYS)?.[0] ?? '';
    result += closes;
    read = afterEnd + closes.length;
    const gap = rest.slice(closes.length).match(/^\s*,?\s*/)![0];
    if (rest.slice(closes.length + gap.length)) {
      result += '\n';
      read += gap.length;
    }
  }
  return result + text.slice(read);
}
