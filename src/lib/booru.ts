import { orderByGroup, tagGroup } from '$lib/prompt';
import { formatTags, tagKey } from '$lib/tags';
import type { TagCategory } from '$lib/tagSuggestions';

export type BooruSite = 'danbooru' | 'gelbooru' | 'nhentai';

export type BooruPost = {
  readonly site: BooruSite;
  readonly postId: string;
};

export type BooruTag = {
  readonly name: string;
  readonly category: string;
};

export const BOORU_SITE_LIST: readonly BooruSite[] = ['danbooru', 'gelbooru', 'nhentai'];

export const BOORU_SITES: Record<BooruSite, { readonly label: string; readonly home: string }> = {
  danbooru: { label: 'Danbooru', home: 'https://danbooru.donmai.us/posts' },
  gelbooru: { label: 'Gelbooru', home: 'https://gelbooru.com/index.php?page=post&s=list' },
  nhentai: { label: 'nhentai', home: 'https://nhentai.net/' },
};

function hostMatches(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`);
}

export function booruSiteOf(url: string): BooruSite | null {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (hostMatches(host, 'donmai.us')) return 'danbooru';
    if (hostMatches(host, 'gelbooru.com')) return 'gelbooru';
    if (hostMatches(host, 'nhentai.net')) return 'nhentai';
    return null;
  } catch {
    return null;
  }
}

// matches an individual Danbooru (/posts/12345), Gelbooru (page=post&s=view&id=12345), or nhentai (/g/12345) page
export function parseBooruPost(url: string): BooruPost | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (hostMatches(host, 'donmai.us')) {
    const match = parsed.pathname.match(/^\/posts\/(\d+)\/?$/);
    if (match) return { site: 'danbooru', postId: match[1] };
    return null;
  }
  if (hostMatches(host, 'gelbooru.com')) {
    const page = parsed.searchParams.get('page');
    const view = parsed.searchParams.get('s');
    const id = parsed.searchParams.get('id');
    if (page === 'post' && view === 'view' && id && /^\d+$/.test(id)) {
      return { site: 'gelbooru', postId: id };
    }
    return null;
  }
  if (hostMatches(host, 'nhentai.net')) {
    const match = parsed.pathname.match(/^\/g\/(\d+)(?:\/\d+)?\/?$/);
    if (match) return { site: 'nhentai', postId: match[1] };
    return null;
  }
  return null;
}

function normalizeCategory(category: string): TagCategory {
  if (category === 'artist' || category === 'copyright' || category === 'character' || category === 'meta' || category === 'rating') {
    return category;
  }
  return 'tag';
}

// tags use spaces, emoticons like ^_^ keep their underscores
export function plainBooruTag(raw: string) {
  const trimmed = raw.trim();
  return /[a-z0-9]{2}/i.test(trimmed) ? trimmed.replaceAll('_', ' ') : trimmed;
}

// formats extracted booru tags for the prompt box: spaces instead of underscores (keeping emoticons),
// @ prefix for artists (matching ImageTagger and PromptGenerator), deduplicated and ordered cleanly
export function formatBooruTags(tags: readonly BooruTag[]) {
  const seen = new Set<string>();
  const normalized: { value: string; category: TagCategory }[] = [];
  for (const tag of tags) {
    const value = plainBooruTag(tag.name);
    if (!value) continue;
    const key = tagKey(value);
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push({ value, category: normalizeCategory(tag.category) });
  }
  const ordered = orderByGroup(normalized, (tag) => tagGroup(tag.value, tag.category));
  return formatTags(ordered.map((tag) => (tag.category === 'artist' ? `@${tag.value}` : tag.value)));
}
