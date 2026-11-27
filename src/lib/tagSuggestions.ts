import { fetch } from '@tauri-apps/plugin-http';
import type { RelatedTagSort } from '$lib/state/settings.svelte';

export type TagCategory = 'tag' | 'artist' | 'copyright' | 'character' | 'meta';

export type TagSuggestion = {
  readonly value: string;
  readonly label: string;
  readonly postCount: number;
  readonly category: TagCategory;
  // the alias or other name that matched the query
  readonly antecedent: string | null;
};

export type RelatedTags = { readonly items: TagSuggestion[]; readonly hasMore: boolean };

const autocompleteCache = new Map<string, TagSuggestion[]>();
const relatedCache = new Map<string, RelatedTags>();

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

type DbTaggerTag = { name: string; display_name: string | null; post_count: number; type: string | null };

function fromDbTagger(tag: DbTaggerTag, antecedent: string | null): TagSuggestion {
  return {
    value: tag.name,
    label: (tag.display_name ?? tag.name).replaceAll('_', ' '),
    postCount: tag.post_count,
    category: dbTaggerCategory(tag.type),
    antecedent,
  };
}

async function suggestFromDbTagger(query: string): Promise<TagSuggestion[]> {
  const url = new URL('https://dbtagger.com/api/autocomplete');
  url.searchParams.set('q', toApiTag(query));

  const res = await fetch(url);
  if (!res.ok) throw new Error(`dbtagger ${res.status}`);
  const data: { suggestions: (DbTaggerTag & { aliased_from: string | null; matched_name: string | null })[] } =
    await res.json();

  return data.suggestions.slice(0, 10).map((tag) => {
    const antecedent = [tag.aliased_from, tag.matched_name].find((name) => name && name !== tag.name) ?? null;
    return fromDbTagger(tag, antecedent);
  });
}

async function suggestFromDanbooru(query: string): Promise<TagSuggestion[]> {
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
}

// dbtagger has display names and alias info, Danbooru is the fallback for when it's down
export async function suggestTags(query: string): Promise<TagSuggestion[]> {
  const cacheKey = query.trim().toLowerCase();
  const cached = autocompleteCache.get(cacheKey);
  if (cached) return cached;

  let items: TagSuggestion[];
  try {
    items = await suggestFromDbTagger(query);
  } catch (error) {
    console.warn('[tag-suggest] dbtagger failed, falling back to Danbooru', error);
    items = await suggestFromDanbooru(query);
  }
  autocompleteCache.set(cacheKey, items);
  return items;
}

export async function suggestRelatedTags(tag: string, sort: RelatedTagSort, offset: number): Promise<RelatedTags> {
  const apiTag = toApiTag(tag);
  const cacheKey = `${apiTag}|${sort}|${offset}`;
  const cached = relatedCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL('https://dbtagger.com/api/related');
  url.searchParams.set('tag', apiTag);
  url.searchParams.set('include', 'general,character,copyright,artist,meta');
  url.searchParams.set('sort', sort);
  url.searchParams.set('limit', '20');
  url.searchParams.set('offset', String(offset));

  const res = await fetch(url);
  if (!res.ok) throw new Error(`dbtagger related ${res.status}`);
  const data: { results: DbTaggerTag[]; has_more?: boolean } = await res.json();

  const related = { items: data.results.map((tag) => fromDbTagger(tag, null)), hasMore: !!data.has_more };
  relatedCache.set(cacheKey, related);
  return related;
}
