import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { TagCategory } from '$lib/tagSuggestions';

// the stores live in memory, so nothing touches the app's saved data
vi.mock('$lib/state/persisted.svelte', () => ({ persisted: async (_file: string, defaults: object) => structuredClone(defaults) }));

const {
  addOverlay,
  applyOverlayLora,
  autoExpandCharacterMarker,
  characterCount,
  editOverlay,
  expandOverlays,
  isOverlayOn,
  matchCharacterBlocks,
  overlayLinesAt,
  overlayStore,
  overlaySuggestions,
  pickTemplate,
  prepareOverlayItems,
  resetCharacterOverlaySession,
  saveSuggestion,
  syncUnknownOverlay,
  toggleCharacter,
  toggleTags,
  unknownOverlay,
  updateOverlay,
  withNewSyntax,
  withSavedCharacterTags,
} = await import('$lib/state/overlays.svelte');
const { parsePrompt } = await import('$lib/prompt');

beforeEach(() => {
  overlayStore.overlays = [];
  overlayStore.removedIds = [];
  resetCharacterOverlaySession();
});

const named = (name: string) => overlayStore.overlays.find((overlay) => overlay.name === name)!;
const mikuCategories = new Map<string, TagCategory>([
  ['hatsune miku', 'character'],
  ['kagamine len', 'character'],
  ['kasane teto', 'character'],
]);

// turns each character on or off in turn, by name, starting from this prompt
const tick = (text: string, ...steps: (readonly [name: string, on: boolean])[]) =>
  steps.reduce((result, [name, on]) => toggleCharacter(result, name === 'unknown' ? unknownOverlay : named(name), on, mikuCategories), text);

const addMiku = () => addOverlay('Miku', 'hatsune miku, long hair', 'character', 'female');
const addLen = () => addOverlay('Len', 'kagamine len', 'character', 'male');
const addScene = () => addOverlay('Scene', 'indoors\n/x sitting', 'template');

describe('character overlays without /co', () => {
  test('turning one on puts its /c and an empty /x at the end without /co', () => {
    addMiku();
    expect(tick('indoors', ['Miku', true])).toBe('indoors\n\n/c hatsune miku, long hair\n/x ');
  });

  test('it goes above the first /x with no character, which becomes its extras', () => {
    addMiku();
    expect(tick('indoors\n/x sitting', ['Miku', true])).toBe('indoors\n/c hatsune miku, long hair\n/x sitting');
  });

  test('it fills a standalone empty /c slot in-place', () => {
    addMiku();
    expect(tick('indoors\n/c', ['Miku', true])).toBe('indoors\n/c hatsune miku, long hair');
  });

  test('it fills an empty /c slot with /x extras in-place and preserves the extras', () => {
    addMiku();
    expect(tick('indoors\n/c\n/x sitting', ['Miku', true])).toBe('indoors\n/c hatsune miku, long hair\n/x sitting');
    expect(tick('indoors\n/c /x sitting', ['Miku', true])).toBe('indoors\n/c hatsune miku, long hair\n/x sitting');
  });

  test('it fills an empty /c at the end of a base line cleanly', () => {
    addMiku();
    expect(tick('indoors, /c', ['Miku', true])).toBe('indoors,\n/c hatsune miku, long hair');
  });

  test('multiple empty /c slots are filled in order, skipping non-empty /c blocks', () => {
    addMiku();
    addLen();
    expect(tick('/c boy, short hair\n/c\n/c', ['Miku', true], ['Len', true])).toBe(
      '/c boy, short hair\n/c hatsune miku, long hair\n/c kagamine len',
    );
  });

  test('an empty /c slot takes priority over a later free /x slot', () => {
    addMiku();
    expect(tick('indoors\n/c\n\n/x sitting', ['Miku', true])).toBe('indoors\n/c hatsune miku, long hair\n\n/x sitting');
  });

  test('the count tags written in the prompt go, the count is worked out instead', () => {
    addMiku();
    expect(tick('2girls, indoors', ['Miku', true])).toBe('indoors\n\n/c hatsune miku, long hair\n/x ');
  });

  test('turning it off takes out its /c line and its empty /x', () => {
    addMiku();
    expect(tick('indoors', ['Miku', true], ['Miku', false])).toBe('indoors');
  });

  test('a /x with tags typed on it stays when it is turned off', () => {
    addMiku();
    expect(tick('indoors\n\n/c hatsune miku, long hair\n/x sitting', ['Miku', false])).toBe('indoors\n\n/x sitting');
  });

  test('it shows as on automatically when matched by character tag', () => {
    const miku = addMiku();
    expect(isOverlayOn('indoors\n\n/c hatsune miku, smiling\n/x sitting', miku, mikuCategories)).toBe(true);
    expect(isOverlayOn('indoors', miku, mikuCategories)).toBe(false);
  });

  test('tags added and taken out on its /c line are changes that Update saves', () => {
    addMiku();
    const text = 'indoors\n\n/c hatsune miku, smiling\n/x ';
    const [item] = prepareOverlayItems(text, parsePrompt(text).spans, mikuCategories);
    expect(item.on).toBe(true);
    expect(item.changes).toEqual({ added: 1, removed: 1 });
    expect(updateOverlay(text, named('Miku'), mikuCategories)).toBe(text);
    expect(named('Miku').text).toBe('hatsune miku, smiling');
  });

  test('legacy prompts with /co headers are migrated cleanly to plain /c blocks', () => {
    addMiku();
    expect(withSavedCharacterTags('/co Miku\n/c smiling\n/x sitting')).toBe('/c hatsune miku, long hair, smiling\n/x sitting');
    expect(withSavedCharacterTags('/co Miku\n/x sitting')).toBe('/c hatsune miku, long hair\n/x sitting');
    expect(withSavedCharacterTags('/co Miku\n/c hatsune miku\n/x ')).toBe('/c hatsune miku\n/x ');
  });
});

describe('automatic character matching and unknown placeholder', () => {
  test('distinguishes multiple overlays for the same Danbooru character by tag overlap', () => {
    const casual = addOverlay('Miku Casual', 'hatsune miku, hoodie, jeans, sneakers', 'character', 'female');
    const school = addOverlay('Miku School', 'hatsune miku, serafuku, pleated skirt, loafers', 'character', 'female');

    const [match] = matchCharacterBlocks('/c hatsune miku, serafuku, pleated skirt\n/x standing', mikuCategories);
    expect(match.overlay).toBe(school);
    expect(match.overlay).not.toBe(casual);
  });

  test('matches overlays without Danbooru character tags when at least 5 tags match', () => {
    const oc = addOverlay('My OC', 'silver hair, red eyes, eyepatch, scarf, black coat, boots', 'character', 'female');
    const emptyCats = new Map<string, TagCategory>();

    // 5 matching tags -> matched
    const [matched] = matchCharacterBlocks('/c silver hair, red eyes, eyepatch, scarf, black coat, smiling\n/x ', emptyCats);
    expect(matched.overlay).toBe(oc);
    expect(matched.isUnknown).toBe(false);

    // only 4 matching tags -> unmatched (falls back to unknown)
    const [unmatched] = matchCharacterBlocks('/c silver hair, red eyes, eyepatch, scarf, smiling\n/x ', emptyCats);
    expect(unmatched.isUnknown).toBe(true);
    expect(unmatched.overlay).toBe(unknownOverlay);
  });

  test('matches small (<5 tag) OC overlays enabled via checkbox and keeps them pinned while edited', () => {
    const smallOc = addOverlay('Mini OC', 'green ribbon, freckles, braid', 'character', 'female');
    const emptyCats = new Map<string, TagCategory>();
    const withOc = toggleCharacter('indoors', smallOc, true, emptyCats);
    expect(withOc).toBe('indoors\n\n/c green ribbon, freckles, braid\n/x ');
    expect(isOverlayOn(withOc, smallOc, emptyCats)).toBe(true);

    // editing one tag on the pinned line still keeps it matched to Mini OC
    const edited = withOc.replace('braid', 'ponytail');
    expect(isOverlayOn(edited, smallOc, emptyCats)).toBe(true);
  });

  test('unknown captures unmatched /c, survives switching to another character, and is overridden by the next unknown', () => {
    addMiku();
    const initial = 'indoors\n\n/c red hair, glasses, scarf\n/x sitting';
    syncUnknownOverlay(initial, mikuCategories);
    expect(unknownOverlay.text).toBe('red hair, glasses, scarf');

    // unknown appears first in overlay items and is checked
    const initialItems = prepareOverlayItems(initial, parsePrompt(initial).spans, mikuCategories);
    expect(initialItems[0].overlay).toBe(unknownOverlay);
    expect(initialItems[0].on).toBe(true);

    // uncheck unknown -> /x sitting stays, unknown keeps its tags (unchecked)
    const withoutUnknown = tick(initial, ['unknown', false]);
    expect(withoutUnknown).toBe('indoors\n\n/x sitting');
    expect(unknownOverlay.text).toBe('red hair, glasses, scarf');

    // switch to Miku -> slots into /x sitting; unknown is NOT lost
    const withMiku = tick(withoutUnknown, ['Miku', true]);
    expect(withMiku).toBe('indoors\n\n/c hatsune miku, long hair\n/x sitting');
    syncUnknownOverlay(withMiku, mikuCategories);
    expect(unknownOverlay.text).toBe('red hair, glasses, scarf');
    const mikuItems = prepareOverlayItems(withMiku, parsePrompt(withMiku).spans, mikuCategories);
    expect(mikuItems[0].overlay).toBe(unknownOverlay);
    expect(mikuItems[0].on).toBe(false);
    expect(mikuItems[1].on).toBe(true);

    // switch back from Miku to unknown -> original tags restored
    const backToUnknown = tick(withMiku, ['Miku', false], ['unknown', true]);
    expect(backToUnknown).toBe('indoors\n\n/c red hair, glasses, scarf\n/x sitting');

    // a new unknown character overrides unknown
    const nextUnknown = 'outdoors\n\n/c green hair, witch hat\n/x flying';
    syncUnknownOverlay(nextUnknown, mikuCategories);
    expect(unknownOverlay.text).toBe('green hair, witch hat');
  });
});

describe('/c auto-expansion', () => {
  test('expands /c into /c + /x on the next line, keeping caret right after /c', () => {
    expect(autoExpandCharacterMarker('/c', 2)).toEqual({ insert: '\n/x ', caret: 2 });
    expect(autoExpandCharacterMarker('indoors\n\n/c', 11)).toEqual({ insert: '\n/x ', caret: 11 });
  });

  test('does not duplicate /x when next line already continues the character or text follows caret', () => {
    expect(autoExpandCharacterMarker('/c\n/x sitting', 2)).toBeNull();
    expect(autoExpandCharacterMarker('/c\n/u bad hands', 2)).toBeNull();
    expect(autoExpandCharacterMarker('/c miku', 2)).toBeNull();
    expect(autoExpandCharacterMarker('/cat', 4)).toBeNull();
  });
});

describe('count tags', () => {
  test('each gender is counted from matched character overlays', () => {
    addMiku();
    addLen();
    expect(characterCount(tick('indoors', ['Miku', true], ['Len', true]), undefined, mikuCategories)).toBe('1girl, 1boy');
  });

  test('two of a gender make a plural count tag', () => {
    addMiku();
    addOverlay('Teto', 'kasane teto', 'character', 'female');
    expect(characterCount(tick('indoors', ['Miku', true], ['Teto', true]), undefined, mikuCategories)).toBe('2girls');
  });

  test('a typed character with a gender word counts too', () => {
    addMiku();
    expect(characterCount(tick('indoors\n/c boy, short hair', ['Miku', true]), undefined, mikuCategories)).toBe('1girl, 1boy');
  });

  test('there are none while a count tag is written in the prompt', () => {
    addMiku();
    expect(characterCount('1girl, indoors\n\n/c hatsune miku, long hair', undefined, mikuCategories)).toBe('');
  });

  test("there are none while a character's gender isn't known", () => {
    addMiku();
    expect(characterCount('indoors\n/c long hair\n\n/c hatsune miku, long hair', undefined, mikuCategories)).toBe('');
  });

  test("an empty /x or empty /c isn't a character", () => {
    addMiku();
    expect(characterCount('indoors\n/c hatsune miku, long hair\n/x sitting\n\n/x\n\n/c', undefined, mikuCategories)).toBe('1girl');
  });
});

describe('sending', () => {
  test("a matched character's /c line gets its gender word in front, and the count goes in front", () => {
    addMiku();
    expect(expandOverlays('indoors\n\n/c hatsune miku, smiling\n/x sitting', mikuCategories)).toBe(
      '1girl, indoors\n\n/c girl, hatsune miku, smiling\n/x sitting',
    );
  });

  test('a prompt that was already sent stays the same', () => {
    addMiku();
    const sent = expandOverlays('indoors\n\n/c hatsune miku\n/x sitting', mikuCategories);
    expect(expandOverlays(sent, mikuCategories)).toBe(sent);
  });
});

describe('templates', () => {
  test('picking one puts it at the end between /t lines', () => {
    addScene();
    expect(pickTemplate('smile', named('Scene'))).toBe('smile\n\n/t Scene\nindoors\n/x sitting\n/t');
  });

  test('a character picked with it goes into its /x', () => {
    addScene();
    addMiku();
    expect(tick(pickTemplate('', named('Scene')), ['Miku', true])).toBe('/t Scene\nindoors\n/c hatsune miku, long hair\n/x sitting\n/t');
  });

  test('a character that was already on moves into it', () => {
    addScene();
    addMiku();
    expect(pickTemplate(tick('', ['Miku', true]), named('Scene'))).toBe('/t Scene\nindoors\n/c hatsune miku, long hair\n/x sitting\n/t');
  });

  test('turning a character off in it keeps its /x for the next one', () => {
    addScene();
    addMiku();
    expect(tick(pickTemplate('', named('Scene')), ['Miku', true], ['Miku', false])).toBe('/t Scene\nindoors\n/x sitting\n/t');
  });

  test('picking none takes it out, and its characters stay', () => {
    addScene();
    addMiku();
    const text = tick(pickTemplate('', named('Scene')), ['Miku', true]);
    expect(pickTemplate(text, null)).toBe('/c hatsune miku, long hair\n/x ');
  });

  test('picking another one swaps it, and its characters move over', () => {
    addScene();
    addOverlay('Beach', 'outdoors, beach\n/x swimsuit', 'template');
    addMiku();
    const text = tick(pickTemplate('', named('Scene')), ['Miku', true]);
    expect(pickTemplate(text, named('Beach'))).toBe('/t Beach\noutdoors, beach\n/c hatsune miku, long hair\n/x swimsuit\n/t');
  });

  test("its characters and the count tags aren't changes to it", () => {
    addScene();
    addMiku();
    const text = tick(pickTemplate('', named('Scene')), ['Miku', true]).replace('indoors', '1girl, indoors, smile');
    const scene = prepareOverlayItems(text, parsePrompt(text).spans, mikuCategories).find((item) => item.overlay.name === 'Scene');
    expect(scene?.changes).toEqual({ added: 1, removed: 0 });
    updateOverlay(text, named('Scene'), mikuCategories);
    expect(named('Scene').text).toBe('indoors, smile\n/x sitting');
  });
});

describe('tags overlays', () => {
  test('one goes at the end between /o lines, and comes out again', () => {
    addOverlay('Pose', 'sitting, smile', 'tags');
    const text = toggleTags('indoors', named('Pose'), true);
    expect(text).toBe('indoors\n\n/o Pose\nsitting, smile\n/o');
    expect(toggleTags(text, named('Pose'), false)).toBe('indoors');
  });
});

describe('a line break after an overlay line', () => {
  test("a template's content and its closing /t are written out, the caret before the /t", () => {
    addScene();
    const text = '/t Scene\n';
    expect(overlayLinesAt(text, text.length)).toEqual({ insert: 'indoors\n/x sitting\n/t', caret: text.length + 18 });
  });

  test("nothing is written for one that's already filled in or isn't saved", () => {
    addScene();
    expect(overlayLinesAt('/t Scene\n\nindoors /t', 9)).toBeNull();
    expect(overlayLinesAt('/o Unknown\n', 11)).toBeNull();
  });
});

describe('overlays from before they had a kind', () => {
  test('one with a gender is a character, saved as just its tags', () => {
    const [miku] = withNewSyntax([{ id: 'a', name: 'Miku', text: '/c girl, hatsune miku /x sitting', gender: 'female', lastUsed: 0 } as never]);
    expect(miku).toMatchObject({ kind: 'character', text: 'hatsune miku' });
  });

  test('one with a <char> is a template', () => {
    const [scene] = withNewSyntax([{ id: 'a', name: 'Scene', text: 'indoors, <char>\n/c <char> /x sitting', gender: null, lastUsed: 0 } as never]);
    expect(scene).toMatchObject({ kind: 'template', text: 'indoors\n/x sitting' });
  });

  test('any other is tags', () => {
    const [pose] = withNewSyntax([{ id: 'a', name: 'Pose', text: 'sitting', gender: null, lastUsed: 0 } as never]);
    expect(pose).toMatchObject({ kind: 'tags', text: 'sitting' });
  });
});

describe('suggestions', () => {
  test('saving a typed character normalizes it to /c + /x without /co', () => {
    const text = 'indoors\n/c girl, long hair';
    const [character] = overlaySuggestions(text, new Map());
    expect(character).toMatchObject({ name: 'character 1', type: 'female' });
    expect(saveSuggestion(text, character)).toBe('indoors\n/c long hair\n/x ');
  });

  test('saving the whole prompt puts it between /o lines', () => {
    const prompt = overlaySuggestions('indoors, smile', new Map()).find((suggestion) => suggestion.key === 'prompt')!;
    expect(saveSuggestion('indoors, smile', prompt)).toBe('/o Prompt\nindoors, smile\n/o');
  });
});

describe('editing overlays and overlay LoRAs', () => {
  test('editOverlay updates name, kind/gender, tags and LoRA binding', () => {
    const pose = addOverlay('Pose', 'sitting', 'tags');
    const renamed = editOverlay(pose, {
      name: 'Miku',
      text: 'girl, hatsune miku, smiling',
      type: 'female',
      lora: { file: 'miku-v1.safetensors', strength: 0.75 },
    });
    expect(renamed).toEqual({ oldName: 'Pose', newName: 'Miku' });
    expect(pose.kind).toBe('character');
    expect(pose.gender).toBe('female');
    expect(pose.text).toBe('hatsune miku, smiling');
    expect(pose.lora).toEqual({ file: 'miku-v1.safetensors', strength: 0.75 });
  });

  test('applyOverlayLora adds, updates strength, and removes only when no other active overlay uses the LoRA', () => {
    const first = addOverlay('Miku', 'hatsune miku', 'character', 'female', {
      file: 'shared-style.safetensors',
      strength: 0.7,
    });
    const second = addOverlay('Style', 'painterly', 'tags', null, {
      file: 'shared-style.safetensors',
      strength: 0.9,
    });

    const afterFirstOn = applyOverlayLora([], first, true, [first]);
    expect(afterFirstOn).toEqual([{ file: 'shared-style.safetensors', strength: 0.7 }]);

    const afterSecondOn = applyOverlayLora(afterFirstOn, second, true, [first, second]);
    expect(afterSecondOn).toEqual([{ file: 'shared-style.safetensors', strength: 0.9 }]);

    // Turning off first keeps shared-style because second is still active
    const afterFirstOff = applyOverlayLora(afterSecondOn, first, false, [second]);
    expect(afterFirstOff).toEqual([{ file: 'shared-style.safetensors', strength: 0.9 }]);

    // Turning off second removes it completely
    const afterSecondOff = applyOverlayLora(afterFirstOff, second, false, []);
    expect(afterSecondOff).toEqual([]);
  });
});
