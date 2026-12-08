import { beforeEach, describe, expect, test, vi } from 'vitest';

// the stores live in memory, so nothing touches the app's saved data
vi.mock('$lib/state/persisted.svelte', () => ({ persisted: async (_file: string, defaults: object) => structuredClone(defaults) }));
vi.mock('$lib/state/favourites.svelte', () => ({ favourites: { chunks: [] } }));

const { addOverlay, asTemplate, isOverlayOn, overlayStore, prepareOverlayItems, toggleOverlay } = await import('$lib/state/overlays.svelte');
const { overlaySpans, spanBody } = await import('$lib/overlayText');
const { parsePrompt } = await import('$lib/prompt');

beforeEach(() => {
  overlayStore.overlays = [];
  overlayStore.filled = [];
  overlayStore.removedIds = [];
});

// ticks or unticks each overlay in turn, by name, starting from this prompt
function tick(text: string, ...steps: (readonly [name: string, on: boolean])[]) {
  return steps.reduce((result, [name, on]) => toggleOverlay(result, overlayStore.overlays.find((overlay) => overlay.name === name)!, on), text);
}

const addMiku = () => addOverlay('Miku', 'hatsune miku, long hair', 'female');
const addLen = () => addOverlay('Len', 'kagamine len', 'male');
const addScene = () => addOverlay('Scene', 'indoors\n/c <char> /x sitting', null);

describe('ticking an overlay', () => {
  test('one without a gender goes at the end between /o lines', () => {
    addOverlay('Pose', 'sitting, smile', null);
    expect(tick('indoors', ['Pose', true])).toBe('indoors\n\n/o Pose\nsitting, smile /o');
  });

  test('unticking it takes it out again', () => {
    addOverlay('Pose', 'sitting, smile', null);
    expect(tick('indoors', ['Pose', true], ['Pose', false])).toBe('indoors');
  });

  test('it shows as ticked while it is in the prompt', () => {
    const pose = addOverlay('Pose', 'sitting, smile', null);
    const text = tick('indoors', ['Pose', true]);
    expect(isOverlayOn(text, pose)).toBe(true);
    expect(isOverlayOn(tick(text, ['Pose', false]), pose)).toBe(false);
  });

  test('a character gets its /c and gender word', () => {
    addMiku();
    expect(tick('', ['Miku', true])).toContain('/o Miku\n/c girl, hatsune miku, long hair /o');
  });
});

describe('character count tags', () => {
  test('ticking a character with a gender adds its count tag to the first line', () => {
    addMiku();
    expect(tick('indoors', ['Miku', true])).toBe('1girl, indoors\n\n/o Miku\n/c girl, hatsune miku, long hair /o');
  });

  test('each gender is counted', () => {
    addMiku();
    addLen();
    expect(tick('indoors', ['Miku', true], ['Len', true])).toBe(
      '1girl, 1boy, indoors\n\n/o Miku\n/c girl, hatsune miku, long hair /o\n\n/o Len\n/c boy, kagamine len /o',
    );
  });

  test('two of a gender make a plural count tag', () => {
    addMiku();
    addOverlay('Teto', 'kasane teto', 'female');
    expect(tick('indoors', ['Miku', true], ['Teto', true]).split('\n')[0]).toBe('2girls, indoors');
  });

  test('a count tag already written is replaced', () => {
    addMiku();
    expect(tick('2girls, indoors', ['Miku', true]).split('\n')[0]).toBe('1girl, indoors');
  });

  test('unticking a character counts again', () => {
    addMiku();
    addLen();
    expect(tick('indoors', ['Miku', true], ['Len', true], ['Miku', false])).toBe('1boy, indoors\n\n/o Len\n/c boy, kagamine len /o');
  });

  test('unticking the last character leaves the count tags as they are', () => {
    addMiku();
    expect(tick('indoors', ['Miku', true], ['Miku', false])).toBe('1girl, indoors');
  });

  test('a prompt that starts with the overlay gets a line of its own for them', () => {
    addMiku();
    expect(tick('', ['Miku', true])).toBe('1girl\n\n/o Miku\n/c girl, hatsune miku, long hair /o');
  });

  test("they're left alone while a character's gender isn't known", () => {
    addMiku();
    expect(tick('2girls\n/c long hair', ['Miku', true])).toBe('2girls\n/c long hair\n\n/o Miku\n/c girl, hatsune miku, long hair /o');
  });
});

describe('templates', () => {
  test("ticking a template doesn't count its empty <char>", () => {
    addScene();
    expect(tick('', ['Scene', true])).toBe('/o Scene\nindoors\n/c <char> /x sitting /o');
  });

  test('a character ticked with a template fills its <char> and is counted inside it', () => {
    addScene();
    const miku = addMiku();
    const text = tick('', ['Scene', true], ['Miku', true]);
    expect(text).toBe('/o Scene\n1girl, indoors\n/c girl, hatsune miku, long hair /x sitting /o');
    expect(isOverlayOn(text, miku)).toBe(true);
  });

  test('unticking the filled character puts the <char> back and leaves the count tags', () => {
    addScene();
    addMiku();
    expect(tick('', ['Scene', true], ['Miku', true], ['Miku', false])).toBe('/o Scene\n1girl, indoors\n/c <char> /x sitting /o');
  });

  test("updating a template with a character filled in saves <char> in its place, even one Danbooru doesn't know", () => {
    addScene();
    addMiku();
    const text = tick('', ['Scene', true], ['Miku', true]).replace('indoors', 'indoors, smile');
    const [span] = overlaySpans(text);
    expect(asTemplate(spanBody(text, span), () => false)).toBe('indoors, smile\n/c <char> /x sitting');
  });

  test("a template with a character filled in only counts its own tags as changes", () => {
    addScene();
    addMiku();
    const text = tick('', ['Scene', true], ['Miku', true]).replace('indoors', 'indoors, smile');
    const scene = prepareOverlayItems(text, parsePrompt(text), (body) => asTemplate(body, () => false)).find((item) => item.overlay.name === 'Scene');
    expect(scene?.changes).toMatchObject({ added: 1, removed: 0 });
  });

  test("a character fills the character block's <char> and the base prompt's goes", () => {
    addOverlay('T2', 'solo, <char>, smile\n/u unwanted\n/c <char> /x sitting', null);
    addMiku();
    expect(tick('', ['T2', true], ['Miku', true])).toBe('/o T2\n1girl, solo, smile\n/u unwanted\n/c girl, hatsune miku, long hair /x sitting /o');
  });

  test("a base prompt <char> on a line of its own goes with its line", () => {
    addOverlay('T2', '<char>\n/c <char> /x sitting', null);
    addMiku();
    expect(tick('', ['T2', true], ['Miku', true])).toBe('1girl\n\n/o T2\n/c girl, hatsune miku, long hair /x sitting /o');
  });

  test("a template with no character block fills the base prompt's <char>", () => {
    addOverlay('Solo', 'solo, <char>, smile', null);
    addMiku();
    expect(tick('', ['Solo', true], ['Miku', true])).toBe('/o Solo\n1girl, solo, hatsune miku, long hair, smile /o');
  });

  test("a template only takes in one character for each character block's <char>", () => {
    addOverlay('T2', 'solo, <char>\n/c <char> /x sitting', null);
    addMiku();
    addLen();
    const text = tick('indoors', ['Miku', true], ['Len', true], ['T2', true]);
    expect(text).toContain('/o Len\n/c boy, kagamine len /o');
    expect(text).toContain('/c girl, hatsune miku, long hair /x sitting /o');
  });

  test("updating a template leaves out the base prompt's copies of its characters", () => {
    addOverlay('T2', 'solo, <char>\n/c <char> /x sitting', null);
    addMiku();
    const text = tick('', ['T2', true], ['Miku', true]).replace('solo', 'solo, hatsune miku');
    const [span] = overlaySpans(text);
    expect(asTemplate(spanBody(text, span), (tag) => tag === 'hatsune miku')).toBe('solo\n/c <char> /x sitting');
  });

  test('a template takes in a character that was already ticked', () => {
    addScene();
    addMiku();
    expect(tick('indoors', ['Miku', true], ['Scene', true])).toBe(
      '1girl, indoors\n\n/o Scene\nindoors\n/c girl, hatsune miku, long hair /x sitting /o',
    );
  });
});
