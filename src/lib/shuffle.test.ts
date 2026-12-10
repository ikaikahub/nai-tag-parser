import { describe, expect, test } from 'vitest';
import { shuffleTags } from '$lib/prompt';
import type { TagCategory } from '$lib/tagSuggestions';

const general = (...tags: string[]) => new Map<string, TagCategory>(tags.map((tag) => [tag, 'tag']));
// always swaps with the first place, so the order is reversed predictably
const firstPlace = () => 0;

describe('shuffling tags', () => {
  test('general tags move within their own line, others keep their places', () => {
    const categories = new Map<string, TagCategory>([...general('1girl', 'smile', 'long hair', 'sitting', 'indoors'), ['hatsune miku', 'character']]);
    const shuffled = shuffleTags('1girl, smile, hatsune miku, long hair\nsitting, indoors', categories, firstPlace);
    expect(shuffled).toBe('1girl, long hair, hatsune miku, smile\nindoors, sitting');
  });

  test("a tag doesn't swap with one of another weight or past a marker", () => {
    const categories = general('a', 'b', 'c', 'd', 'e', 'f');
    expect(shuffleTags('a, b, 1.2::c, d, e::, f', categories, firstPlace)).toBe('b, f, 1.2::c, d, e::, a');
    expect(shuffleTags('/c girl, a, b, /x c, d, e', categories, firstPlace)).toBe('/c girl, b, a, /x c, e, d');
  });

  test("words Danbooru doesn't know and disabled text stay as they are", () => {
    const categories = general('a', 'b', 'c');
    expect(shuffleTags('a woman on a pier, a, b, // c, a', categories, firstPlace)).toBe('a woman on a pier, b, a, // c, a');
  });
});
