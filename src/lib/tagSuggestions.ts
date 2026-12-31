import { fetch } from '@tauri-apps/plugin-http';
import { db } from '$lib/db';
import { tagKey } from '$lib/tags';

export { tagKey };
import type { RelatedTagSort } from '$lib/state/settings.svelte';

export type TagCategory = 'tag' | 'artist' | 'copyright' | 'character' | 'meta' | 'rating';

export type TagSuggestion = {
  readonly value: string;
  readonly label: string;
  readonly postCount: number;
  readonly category: TagCategory;
  // the alias or other name that matched the query
  readonly antecedent: string | null;
  // one of the picked model's own tags, written exactly as its card has it
  readonly fromModel?: boolean;
};

const CACHE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const memoryCache = new Map<string, unknown>();
let staleRowsCleared = false;

// kept in memory for this session and in SQLite for 30 days, so common tags skip the network.
// the cache only saves requests, so a database error falls back to fetching
async function cached<T>(key: string, fetchValue: () => Promise<T>): Promise<T> {
  const remembered = memoryCache.get(key);
  if (remembered) return remembered as T;

  const now = Math.floor(Date.now() / 1000);
  const oldest = now - CACHE_MAX_AGE_SECONDS;
  try {
    if (!staleRowsCleared) {
      staleRowsCleared = true;
      await db.execute('DELETE FROM suggestion_cache WHERE fetched_at < $1', [oldest]);
    }
    const [row] = await db.select<{ value_json: string }[]>(
      'SELECT value_json FROM suggestion_cache WHERE key = $1 AND fetched_at >= $2',
      [key, oldest],
    );
    if (row) {
      const value: T = JSON.parse(row.value_json);
      memoryCache.set(key, value);
      return value;
    }
  } catch (error) {
    console.warn('[tag-suggest] cache read failed', error);
  }

  const value = await fetchValue();
  memoryCache.set(key, value);
  // not awaited, typing shouldn't wait on the write
  db.execute('INSERT OR REPLACE INTO suggestion_cache (key, value_json, fetched_at) VALUES ($1, $2, $3)', [
    key,
    JSON.stringify(value),
    now,
  ]).catch((error) => console.warn('[tag-suggest] cache write failed', error));
  return value;
}

const toApiTag = (tag: string) => tag.trim().replace(/\s+/g, '_');

function dbTaggerCategory(type: string | null): TagCategory {
  return type === 'artist' || type === 'copyright' || type === 'character' || type === 'meta' ? type : 'tag';
}

function danbooruCategory(category: number): TagCategory {
  if (category === 1) return 'artist';
  if (category === 3) return 'copyright';
  if (category === 4) return 'character';
  if (category === 5) return 'meta';
  return 'tag';
}

// NovelAI's rating tags and Anima's safety tags, Danbooru's autocomplete doesn't list either
const RATING_TAGS = [
  'rating:general',
  'rating:sensitive',
  'rating:questionable',
  'rating:explicit',
  'safe',
  'sensitive',
  'nsfw',
  'explicit',
] as const;

// what's typed can start the tag or the part after rating:, so "exp" finds both explicit tags
function ratingSuggestions(query: string): TagSuggestion[] {
  const typed = query.trim().toLowerCase();
  return RATING_TAGS.filter((tag) => tag.startsWith(typed) || tag.split(':')[1]?.startsWith(typed)).map((tag) => ({
    value: tag,
    label: tag,
    postCount: 0,
    category: 'rating',
    antecedent: null,
  }));
}

// the picked model's own tags, found with or without their @
function modelTagSuggestions(query: string, modelTags: readonly string[]): TagSuggestion[] {
  const typed = query.trim().toLowerCase().replace(/^@/, '');
  return modelTags
    .filter((tag) => tag.toLowerCase().replace(/^@/, '').startsWith(typed))
    .map((tag) => ({ value: tag, label: tag, postCount: 0, category: 'meta', antecedent: null, fromModel: true }));
}

// completions while typing in the prompt box, the model's own tags and ratings first, and still there when Danbooru
// can't be reached. Danbooru has no tags starting with @
export async function suggestTags(query: string, modelTags: readonly string[] = []): Promise<TagSuggestion[]> {
  const ratings = [...modelTagSuggestions(query, modelTags), ...ratingSuggestions(query)];
  if (query.trim().startsWith('@')) return ratings;
  const fromDanbooru = await suggestFromDanbooru(query).catch((error) => {
    if (!ratings.length) throw error;
    console.warn('[tag-suggest] Danbooru failed, showing ratings only', error);
    return [];
  });
  return [...ratings, ...fromDanbooru.filter((item) => !ratings.some((rating) => rating.value === item.value))];
}

function suggestFromDanbooru(query: string): Promise<TagSuggestion[]> {
  return cached(`danbooru|${query.trim().toLowerCase()}`, async () => {
    const url = new URL('https://danbooru.donmai.us/autocomplete.json');
    url.searchParams.set('search[query]', toApiTag(query));
    url.searchParams.set('search[type]', 'tag_query');
    url.searchParams.set('limit', '10');

    const res = await fetch(url);
    if (!res.ok) throw new Error(`danbooru ${res.status}`);
    const data: { type: string; label: string; value: string; post_count: number; category: number; antecedent?: string }[] =
      await res.json();

    return data
      .filter((item) => item.type === 'tag-word' || item.type === 'tag' || item.type === 'tag-alias')
      .map((item) => ({
        value: item.value,
        label: item.label,
        postCount: item.post_count,
        category: danbooruCategory(item.category),
        antecedent: item.antecedent ?? null,
      }));
  });
}


const CATEGORY_BATCH_SIZE = 100;

// Danbooru's category for each tag, fetched in one request per hundred tags that aren't cached yet, and cached like
// synchronous snapshot of already-fetched tag categories in memory
export function cachedTagCategories(): Map<string, TagCategory> {
  const categories = new Map<string, TagCategory>();
  for (const [key, value] of memoryCache) {
    if (key.startsWith('category|')) categories.set(key.slice('category|'.length), value as TagCategory);
  }
  return categories;
}

// the suggestions. a tag Danbooru doesn't have, like natural language, counts as general, and so does every
// uncached tag when Danbooru can't be reached
export async function tagCategories(tags: readonly string[]): Promise<Map<string, TagCategory>> {
  const categories = new Map<string, TagCategory>();
  const cacheKey = (key: string) => `category|${key}`;
  let missing = [...new Set(tags.map(tagKey).filter(Boolean))].filter((key) => {
    const remembered = memoryCache.get(cacheKey(key)) as TagCategory | undefined;
    if (remembered) categories.set(key, remembered);
    return !remembered;
  });

  const now = Math.floor(Date.now() / 1000);
  try {
    const rows = await db.select<{ key: string; value_json: string }[]>(
      'SELECT key, value_json FROM suggestion_cache WHERE key IN (SELECT value FROM json_each($1)) AND fetched_at >= $2',
      [JSON.stringify(missing.map(cacheKey)), now - CACHE_MAX_AGE_SECONDS],
    );
    for (const row of rows) {
      const category: TagCategory = JSON.parse(row.value_json);
      const key = row.key.slice('category|'.length);
      categories.set(key, category);
      memoryCache.set(row.key, category);
    }
    missing = missing.filter((key) => !categories.has(key));
  } catch (error) {
    console.warn('[tag-categories] cache read failed', error);
  }

  for (let start = 0; start < missing.length; start += CATEGORY_BATCH_SIZE) {
    const batch = missing.slice(start, start + CATEGORY_BATCH_SIZE);
    const url = new URL('https://danbooru.donmai.us/tags.json');
    url.searchParams.set('search[name_comma]', batch.map(toApiTag).join(','));
    url.searchParams.set('only', 'name,category');
    url.searchParams.set('limit', String(CATEGORY_BATCH_SIZE));
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`danbooru tags ${res.status}`);
      const found = new Map(((await res.json()) as { name: string; category: number }[]).map((tag) => [tagKey(tag.name), danbooruCategory(tag.category)]));
      const params: unknown[] = [];
      const rowsSql = batch.map((key) => {
        const category = found.get(key) ?? 'tag';
        categories.set(key, category);
        memoryCache.set(cacheKey(key), category);
        const base = params.length;
        params.push(cacheKey(key), JSON.stringify(category), now);
        return `($${base + 1}, $${base + 2}, $${base + 3})`;
      });
      if (rowsSql.length) {
        db.execute(`INSERT OR REPLACE INTO suggestion_cache (key, value_json, fetched_at) VALUES ${rowsSql.join(', ')}`, params).catch(
          (error) => console.warn('[tag-categories] cache write failed', error),
        );
      }
    } catch (error) {
      console.warn('[tag-categories] Danbooru failed, treating the rest as general', error);
      break;
    }
  }
  return categories;
}

export const RELATED_TAG_TYPES = ['general', 'character', 'copyright', 'artist', 'meta'] as const;

// a type button's category, Danbooru calls general tags plain tags
export const typeCategory = (type: RelatedTagType): TagCategory => (type === 'general' ? 'tag' : type);

// Danbooru's dark theme colours for each tag category, ratings aren't Danbooru tags and stay plain
export const TAG_COLOURS: Readonly<Record<TagCategory, string | undefined>> = {
  tag: '#009be6',
  artist: '#ff8a8b',
  copyright: '#c797ff',
  character: '#35c64a',
  meta: '#ead084',
  rating: undefined,
};
export type RelatedTagType = (typeof RELATED_TAG_TYPES)[number];

// how dbtagger ranks a tag against the searched one, every sort option is one of these
export type RelatedTagScores = Readonly<Record<RelatedTagSort, number>>;

export type RelatedTag = TagSuggestion & {
  // posts that have both tags
  readonly sharedPosts: number;
  readonly scores: RelatedTagScores;
};

export type RelatedTags = { readonly items: RelatedTag[]; readonly hasMore: boolean };

const RELATED_PAGE_SIZE = 50;

export function suggestRelatedTags(tag: string, types: readonly RelatedTagType[], sort: RelatedTagSort, offset: number): Promise<RelatedTags> {
  const apiTag = toApiTag(tag);
  const include = [...types].sort().join(',');
  return cached(`related|${apiTag}|${include}|${sort}|${offset}`, async () => {
    const url = new URL('https://dbtagger.com/api/related');
    url.searchParams.set('tag', apiTag);
    url.searchParams.set('include', include);
    url.searchParams.set('sort', sort);
    url.searchParams.set('limit', String(RELATED_PAGE_SIZE));
    url.searchParams.set('offset', String(offset));

    const res = await fetch(url);
    if (!res.ok) throw new Error(`dbtagger related ${res.status}`);
    const data: {
      results: { name: string; display_name: string | null; post_count: number; type: string | null; common_count: number; scores: RelatedTagScores }[];
      has_more?: boolean;
    } = await res.json();
    return {
      items: data.results.map((result) => ({
        value: result.name,
        label: (result.display_name ?? result.name).replaceAll('_', ' '),
        postCount: result.post_count,
        category: dbTaggerCategory(result.type),
        antecedent: null,
        sharedPosts: result.common_count,
        scores: result.scores,
      })),
      hasMore: !!data.has_more,
    };
  });
}
