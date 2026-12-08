// the prompt's markers, in one place so the parser, the editor and the highlighting agree on them

// disables the rest of the line, or up to a lone /
export const DISABLED = '//';
// /c starts a character, which runs to the end of its line. a next line starting with /x or /u is still part of it
export const CHARACTER = '/c';
// starts the undesired part of a block, in a character block of its own part or of its extras
export const UNDESIRED = '/u';
// in a character block, starts the extras: tags that go with whoever is in the block, like a template's pose, rather
// than being part of the character
export const EXTRAS = '/x';
// a lone / ends a base block, so the rest of the line starts a new one
export const BLOCK_END = '/';
// /o Name opens an overlay's content and a bare /o closes it. without one it runs to the next /o Name or the end
export const OVERLAY = '/o';
// /t Name opens a template's content and a bare /t closes it, the same way
export const TEMPLATE = '/t';
// /co Name on a line of its own is a character overlay. its saved tags aren't written out, they go in when it's sent
export const CHARACTER_OVERLAY = '/co';

const MARKERS = [DISABLED, CHARACTER, UNDESIRED, EXTRAS] as const;
const MARKER_SOURCE = MARKERS.join('|');

export const MARKER = new RegExp(MARKER_SOURCE, 'g');
// a word made of markers only, like /c//
export const MARKER_RUN = new RegExp(`^(?:${MARKER_SOURCE})+`);
// a line that carries on the character above it
export const CONTINUES_CHARACTER = new RegExp(`^\\s*(?:${EXTRAS}|${UNDESIRED})(?=[\\s,]|$)`);
// a line that carries on a /co line, which can also be the /c line its typed tags go on
export const CONTINUES_CHARACTER_OVERLAY = new RegExp(`^\\s*(?:${CHARACTER}|${EXTRAS}|${UNDESIRED})(?=[\\s,]|$)`);
// a marker standing on its own between spaces, commas or the line's ends
export const STANDALONE_MARKER = new RegExp(`(?<=^|[\\s,])(?:${MARKER_SOURCE}|${BLOCK_END})(?=[\\s,]|$)`, 'g');
