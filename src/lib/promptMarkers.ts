// the prompt's markers, in one place so the parser, the editor and the highlighting agree on them

// disables the rest of the line's block, up to a blank line, a lone / or the character block's end
export const DISABLED = '//';
// a character block opens with /char and closes with /c. only /c ends it
export const CHARACTER_START = '/char';
export const CHARACTER_END = '/c';
// starts the undesired part of a block, in a character block of its own part or of its extras
export const UNDESIRED = '/u';
// in a character block, starts the extras: tags that go with whoever is in the block, like a template's pose, rather
// than being part of the character
export const EXTRAS = '/x';
// a lone / ends a base block, so the rest of the line starts a new one
export const BLOCK_END = '/';
// /o Name opens an overlay's content and a bare /o closes it
export const OVERLAY = '/o';

// the longer marker first, so /char isn't read as /c followed by har
const MARKERS = [DISABLED, CHARACTER_START, CHARACTER_END, UNDESIRED, EXTRAS] as const;
const MARKER_SOURCE = MARKERS.join('|');

export const MARKER = new RegExp(MARKER_SOURCE, 'g');
// a word made of markers only, like /char//
export const MARKER_RUN = new RegExp(`^(?:${MARKER_SOURCE})+`);
// a marker standing on its own between spaces, commas or the line's ends
export const STANDALONE_MARKER = new RegExp(`(?<=^|[\\s,])(?:${MARKER_SOURCE}|${BLOCK_END})(?=[\\s,]|$)`, 'g');
