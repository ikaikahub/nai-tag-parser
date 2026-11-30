import { db } from '$lib/db';
import type { Resolution } from '$lib/presets';
import { parseTags } from '$lib/tags';
import { tagKey, type RelatedTagType, type TagCategory } from '$lib/tagSuggestions';
import type { GenerationSetup } from './generate.svelte';
import { pagedFeed } from './history.svelte';
import { persisted } from './persisted.svelte';

// a candidate's tags, so they can be coloured, filtered and struck out one by one
export type CandidateTag = {
  readonly value: string;
  readonly category: TagCategory;
  // TIPO added it, rather than it coming from the Tags box
  readonly generated: boolean;
};

// everything a preview ran with, so it can be restored
export type Preview = {
  readonly size: Resolution;
  readonly setup: GenerationSetup;
  // a file URL into the app's data folder, which stays the same between runs
  src: string | null;
  // why there's no image, shown in its place
  failed: string | null;
  // known once the preview is saved
  seed: number | null;
  entryId: number | null;
  image: { id: number; favourite: 0 | 1 } | null;
};

export type Candidate = {
  readonly id: number;
  // the Generate or Regenerate press it came from
  readonly batch: number;
  readonly tags: readonly CandidateTag[];
  // a task that writes a caption instead of tags keeps it here, and then has no tags
  readonly text: string | null;
  // made while previews were on, or with its Generate preview button
  preview: Preview | null;
  // preview cards show the prompt on one line until it's expanded
  expanded: boolean;
  // as an ISO date
  readonly createdAt: string;
};

type CandidateRow = {
  id: number;
  batch: number;
  tags_json: string;
  text: string | null;
  preview_json: string | null;
  expanded: 0 | 1;
  // SQLite's datetime, UTC without the T and Z
  created_at: string;
};

const fromRow = (row: CandidateRow): Candidate => ({
  id: row.id,
  batch: row.batch,
  tags: JSON.parse(row.tags_json),
  text: row.text,
  preview: row.preview_json ? JSON.parse(row.preview_json) : null,
  expanded: !!row.expanded,
  createdAt: `${row.created_at.replace(' ', 'T')}Z`,
});

// comma-separated terms, a candidate matches when every term is part of one of its tags, or of its caption for a
// caption candidate. spaces and underscores count the same, the way tags are written both ways
export const promptSearch = $state({ query: '' });

async function fetchCandidates(offset: number, limit: number) {
  const terms = parseTags(promptSearch.query).map((term) => tagKey(term).replace(/[\\%_]/g, '\\$&'));
  const rows = await db.select<CandidateRow[]>(
    `SELECT id, batch, tags_json, text, preview_json, expanded, created_at FROM prompt_candidates candidate
     WHERE NOT EXISTS (
         SELECT 1 FROM json_each($1) term
         WHERE NOT EXISTS (
             SELECT 1 FROM json_each(candidate.tags_json) tag
             WHERE REPLACE(LOWER(json_extract(tag.value, '$.value')), '_', ' ') LIKE '%' || term.value || '%' ESCAPE '\\')
           AND (candidate.text IS NULL
             OR REPLACE(LOWER(candidate.text), '_', ' ') NOT LIKE '%' || term.value || '%' ESCAPE '\\'))
     ORDER BY id DESC
     LIMIT $2 OFFSET $3`,
    [JSON.stringify(terms), limit, offset],
  );
  return rows.map(fromRow);
}

const feed = pagedFeed(fetchCandidates);
// the loaded pages, newest first
export const promptHistory = feed.feed;
export const loadMoreCandidates = feed.loadMore;
export const reloadCandidates = feed.reload;

// the newest batch, kept apart from the loaded pages since a search can hide it
export const batches = $state({ newest: -1 });

async function insert(candidate: Omit<Candidate, 'id' | 'createdAt'>) {
  const result = await db.execute('INSERT INTO prompt_candidates (batch, tags_json, text, preview_json, expanded) VALUES ($1, $2, $3, $4, $5)', [
    candidate.batch,
    JSON.stringify(candidate.tags),
    candidate.text,
    candidate.preview ? JSON.stringify(candidate.preview) : null,
    candidate.expanded ? 1 : 0,
  ]);
  return { ...candidate, id: result.lastInsertId!, createdAt: new Date().toISOString() };
}

export const newBatch = () => ++batches.newest;

// saved and shown on top, even when the search wouldn't match them, until the search changes.
// returns the shown copies, so previews filling in show up
export async function addCandidates(added: Omit<Candidate, 'id' | 'createdAt'>[]) {
  const saved: Candidate[] = [];
  for (const candidate of added) saved.push(await insert(candidate));
  promptHistory.items.unshift(...saved);
  return promptHistory.items.slice(0, saved.length);
}

// writes what can change after a candidate is made. a preview finishing after a search reloaded the pages updates
// the copy that's shown now
export async function saveCandidate(candidate: Candidate) {
  const { preview, expanded } = $state.snapshot(candidate);
  await db.execute('UPDATE prompt_candidates SET preview_json = $1, expanded = $2 WHERE id = $3', [
    preview ? JSON.stringify(preview) : null,
    expanded ? 1 : 0,
    candidate.id,
  ]);
  const shown = promptHistory.items.find((item) => item.id === candidate.id);
  if (shown && shown !== candidate) Object.assign(shown, { preview, expanded });
}

// a preview that was still being made when the app closed never will be
await db.execute(
  `UPDATE prompt_candidates SET preview_json = json_set(preview_json, '$.failed', 'Interrupted')
   WHERE preview_json IS NOT NULL AND json_extract(preview_json, '$.src') IS NULL AND json_extract(preview_json, '$.failed') IS NULL`,
);

// candidates from before they moved into the database, saved oldest first so the order stays
const savedBefore = await persisted('prompt-generator.json', { candidates: [] as Candidate[] });
for (const candidate of $state.snapshot(savedBefore.candidates).reverse()) {
  const { id: _, createdAt: __, ...rest } = candidate;
  const stalled = rest.preview && !rest.preview.src && !rest.preview.failed;
  // files from before captions were saved have no text field
  const migrated = { ...rest, text: rest.text ?? null };
  await insert(stalled ? { ...migrated, preview: { ...rest.preview!, failed: 'Interrupted' } } : migrated);
}
savedBefore.candidates = [];

const [newest] = await db.select<{ batch: number | null }[]>('SELECT MAX(batch) AS batch FROM prompt_candidates');
batches.newest = newest?.batch ?? -1;

// the Prompts page as it was left, kept between launches. the choices are checked against the page's own lists
// there, an empty Input starts from the main prompt and a missing preview size or setup from the main page's
export const promptPage = await persisted('prompts-page.json', {
  mode: 'generate' as string,
  tags: '',
  task: 'none' as string,
  predictMeta: false,
  appendCaption: false,
  rating: 'general' as string,
  length: 'long' as string,
  count: 4,
  columns: 3,
  previewsOn: false,
  previewSize: null as Resolution | null,
  previewSetup: null as GenerationSetup | null,
  // one candidate per row instead of cards, and rows with the same tags merged into one
  rows: false,
  merge: false,
  suggestQuery: '',
  suggestTypes: ['general', 'character', 'copyright', 'artist'] as RelatedTagType[],
});
