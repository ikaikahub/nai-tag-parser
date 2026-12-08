import { MARKER } from '$lib/promptMarkers';

const TAG_BOUNDARY = /[,\n]/;
const LEADING_EMPHASIS = /^([{}\[\]]+|(?:-?\d*\.?\d+)?::)+/;
const TRAILING_EMPHASIS = /([{}\[\]]+|::)+$/;

export type TagQuery = {
  query: string;
  start: number;
  end: number;
  // more of the tag follows the caret, so a completion goes in front of it rather than replacing it
  beforeRest: boolean;
};

function cleanTagQuery(text: string, start: number, end: number): Omit<TagQuery, 'beforeRest'> | null {
  // markers can sit mid-chunk like "/c girl /u bad", only the text after the last one is the tag
  const lastMarker = [...text.slice(start, end).matchAll(MARKER)].at(-1);
  if (lastMarker) start += lastMarker.index + lastMarker[0].length;

  const raw = text.slice(start, end);
  const leadingWhitespace = raw.match(/^\s*/)?.[0].length ?? 0;
  const contentEnd = raw.length - (raw.match(/\s*$/)?.[0].length ?? 0);
  let queryStart = start + leadingWhitespace;
  let queryEnd = start + contentEnd;
  let query = text.slice(queryStart, queryEnd);

  const leadingEmphasis = query.match(LEADING_EMPHASIS)?.[0].length ?? 0;
  queryStart += leadingEmphasis;
  query = text.slice(queryStart, queryEnd);

  const trailingEmphasis = query.match(TRAILING_EMPHASIS)?.[0].length ?? 0;
  queryEnd -= trailingEmphasis;
  query = text.slice(queryStart, queryEnd).trimStart();
  queryStart = queryEnd - query.length;

  if (query.length < 2) return null;

  return { query, start: queryStart, end: queryEnd };
}

// the tag up to the caret. with more of it after the caret, like typing a new tag in front of one, only what's before
// the caret is looked up
export function getTagQuery(text: string, cursor: number): TagQuery | null {
  let start = cursor;
  while (start > 0 && !TAG_BOUNDARY.test(text[start - 1])) start--;

  let end = cursor;
  while (end < text.length && !TAG_BOUNDARY.test(text[end])) end++;
  // a marker after the cursor starts the next tag
  const markerAfter = text.slice(cursor, end).search(MARKER);
  if (markerAfter !== -1) end = cursor + markerAfter;

  const whole = cleanTagQuery(text, start, end);
  if (!whole || cursor >= whole.end) return whole && { ...whole, beforeRest: false };
  const beforeCaret = cleanTagQuery(text, start, cursor);
  // the spaces up to the rest go too, the completion brings its own after its comma
  const spaces = text.slice(cursor).match(/^[ \t]*/)![0].length;
  return beforeCaret && { ...beforeCaret, end: cursor + spaces, beforeRest: true };
}

export function getLastCompletedTag(text: string, cursor: number): string | null {
  const before = text.slice(0, cursor);
  if (!before.includes(',')) return null;

  let end = cursor;
  while (end > 0 && !TAG_BOUNDARY.test(text[end - 1])) end--;
  while (end > 0 && TAG_BOUNDARY.test(text[end - 1])) {
    end--;
    let start = end;
    while (start > 0 && !TAG_BOUNDARY.test(text[start - 1])) start--;
    const tag = cleanTagQuery(text, start, end);
    if (tag) return tag.query;
    end = start;
  }
  return null;
}
