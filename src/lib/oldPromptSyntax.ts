import { overlayTokens } from '$lib/overlayText';
import { BLOCK_END, CHARACTER_END, CHARACTER_START, DISABLED } from '$lib/promptMarkers';

// before /char, a character block opened with /c and ran to a blank line, a lone /, an /o or the next character's /c
const OLD_CHARACTER = '/c';
const OLD_MARKER_RUN = /^(?:\/\/|\/c|\/u)+/;
const OLD_MARKER = /\/\/|\/c|\/u/g;

// rewrites text written in the old syntax: each opening /c becomes /char and a /c goes where the block ended. text
// that already has a /char is left as it is
export function fromOldSyntax(text: string) {
  if (text.includes(CHARACTER_START) || !text.includes(OLD_CHARACTER)) return text;
  // changes to the text, applied from the end so the offsets stay right
  const edits: { start: number; end: number; insert: string }[] = [];
  let inCharacter = false;
  let hasContent = false;
  let disabled = false;
  // where the character block's last word ends, which is where its /c goes
  let blockEnd = 0;

  const endBlock = () => {
    if (inCharacter) edits.push({ start: blockEnd, end: blockEnd, insert: ` ${CHARACTER_END}` });
    inCharacter = hasContent = disabled = false;
  };

  let lineOffset = 0;
  for (const line of text.split('\n')) {
    const offset = lineOffset;
    lineOffset += line.length + 1;
    if (!line.trim()) {
      endBlock();
      continue;
    }
    const overlayTokenRanges = overlayTokens(line);
    for (const word of line.matchAll(/\S+/g)) {
      const start = offset + word.index;
      const end = start + word[0].length;
      const overlayToken = overlayTokenRanges.find((token) => token.start <= word.index && word.index < token.end);
      if (overlayToken) {
        // an /o ended a character, the base prompt ran on through them
        if (inCharacter) endBlock();
        continue;
      }
      if (word[0] === BLOCK_END) {
        endBlock();
        continue;
      }
      const run = word[0].match(OLD_MARKER_RUN)?.[0] ?? '';
      if (!run || (run !== word[0] && !run.endsWith(DISABLED))) {
        if (!disabled) hasContent = true;
        if (inCharacter) blockEnd = end;
        continue;
      }
      for (const marker of run.matchAll(OLD_MARKER)) {
        const markerStart = start + marker.index;
        const markerEnd = markerStart + marker[0].length;
        if (marker[0] === OLD_CHARACTER) {
          // a /c after some content started the next character
          if (!disabled && hasContent) endBlock();
          // one inside a character that has nothing yet did nothing, and would now close it
          edits.push({ start: markerStart, end: markerEnd, insert: inCharacter ? '' : CHARACTER_START });
          inCharacter = true;
        } else if (marker[0] === DISABLED) disabled = true;
      }
      if (inCharacter) blockEnd = end;
    }
  }
  endBlock();

  return edits
    .toSorted((first, second) => second.start - first.start)
    .reduce((result, edit) => result.slice(0, edit.start) + edit.insert + result.slice(edit.end), text);
}
