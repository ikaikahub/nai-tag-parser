import { describe, expect, it } from 'vitest';
import { booruSiteOf, formatBooruTags, parseBooruPost, plainBooruTag } from './booru';

describe('parseBooruPost', () => {
  it('detects Danbooru and Safebooru post pages', () => {
    expect(parseBooruPost('https://danbooru.donmai.us/posts/12345')).toEqual({ site: 'danbooru', postId: '12345' });
    expect(parseBooruPost('https://danbooru.donmai.us/posts/12345?q=bocchi')).toEqual({ site: 'danbooru', postId: '12345' });
    expect(parseBooruPost('https://safebooru.donmai.us/posts/99/')).toEqual({ site: 'danbooru', postId: '99' });
  });

  it('rejects non-post Danbooru pages', () => {
    expect(parseBooruPost('https://danbooru.donmai.us/posts')).toBeNull();
    expect(parseBooruPost('https://danbooru.donmai.us/posts?tags=1girl')).toBeNull();
    expect(parseBooruPost('https://danbooru.donmai.us/posts/12345/events')).toBeNull();
    expect(parseBooruPost('https://danbooru.donmai.us/wiki_pages/1girl')).toBeNull();
  });

  it('detects Gelbooru post pages', () => {
    expect(parseBooruPost('https://gelbooru.com/index.php?page=post&s=view&id=54321')).toEqual({
      site: 'gelbooru',
      postId: '54321',
    });
    expect(parseBooruPost('https://gelbooru.com/index.php?page=post&s=view&id=54321&tags=1girl')).toEqual({
      site: 'gelbooru',
      postId: '54321',
    });
  });

  it('detects nhentai gallery and reader pages', () => {
    expect(parseBooruPost('https://nhentai.net/g/177013/')).toEqual({ site: 'nhentai', postId: '177013' });
    expect(parseBooruPost('https://nhentai.net/g/177013')).toEqual({ site: 'nhentai', postId: '177013' });
    expect(parseBooruPost('https://nhentai.net/g/177013/5/')).toEqual({ site: 'nhentai', postId: '177013' });
  });

  it('rejects non-post Gelbooru, nhentai, and unrelated URLs', () => {
    expect(parseBooruPost('https://gelbooru.com/index.php?page=post&s=list&tags=1girl')).toBeNull();
    expect(parseBooruPost('https://gelbooru.com/index.php?page=post&s=view')).toBeNull();
    expect(parseBooruPost('https://nhentai.net/')).toBeNull();
    expect(parseBooruPost('https://nhentai.net/search/?q=catgirl')).toBeNull();
    expect(parseBooruPost('https://nhentai.net/tag/catgirl/')).toBeNull();
    expect(parseBooruPost('https://example.com/posts/123')).toBeNull();
    expect(parseBooruPost('not a url')).toBeNull();
  });
});

describe('booruSiteOf', () => {
  it('identifies active site from host', () => {
    expect(booruSiteOf('https://danbooru.donmai.us/posts')).toBe('danbooru');
    expect(booruSiteOf('https://gelbooru.com/index.php?page=post&s=list')).toBe('gelbooru');
    expect(booruSiteOf('https://nhentai.net/g/1/')).toBe('nhentai');
    expect(booruSiteOf('https://example.com')).toBeNull();
  });
});

describe('formatBooruTags', () => {
  it('converts underscores to spaces while keeping emoticons intact', () => {
    expect(plainBooruTag('long_hair')).toBe('long hair');
    expect(plainBooruTag('to_heart_(series)')).toBe('to heart (series)');
    expect(plainBooruTag('^_^')).toBe('^_^');
    expect(plainBooruTag('o_o')).toBe('o_o');
    expect(plainBooruTag(':p')).toBe(':p');
  });

  it('prefixes artists with @, deduplicates, and orders cleanly', () => {
    const formatted = formatBooruTags([
      { name: 'long_hair', category: 'tag' },
      { name: 'kyogoku_shin', category: 'artist' },
      { name: 'kousaka_tamaki', category: 'character' },
      { name: 'to_heart_(series)', category: 'copyright' },
      { name: '1girl', category: 'tag' },
      { name: 'highres', category: 'meta' },
      { name: 'long hair', category: 'tag' },
      { name: '^_^', category: 'tag' },
    ]);
    expect(formatted).toBe('highres, 1girl, kousaka tamaki, to heart (series), @kyogoku shin, long hair, ^_^');
  });
});
