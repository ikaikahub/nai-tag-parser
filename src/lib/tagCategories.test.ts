import { beforeEach, describe, expect, test, vi } from 'vitest';

// Danbooru and the cache's database, faked so nothing goes over the network or touches the app's data
const fetchMock = vi.hoisted(() => vi.fn<(url: URL) => Promise<Response>>());
const dbMock = vi.hoisted(() => ({
  select: vi.fn<(sql: string, params: unknown[]) => Promise<{ key: string; value_json: string }[]>>(),
  execute: vi.fn<(sql: string, params: unknown[]) => Promise<unknown>>(),
}));
vi.mock('@tauri-apps/plugin-http', () => ({ fetch: fetchMock }));
vi.mock('$lib/db', () => ({ db: dbMock }));

// Danbooru's numbers for each category
const DANBOORU = { general: 0, artist: 1, copyright: 3, character: 4, meta: 5 } as const;

// answers each request with the tags it asked for that Danbooru knows
function danbooruKnows(known: Record<string, number>) {
  fetchMock.mockImplementation(async (url: URL) => {
    const asked = url.searchParams.get('search[name_comma]')!.split(',');
    const found = asked.filter((name) => name in known).map((name) => ({ name, category: known[name] }));
    return new Response(JSON.stringify(found));
  });
}

const askedNames = () => fetchMock.mock.calls.map(([url]) => url.searchParams.get('search[name_comma]')!.split(','));

// a fresh module each time, so one test's cached tags don't answer the next one's
async function lookUp(tags: readonly string[]) {
  const { tagCategories } = await import('$lib/tagSuggestions');
  return tagCategories(tags);
}

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  dbMock.select.mockReset().mockResolvedValue([]);
  dbMock.execute.mockReset().mockResolvedValue(undefined);
});

describe('tagCategories', () => {
  test("Danbooru's categories become the app's", async () => {
    danbooruKnows({ smile: DANBOORU.general, wlop: DANBOORU.artist, vocaloid: DANBOORU.copyright, hatsune_miku: DANBOORU.character, highres: DANBOORU.meta });
    const categories = await lookUp(['smile', 'wlop', 'vocaloid', 'hatsune miku', 'highres']);
    expect(Object.fromEntries(categories)).toEqual({
      smile: 'tag',
      wlop: 'artist',
      vocaloid: 'copyright',
      'hatsune miku': 'character',
      highres: 'meta',
    });
  });

  test('tags are asked for with underscores and found by their key', async () => {
    danbooruKnows({ hatsune_miku: DANBOORU.character });
    const categories = await lookUp(['Hatsune_Miku', 'hatsune miku']);
    expect(askedNames()).toEqual([['hatsune_miku']]);
    expect(categories.get('hatsune miku')).toBe('character');
  });

  test("a tag Danbooru doesn't have is general", async () => {
    danbooruKnows({});
    expect((await lookUp(['a girl reading by the window'])).get('a girl reading by the window')).toBe('tag');
  });

  test('a hundred tags go in each request', async () => {
    danbooruKnows({});
    const tags = Array.from({ length: 150 }, (_, index) => `tag ${index}`);
    await lookUp(tags);
    expect(askedNames().map((names) => names.length)).toEqual([100, 50]);
  });

  test("a tag looked up once isn't asked for again", async () => {
    danbooruKnows({ hatsune_miku: DANBOORU.character });
    const { tagCategories } = await import('$lib/tagSuggestions');
    await tagCategories(['hatsune miku']);
    const again = await tagCategories(['hatsune miku', 'smile']);
    expect(askedNames()).toEqual([['hatsune_miku'], ['smile']]);
    expect(again.get('hatsune miku')).toBe('character');
  });

  test('tags in the database cache skip Danbooru', async () => {
    danbooruKnows({});
    dbMock.select.mockResolvedValue([{ key: 'category|hatsune miku', value_json: JSON.stringify('character') }]);
    const categories = await lookUp(['hatsune miku', 'smile']);
    expect(askedNames()).toEqual([['smile']]);
    expect(categories.get('hatsune miku')).toBe('character');
  });

  test("what's found is saved to the database cache", async () => {
    danbooruKnows({ hatsune_miku: DANBOORU.character });
    await lookUp(['hatsune miku']);
    const [sql, params] = dbMock.execute.mock.calls.find(([sql]) => sql.startsWith('INSERT'))!;
    expect(sql).toContain('suggestion_cache');
    expect(params.slice(0, 2)).toEqual(['category|hatsune miku', JSON.stringify('character')]);
  });

  test("when Danbooru can't be reached, the tags it didn't answer are left out, so they count as general", async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const categories = await lookUp(['hatsune miku']);
    expect(categories.has('hatsune miku')).toBe(false);
  });

  test("a tag Danbooru failed on isn't cached, so it's asked for again next time", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { tagCategories } = await import('$lib/tagSuggestions');
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await tagCategories(['hatsune miku']);
    danbooruKnows({ hatsune_miku: DANBOORU.character });
    expect((await tagCategories(['hatsune miku'])).get('hatsune miku')).toBe('character');
  });

  test('a broken database cache still looks the tags up', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    dbMock.select.mockRejectedValue(new Error('locked'));
    danbooruKnows({ hatsune_miku: DANBOORU.character });
    expect((await lookUp(['hatsune miku'])).get('hatsune miku')).toBe('character');
  });
});
