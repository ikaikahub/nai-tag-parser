import { describe, expect, test } from 'vitest';
import { animaLookupTags, buildAnimaPrompt, buildTypedPrompt } from '$lib/prompt';
import { tagKey } from '$lib/tags';
import type { TagCategory } from '$lib/tagSuggestions';

// the prompt ComfyUI gets, with Danbooru's categories for the tags that need them
const positive = (text: string, categories: Record<string, TagCategory> = {}, quality = '') =>
  buildAnimaPrompt(text, quality, '', new Map(Object.entries(categories))).positive;

describe('order', () => {
  test('the first line goes quality, count, character, series, artist, general', () => {
    const categories: Record<string, TagCategory> = { 'hatsune miku': 'character', vocaloid: 'copyright' };
    expect(positive('smile, @wlop, vocaloid, hatsune miku, 1girl, masterpiece', categories)).toBe(
      'masterpiece, 1girl, hatsune miku, vocaloid, @wlop, smile',
    );
  });

  test("each group keeps the order it's written in", () => {
    expect(positive('sitting, smile, 2girls, 1boy')).toBe('2girls, 1boy, sitting, smile');
  });

  test('the quality preset goes first with the quality tags', () => {
    expect(positive('smile, masterpiece', {}, 'best quality, newest')).toBe('best quality, newest, masterpiece, smile');
  });

  test('a (series) tag is a series without being looked up', () => {
    expect(positive('smile, umamusume (series)')).toBe('umamusume \\(series\\), smile');
  });

  test('meta and rating tags count as quality', () => {
    expect(positive('smile, highres', { highres: 'meta' })).toBe('highres, smile');
  });
});

describe('lines', () => {
  test("a later line's general tags stay on it, the rest move up", () => {
    expect(positive('smile\n@wlop, sitting')).toBe('@wlop, smile\nsitting');
  });

  test('a line emptied by moving its tags up goes', () => {
    expect(positive('smile\n@wlop\nsitting')).toBe('@wlop, smile\nsitting');
  });

  test('a typed blank line stays', () => {
    expect(positive('smile\n\nsitting')).toBe('smile\n\nsitting');
  });

  test('a comma ending a line is kept', () => {
    expect(positive('smile,\nsitting,')).toBe('smile,\nsitting,');
  });
});

describe('tags', () => {
  test('a tag written again stays', () => {
    expect(positive('smile, sitting, smile, {sitting}')).toBe('smile, sitting, smile, (sitting:1.05)');
  });

  test("a later line's tag already in the first line stays where it was typed", () => {
    expect(positive('1girl, explicit\nsolo, explicit,\n@wlop, @wlop')).toBe('explicit, 1girl, @wlop\nsolo, explicit,\n@wlop');
  });

  test("NovelAI's weights become ComfyUI's", () => {
    expect(positive('{smile}, [sad], 1.5::happy::, 0.5::a, b::, c')).toBe('(smile:1.05), (sad:0.95), (happy:1.5), (a:0.5), (b:0.5), c');
  });

  test('a weighted tag still goes in its group', () => {
    expect(positive('smile, {masterpiece}')).toBe('(masterpiece:1.05), smile');
  });

  test('literal brackets are escaped', () => {
    expect(positive('hatsune miku (cosplay)')).toBe('hatsune miku \\(cosplay\\)');
  });

  test('artist: becomes @', () => {
    expect(positive('smile, artist:wlop')).toBe('@wlop, smile');
  });

  test('a rating becomes the safety tag', () => {
    expect(positive('smile, rating:explicit')).toBe('explicit, smile');
    expect(positive('smile, rating:general')).toBe('safe, smile');
  });

  test("LoRA tags and disabled tags aren't sent", () => {
    expect(positive('smile, <lora:anima-turbo-lora-v0.2:1>, sitting, //sad')).toBe('smile, sitting');
  });
});

describe('characters', () => {
  const categories: Record<string, TagCategory> = { 'hatsune miku': 'character' };

  test("a named character's name joins the first line and the rest of its tags go under it", () => {
    expect(positive('1girl, indoors\n/c girl, hatsune miku, long hair', categories)).toBe('1girl, hatsune miku, indoors\n\nhatsune miku: long hair');
  });

  test("a character's name already in the first line isn't added again", () => {
    expect(positive('1girl, hatsune miku\n/c girl, hatsune miku, long hair', categories)).toBe('1girl, hatsune miku\n\nhatsune miku: long hair');
  });

  test('a character with only a name gets no line of its own', () => {
    expect(positive('1girl\n/c girl, hatsune miku', categories)).toBe('1girl, hatsune miku');
  });

  test('original characters are numbered and set apart with a blank line', () => {
    expect(positive('2girls\n/c girl, long hair\n/c girl, short hair')).toBe('2girls\n\ncharacter 1: long hair\n\ncharacter 2: short hair');
  });

  test("a tag matching the character's overlay is its name", () => {
    expect(positive('1girl\n/o Miku\n/c girl, miku, long hair /o')).toBe('1girl, miku\n\nmiku: long hair');
  });

  test("a name Danbooru has as an artist is the character's name when it isn't written as one", () => {
    expect(positive('1girl\n/c girl, sunna, long hair', { sunna: 'artist' })).toBe('1girl, sunna\n\nsunna: long hair');
  });

  test("a character's extras go with it, from the lines that carry it on too", () => {
    expect(positive('1girl\n/c girl, hatsune miku, long hair /x sitting\n/x smile\nindoors', categories)).toBe(
      '1girl, hatsune miku\n\nindoors\n\nhatsune miku: long hair, sitting, smile',
    );
  });

  test('the filled template from the prompt box', () => {
    const text = [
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
    const { positive: built, negative } = buildAnimaPrompt(text, '', '', new Map([['manhattan cafe (umamusume)', 'character']]));
    expect(built).toBe(
      [
        'explicit, 1girl, manhattan cafe \\(umamusume\\)',
        '',
        'solo, looking at viewer, explicit,',
        'uncensored,',
        '',
        'manhattan cafe \\(umamusume\\): striped thighhighs, from behind',
      ].join('\n'),
    );
    expect(negative).toBe('');
  });
});

describe('looking tags up on Danbooru', () => {
  test("only the tags whose group can't be told from how they're written are looked up", () => {
    expect(
      animaLookupTags('masterpiece, year 2024, 1girl, 2boys, @wlop, artist:sunna, umamusume (series), vocaloid, hatsune miku, smile'),
    ).toEqual(['vocaloid', 'hatsune miku', 'smile']);
  });

  test("weights come off, and LoRA, disabled and undesired tags aren't looked up", () => {
    expect(animaLookupTags('{smile}, 1.2::sitting::, <lora:anima-turbo-lora-v0.2:1>, //sad /u blurry')).toEqual(['smile', 'sitting']);
  });

  test("a character block's tags are looked up too", () => {
    expect(animaLookupTags('indoors\n/c girl, hatsune miku /x sitting /u bad hands')).toEqual(['indoors', 'girl', 'hatsune miku', 'sitting']);
  });

  // what tagCategories gives back: every tag asked for, by its key, general when Danbooru doesn't know it
  const lookUp = (tags: readonly string[], known: Record<string, TagCategory>) =>
    new Map(tags.map((tag) => [tagKey(tag), known[tagKey(tag)] ?? ('tag' as TagCategory)]));

  test.each([
    ['with a weight', 'smile, {hatsune miku}, vocaloid', '(hatsune miku:1.05), vocaloid, smile'],
    ['written with underscores', 'smile, Hatsune_Miku, vocaloid', 'Hatsune_Miku, vocaloid, smile'],
    ['with brackets in its name', 'smile, manhattan cafe (umamusume)', 'manhattan cafe \\(umamusume\\), smile'],
  ])('what the lookup finds rearranges the prompt, a tag %s too', (_, text, expected) => {
    const known: Record<string, TagCategory> = { 'hatsune miku': 'character', vocaloid: 'copyright', 'manhattan cafe (umamusume)': 'character' };
    expect(buildAnimaPrompt(text, '', '', lookUp(animaLookupTags(text), known)).positive).toBe(expected);
  });
});

describe('undesired', () => {
  test("the preset, the base prompt's and each character's undesired tags join up", () => {
    const { negative } = buildAnimaPrompt('smile /u blurry\n/c girl, long hair /u bad hands /x sitting /u standing', '', 'lowres');
    expect(negative).toBe('lowres, blurry, bad hands\nstanding');
  });

  test('weights in the undesired tags become ComfyUI ones too', () => {
    expect(buildAnimaPrompt('smile /u {blurry}', '', '').negative).toBe('(blurry:1.05)');
  });
});

describe('sent as typed', () => {
  test('lines stay in order and the quality goes last', () => {
    const text = '@film_photo @sfw A woman dressed as Katara, sitting on a pier\n@2005 score_5';
    expect(buildTypedPrompt(text, 'score_8', '').positive).toBe(`${text}, score_8`);
  });

  test('weights, disabled lines and undesired content still work', () => {
    const built = buildTypedPrompt('{smiling} woman\n//sad\n/u blurry', '', 'lowres');
    expect(built).toEqual({ positive: '(smiling:1.05) woman', negative: 'lowres, blurry' });
  });
});
