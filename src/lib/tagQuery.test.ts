import { describe, expect, test } from 'vitest';
import { getTagQuery } from '$lib/tagQuery';

// the query at the | in the text
const queryAt = (marked: string) => getTagQuery(marked.replace('|', ''), marked.indexOf('|'));

describe('the tag being completed', () => {
  test('the whole tag when the caret is at its end', () => {
    expect(queryAt('smile, hatsune mi|, sitting')).toEqual({ query: 'hatsune mi', start: 7, end: 17, beforeRest: false });
  });

  test('only what comes before the caret when more of the tag follows it', () => {
    expect(queryAt('/c smi|Hatsune miku')).toEqual({ query: 'smi', start: 3, end: 6, beforeRest: true });
  });

  test('the spaces up to the rest of the tag are taken with it', () => {
    expect(queryAt('/c smi| Hatsune miku')).toMatchObject({ query: 'smi', end: 7, beforeRest: true });
  });

  test('weight brackets after the caret are not more of the tag', () => {
    expect(queryAt('{smi|}')).toMatchObject({ query: 'smi', beforeRest: false });
  });

  test('nothing typed before the caret yet gives no query', () => {
    expect(queryAt('/c |Hatsune miku')).toBeNull();
  });
});
