import { describe, expect, test } from 'vitest';
import { blockEnds, highlightLines, parsePrompt } from '$lib/prompt';

type Range = { start: number; end: number };

// every piece of the highlighted text with how it's drawn, tags trimmed so they're easy to compare
function pieces(text: string, saved: Record<string, string[]> = {}, filled: Range[] = []) {
  const savedTags = new Map(Object.entries(saved).map(([name, tags]) => [name, new Set(tags)]));
  return highlightLines(text, parsePrompt(text), savedTags, filled)
    .flat()
    .flatMap(({ segment, parts }) =>
      parts
        .filter(({ piece }) => piece.trim() && piece !== ',')
        .map(({ piece, ghost }) => {
          const { kind, disabled, weight, emphasised, characterNumber } = segment;
          return { piece: piece.trim(), ghost, kind, disabled, weight, emphasised, characterNumber };
        }),
    );
}

const ghosted = (text: string, saved: Record<string, string[]> = {}, filled: Range[] = []) =>
  pieces(text, saved, filled)
    .filter((piece) => piece.ghost)
    .map((piece) => piece.piece);

// where some text is, as the range a filled character's tags take up
const rangeOf = (text: string, part: string): Range => ({ start: text.indexOf(part), end: text.indexOf(part) + part.length });

// a template's copy with a character filled into its <char>, closed partway through the character's line
const FILLED_TEMPLATE = [
  '1girl, explicit',
  '',
  '<lora:anima-turbo-lora-v0.2:1>',
  '',
  '/o t',
  'solo, looking at viewer, explicit,',
  'uncensored,',
  '',
  '/c girl, manhattan cafe (umamusume), /x striped thighhighs /o from behind',
].join('\n');

describe('kinds', () => {
  test("a character's markers and tags share its number, which colours them", () => {
    const numbered = pieces('indoors\n/c girl /x sitting\n/u standing\n/c boy\nsmile').map((piece) => [piece.piece, piece.characterNumber]);
    expect(numbered).toEqual([
      ['indoors', null],
      ['/c', 0],
      ['girl', 0],
      ['/x', 0],
      ['sitting', 0],
      ['/u', 0],
      ['standing', 0],
      ['/c', 1],
      ['boy', 1],
      ['smile', null],
    ]);
  });

  test("an overlay marker on a character's line isn't the character's", () => {
    const numbered = pieces('/c girl /o from behind').map((piece) => [piece.piece, piece.characterNumber]);
    expect(numbered).toEqual([
      ['/c', 0],
      ['girl', 0],
      ['/o', null],
      ['from behind', 0],
    ]);
  });

  test('tags outside a character have no number', () => {
    expect(pieces('indoors /u blurry').map((piece) => [piece.piece, piece.characterNumber])).toEqual([
      ['indoors', null],
      ['/u', null],
      ['blurry', null],
    ]);
  });

  test('markers next to commas are markers', () => {
    const kinds = pieces('indoors,/c girl, long hair,/x, sitting').map((piece) => [piece.piece, piece.kind]);
    expect(kinds).toContainEqual(['/x', 'marker']);
    expect(kinds).toContainEqual(['/c', 'marker']);
    expect(kinds).toContainEqual(['indoors', 'text']);
  });

  test('a LoRA tag is one piece of its own kind', () => {
    expect(pieces('indoors, <lora:anima turbo:0.8>, smile').map((piece) => [piece.piece, piece.kind])).toEqual([
      ['indoors', 'text'],
      ['<lora:anima turbo:0.8>', 'lora'],
      ['smile', 'text'],
    ]);
  });

  test('an overlay opening is a marker with its name, a closing /o is a marker on its own', () => {
    const kinds = pieces('/o t\nsolo /o from behind').map((piece) => [piece.piece, piece.kind]);
    expect(kinds).toEqual([
      ['/o t', 'marker'],
      ['solo', 'text'],
      ['/o', 'marker'],
      ['from behind', 'text'],
    ]);
  });
});

describe('disabled text', () => {
  test('// disables the rest of the line', () => {
    const disabled = pieces('a, //b, c\nd').map((piece) => [piece.piece, piece.disabled]);
    expect(disabled).toEqual([
      ['a', false],
      ['//', true],
      ['b', true],
      ['c', true],
      ['d', false],
    ]);
  });

  test('a lone / ends it in a base block', () => {
    const disabled = pieces('//a / b').map((piece) => [piece.piece, piece.disabled]);
    expect(disabled).toContainEqual(['a', true]);
    expect(disabled).toContainEqual(['b', false]);
  });

  test('a lone / ends it in a character block', () => {
    const disabled = pieces('/c girl, //sitting / smile').map((piece) => [piece.piece, piece.disabled]);
    expect(disabled).toContainEqual(['sitting', true]);
    expect(disabled).toContainEqual(['smile', false]);
  });

  test('it ends with the character', () => {
    const disabled = pieces('/c girl, //sitting\nindoors').map((piece) => [piece.piece, piece.disabled]);
    expect(disabled).toContainEqual(['sitting', true]);
    expect(disabled).toContainEqual(['indoors', false]);
  });
});

describe('weights', () => {
  test('brackets and numbers weight the tags inside them', () => {
    const weights = pieces('{a}, [b], 1.5::c::, d')
      .filter((piece) => piece.kind === 'text')
      .map((piece) => [piece.piece, Number(piece.weight.toFixed(3)), piece.emphasised]);
    expect(weights).toEqual([
      ['a', 1.05, true],
      ['b', Number((1 / 1.05).toFixed(3)), true],
      ['c', 1.5, true],
      ['d', 1, false],
    ]);
  });

  test("a weight of 1 written out is still emphasised, so it's drawn as weighted", () => {
    const [tag] = pieces('1::a::').filter((piece) => piece.kind === 'text');
    expect([tag.weight, tag.emphasised]).toEqual([1, true]);
  });
});

describe('greyed out tags', () => {
  const saved = { t: ['solo', 'looking at viewer', 'explicit', 'uncensored', 'striped thighhighs'] };

  test("an overlay's saved tags and its filled character are greyed out, nothing outside it", () => {
    const filled = [rangeOf(FILLED_TEMPLATE, 'girl, manhattan cafe (umamusume)')];
    expect(ghosted(FILLED_TEMPLATE, saved, filled)).toEqual([
      'solo',
      'looking at viewer',
      'explicit',
      'uncensored',
      'girl',
      'manhattan cafe (umamusume)',
      'striped thighhighs',
    ]);
  });

  test("a tag added to an overlay's copy isn't greyed out", () => {
    const text = '/o t\nsolo, smile /o';
    expect(ghosted(text, saved)).toEqual(['solo']);
  });

  test('a saved tag outside its overlay is not greyed out', () => {
    expect(ghosted('solo\n/o t\nsolo /o', saved).length).toBe(1);
    expect(pieces('solo\n/o t\nsolo /o', saved)[0].ghost).toBe(false);
  });

  test('weight syntax around a saved tag still finds it', () => {
    expect(ghosted('/o t\n{solo}, 1.2::uncensored:: /o', saved)).toEqual(['solo', 'uncensored']);
  });

  test("a line of only spaces doesn't move where the filled character is", () => {
    const text = '   \n/c girl, manhattan cafe (umamusume)';
    expect(ghosted(text, {}, [rangeOf(text, 'girl, manhattan cafe (umamusume)')])).toEqual(['girl', 'manhattan cafe (umamusume)']);
  });
});

describe('ghost end markers', () => {
  // each line's ghost markers, written out like they're drawn
  const ends = (text: string) => blockEnds(text, parsePrompt(text)).map((line) => line.map((end) => `${end.marker}${end.characterNumber ?? ''}`).join(' '));

  test("a character's /c shows where its line ends", () => {
    expect(ends('indoors\n/c girl, smile\nsitting')).toEqual(['', '/c0', '']);
  });

  test('a character carried on by /x or /u lines ends after the last of them', () => {
    expect(ends('/c girl\n/x sitting\n/u bad hands\nindoors')).toEqual(['', '', '/c0', '']);
  });

  test('two characters on a line only show the second one ending', () => {
    expect(ends('/c girl /c boy')).toEqual(['/c1']);
  });

  test('an unclosed overlay shows a /o where it ends, after a character ending there', () => {
    expect(ends('/o Miku\n/c girl, miku\n\nindoors\n\n/o Room\nsmile')).toEqual(['', '/c0', '', '/o', '', '', '/o']);
  });

  test('a closed overlay, or one with nothing in it yet, gets none', () => {
    expect(ends('/o Pose\nsitting /o\n/o Room')).toEqual(['', '', '']);
  });
});
