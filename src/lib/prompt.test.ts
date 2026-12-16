import { describe, expect, test } from 'vitest';
import { buildAnimaPrompt, buildPrompt, parsePrompt, withPromptLoras } from '$lib/prompt';
import { fromOldSyntax, fromPlaceholderTemplate } from '$lib/oldPromptSyntax';
import { characterHeaders, overlaySpans, renameSpans, spanBody, tagKeys, withoutOverlay } from '$lib/overlayText';
import { parseTags } from '$lib/tags';

// an overlay's copy in the prompt with a character in it, closed partway through the character's line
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

const characterBlocks = (text: string) => parsePrompt(text).blocks.filter((block) => block.character);
const trimmed = (tags: string) => tags.replace(/\s+/g, ' ').trim();
// a block's tags, each on its own
const tagsOf = (text: string) => parseTags(text);

describe('overlay spans', () => {
  test('a /o after tags closes the overlay', () => {
    const spans = overlaySpans(FILLED_TEMPLATE);
    expect(spans.map((span) => span.name)).toEqual(['t']);
    expect(spans[0].closed).toBe(true);
    expect(spanBody(FILLED_TEMPLATE, spans[0])).toContain('/x striped thighhighs');
    expect(spanBody(FILLED_TEMPLATE, spans[0])).not.toContain('from behind');
  });

  test("the tags after a closing /o on a character's line are still the character's, and stay apart", () => {
    const [block] = characterBlocks(FILLED_TEMPLATE);
    expect(tagsOf(block.extrasPositive)).toEqual(['striped thighhighs', 'from behind']);
  });

  test('a /o starting its line opens one', () => {
    const text = 'indoors\n/o Pose\nsitting, smile /o';
    expect(overlaySpans(text).map((span) => [span.name, span.closed])).toEqual([['Pose', true]]);
  });

  test('an overlay that is never closed runs to the end of the prompt', () => {
    const text = '/o Pose\nsitting\n\n/c girl\nsmile\n\n';
    const [span] = overlaySpans(text);
    expect(span.closed).toBe(false);
    expect(spanBody(text, span)).toBe('sitting\n\n/c girl\nsmile');
    expect(span.end).toBe(text.trimEnd().length);
  });

  test('an overlay that is never closed stops where the next one opens', () => {
    const text = '/o Pose\nsitting\n\n/o Room\nindoors /o\nsmile';
    expect(overlaySpans(text).map((span) => [span.name, spanBody(text, span), span.closed])).toEqual([
      ['Pose', 'sitting', false],
      ['Room', 'indoors', true],
    ]);
  });

  test('unticking one that is never closed takes out everything it runs over', () => {
    expect(withoutOverlay('indoors\n\n/o Pose\nsitting\n\nsmile', 'Pose')).toBe('indoors');
  });

  test("a template's copy has its extras as its own tags", () => {
    const [span] = overlaySpans(FILLED_TEMPLATE);
    expect(tagKeys(spanBody(FILLED_TEMPLATE, span))).toContain('striped thighhighs');
  });
});

describe('characters', () => {
  test('/c runs to the end of its line', () => {
    const blocks = parsePrompt('/c girl, long hair\nindoors').blocks;
    expect(blocks.map((block) => [block.character, trimmed(block.positive)])).toEqual([
      [true, 'girl, long hair'],
      [false, 'indoors'],
    ]);
  });

  test('a line starting with /x or /u carries the character on', () => {
    const blocks = parsePrompt('/c girl, long hair\n/x sitting\n/u bad hands\nindoors').blocks;
    expect(blocks.map((block) => block.character)).toEqual([true, false]);
    expect(trimmed(blocks[0].ownPositive)).toBe('girl, long hair');
    expect(trimmed(blocks[0].extrasPositive)).toBe('sitting');
    expect(trimmed(blocks[0].extrasUndesired)).toBe('bad hands');
    expect(trimmed(blocks[1].positive)).toBe('indoors');
  });

  test('a /c on the same line starts the next character', () => {
    expect(characterBlocks('/c girl, miku /c boy, len').map((block) => trimmed(block.positive))).toEqual(['girl, miku', 'boy, len']);
  });

  test('tags before a /c on its line are the base prompt', () => {
    const blocks = parsePrompt('indoors, /c girl').blocks;
    expect(blocks.map((block) => [block.character, trimmed(block.positive)])).toEqual([
      [false, 'indoors,'],
      [true, 'girl'],
    ]);
  });

  test("a disabled /c doesn't start a character", () => {
    const blocks = parsePrompt('indoors //smile /c girl').blocks;
    expect(blocks.map((block) => [block.character, trimmed(block.positive)])).toEqual([[false, 'indoors']]);
  });

  test('disabled text in a character ends with it', () => {
    const blocks = parsePrompt('/c girl, //long hair\nindoors').blocks;
    expect(blocks.map((block) => trimmed(block.positive))).toEqual(['girl,', 'indoors']);
  });

  test("a word starting with /c isn't a marker", () => {
    expect(parsePrompt('/cat ears').blocks.map((block) => [block.character, trimmed(block.positive)])).toEqual([[false, '/cat ears']]);
  });

  test('an empty /c is kept as an empty character slot and sends nothing', () => {
    const blocks = parsePrompt('indoors\n/c').blocks;
    expect(blocks.map((block) => [block.character, block.emptyCharacterSlot])).toEqual([
      [false, false],
      [true, true],
    ]);
    expect(buildPrompt('indoors\n/c').characters).toEqual([]);
    expect(buildAnimaPrompt('indoors\n/c', '', '').positive).toBe('indoors');
  });

  test('/c /c on one line produces two empty character slots', () => {
    const blocks = parsePrompt('/c /c').blocks;
    expect(blocks.map((block) => [block.character, block.emptyCharacterSlot])).toEqual([
      [true, true],
      [true, true],
    ]);
  });

  test('an empty /c with /x keeps extras and stays an empty character slot', () => {
    const [nextLine] = characterBlocks('/c\n/x sitting');
    expect(nextLine.emptyCharacterSlot).toBe(true);
    expect(trimmed(nextLine.extrasPositive)).toBe('sitting');

    const [sameLine] = characterBlocks('/c /x sitting');
    expect(sameLine.emptyCharacterSlot).toBe(true);
    expect(trimmed(sameLine.extrasPositive)).toBe('sitting');
  });

  test('a /co with a /c line under it stays one non-empty character block', () => {
    const blocks = characterBlocks('/co Miku\n/c smiling');
    expect(blocks).toHaveLength(1);
    expect(blocks[0].emptyCharacterSlot).toBe(false);
    expect(blocks[0].characterOverlay).toBe('Miku');
  });
});

describe('character extras', () => {
  test('/x splits the character from its extras', () => {
    const [block] = characterBlocks('/c girl, manhattan cafe (umamusume), /x striped thighhighs');
    expect(trimmed(block.ownPositive)).toBe('girl, manhattan cafe (umamusume),');
    expect(trimmed(block.extrasPositive)).toBe('striped thighhighs');
  });

  test.each([
    ['a comma before it', '/c girl, long hair,/x sitting'],
    ['a comma after it', '/c girl, long hair /x, sitting'],
    ['a line break before it', '/c girl, long hair\n/x sitting'],
  ])('/x with %s', (_, text) => {
    const [block] = characterBlocks(text);
    expect(trimmed(block.ownPositive).replace(/,$/, '')).toBe('girl, long hair');
    expect(trimmed(block.extrasPositive).replace(/^,\s*/, '')).toBe('sitting');
  });

  test('/u before and after /x keep the undesired tags apart', () => {
    const [block] = characterBlocks('/c girl, long hair /u short hair /x sitting /u standing');
    expect(trimmed(block.ownUndesired)).toBe('short hair');
    expect(trimmed(block.extrasPositive)).toBe('sitting');
    expect(trimmed(block.extrasUndesired)).toBe('standing');
  });

  test('the extras still go to the character when generating', () => {
    const { positive } = buildAnimaPrompt('/c long hair /x sitting', '', '');
    expect(positive).toBe('character 1: long hair, sitting');
  });
});

describe('templates', () => {
  test('/t opens a template and a bare /t closes it, apart from the /o inside it', () => {
    const text = '/t Scene\nindoors\n/o Pose\nsitting /o\n/x /t';
    expect(overlaySpans(text).map((span) => [span.marker, span.name, span.closed])).toEqual([
      ['/t', 'Scene', true],
      ['/o', 'Pose', true],
    ]);
    expect(spanBody(text, overlaySpans(text)[0])).toBe('indoors\n/o Pose\nsitting /o\n/x');
  });

  test('a /x with no character before it is a character of its own', () => {
    const blocks = parsePrompt('indoors\n/x sweater').blocks;
    expect(blocks.map((block) => [block.character, block.freeSlot, trimmed(block.positive)])).toEqual([
      [false, false, 'indoors'],
      [true, true, 'sweater'],
    ]);
    expect(buildPrompt('indoors\n/x sweater').characters).toEqual([{ prompt: 'sweater', undesired: '' }]);
  });

  test('an empty /x is still where a character goes, but sends nothing', () => {
    expect(parsePrompt('indoors\n/x').blocks.filter((block) => block.freeSlot)).toHaveLength(1);
    expect(buildPrompt('indoors\n/x').characters).toEqual([]);
  });

  test("a /x after a character's line is still its extras", () => {
    expect(parsePrompt('/c girl\n/x sitting').blocks.map((block) => block.freeSlot)).toEqual([false]);
  });

  test.each([
    ['a character block', '/c <char> /x sitting', '/x sitting'],
    ['an empty character block', 'indoors\n/c <char>', 'indoors\n/x'],
    ["the base prompt's", 'solo, <char>, smile', 'solo, smile'],
    ['a line of only a <char>', '<char>\n/c <char>', '/x'],
  ])("an old template's <char> in %s", (_, text, expected) => {
    expect(fromPlaceholderTemplate(text)).toBe(expected);
  });
});

describe('character overlays', () => {
  test('a /co line starts a character, kept even with nothing typed for it', () => {
    const blocks = parsePrompt('indoors\n/co Miku\n/c\n/x').blocks;
    expect(blocks.map((block) => [block.character, block.characterOverlay])).toEqual([
      [false, null],
      [true, 'Miku'],
    ]);
  });

  test('the /c line under it is the same character, with its typed tags', () => {
    const [block] = characterBlocks('/co Miku\n/c smiling\n/x sitting');
    expect(trimmed(block.ownPositive)).toBe('smiling');
    expect(trimmed(block.extrasPositive)).toBe('sitting');
  });

  test("its name isn't a tag", () => {
    expect(tagKeys('/co Miku\n/c smiling')).toEqual(['smiling']);
  });

  test('a rename follows it like an overlay', () => {
    expect(characterHeaders('/co Miku\n/c').map((header) => header.name)).toEqual(['Miku']);
    expect(renameSpans('/co Miku\n/c', (name) => (name === 'Miku' ? 'Teto' : undefined))).toBe('/co Teto\n/c');
  });
});

describe('converting /char ... /c', () => {
  test.each([
    ['on one line', '/char girl, miku /c', '/c girl, miku'],
    ['over several lines, /x and /u lines kept apart', '/char girl, miku\nlong hair\n/x sitting\nsmile\n/u standing /c', '/c girl, miku, long hair\n/x sitting, smile\n/u standing'],
    ['a line ending in a comma', '/char girl,\nmiku /c', '/c girl, miku'],
    ['with tags before it', 'indoors, /char girl /c', 'indoors, /c girl'],
    ['with overlays closing after it', '/o t\n/char girl, miku /c /o', '/o t\n/c girl, miku /o'],
    ['with tags after it', '/char girl, miku /c /o, from behind', '/c girl, miku /o\nfrom behind'],
    ['two on one line', '/char girl /c /char boy /c', '/c girl\n/c boy'],
    ['without a /c', '/char girl, miku\nlong hair', '/c girl, miku, long hair'],
    ['with lines after it', '/char girl /c\nindoors', '/c girl\nindoors'],
  ])('%s', (_, text, expected) => {
    expect(fromOldSyntax(text)).toBe(expected);
  });

  test('text without /char is left as it is', () => {
    const text = '/c girl, miku /x sitting\nindoors, /cat';
    expect(fromOldSyntax(text)).toBe(text);
  });
});

describe('LoRAs from the dropdown', () => {
  const turbo = { name: 'turbo', strength: 1 };
  const style = { name: 'style', strength: 0.8 };

  test('a new one goes on a line of its own at the end', () => {
    expect(withPromptLoras('1girl, smile\nsitting', [turbo])).toBe('1girl, smile\nsitting\n<lora:turbo:1>');
  });

  test('it joins a last line that only has LoRA tags', () => {
    expect(withPromptLoras('1girl\n<lora:turbo:1>', [turbo, style])).toBe('1girl\n<lora:turbo:1>, <lora:style:0.8>');
  });

  test('an empty prompt gets just the tag', () => {
    expect(withPromptLoras('', [turbo])).toBe('<lora:turbo:1>');
  });

  test('one already written keeps its place and takes the new strength', () => {
    expect(withPromptLoras('<lora:turbo:0.5>, 1girl\nsmile', [{ name: 'turbo', strength: 1 }])).toBe('<lora:turbo:1>, 1girl\nsmile');
  });

  test('one taken out of the dropdown leaves the prompt', () => {
    expect(withPromptLoras('1girl\n<lora:turbo:1>, <lora:style:0.8>', [style])).toBe('1girl\n<lora:style:0.8>');
  });

  test("a disabled one isn't counted, so the dropdown's goes at the end", () => {
    expect(withPromptLoras('1girl, //<lora:turbo:1>', [turbo])).toBe('1girl, //<lora:turbo:1>\n<lora:turbo:1>');
  });
});

describe('disabled lines', () => {
  test('// stops at the end of its line', () => {
    expect(buildPrompt('smile, //sad\nsitting').base).toBe('smile,\nsitting');
  });

  test("a line that's all disabled leaves no gap", () => {
    expect(buildPrompt('smile\n//sad, crying\nsitting').base).toBe('smile\nsitting');
    expect(buildAnimaPrompt('smile\n//sad, crying\nsitting', '', '').positive).toBe('smile\nsitting');
  });

  test("a line with only LoRA tags leaves no gap", () => {
    expect(buildAnimaPrompt('smile\n<lora:turbo:1>\nsitting', '', '').positive).toBe('smile\nsitting');
  });
});
