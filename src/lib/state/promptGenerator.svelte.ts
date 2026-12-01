import { SvelteMap } from 'svelte/reactivity';
import { db } from '$lib/db';
import { saveGeneration } from '$lib/db/generations';
import { buildGeneration } from '$lib/generation';
import { buildPrompt } from '$lib/prompt';
import { formatTags, joinTags, parseTags } from '$lib/tags';
import type { Resolution } from '$lib/presets';
import type { RelatedTagType, TagCategory } from '$lib/tagSuggestions';
import type { GenerationRecord } from '$lib/db/generations';
import { generationSettings, setupFor, type GenerationSetup } from './generate.svelte';
import type { GenerationProgress } from './generationTimes.svelte';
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
  // a saved request to make again with this seed, in place of one built from the setup
  readonly record?: GenerationRecord;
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
  // the gallery image that stands for it, a no-image entry until its preview replaces it
  imageId: number | null;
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
  image_id: number | null;
};

const fromRow = (row: CandidateRow): Candidate => ({
  id: row.id,
  batch: row.batch,
  tags: JSON.parse(row.tags_json),
  text: row.text,
  preview: row.preview_json ? JSON.parse(row.preview_json) : null,
  expanded: !!row.expanded,
  createdAt: `${row.created_at.replace(' ', 'T')}Z`,
  imageId: row.image_id,
});

const CANDIDATE_COLUMNS = 'id, batch, tags_json, text, preview_json, expanded, created_at, image_id';

// the newest batch number, and its candidates, which Regenerate works on. the candidates themselves show in the
// gallery through their entries
export const batches = $state({ newest: -1 });
export const latestBatch = $state({ items: [] as Candidate[] });

// the previews queued or running, by candidate, so the gallery can show their progress
export const previewProgress = new SvelteMap<number, GenerationProgress>();

// the Gallery's way of asking for a candidate's preview, and the Tags tab's for images from tag lists, which the
// TIPO sidebar handles while it's mounted
export const candidateActions = $state({
  generatePreview: null as ((candidateId: number) => void) | null,
  generateFromTags: null as ((tagLists: CandidateTag[][]) => Promise<void>) | null,
});

export async function getCandidate(id: number) {
  const [row] = await db.select<CandidateRow[]>(`SELECT ${CANDIDATE_COLUMNS} FROM prompt_candidates WHERE id = $1`, [id]);
  return row ? fromRow(row) : null;
}

async function insert(candidate: Omit<Candidate, 'id' | 'createdAt' | 'imageId'>): Promise<Candidate> {
  const result = await db.execute('INSERT INTO prompt_candidates (batch, tags_json, text, preview_json, expanded) VALUES ($1, $2, $3, $4, $5)', [
    candidate.batch,
    JSON.stringify(candidate.tags),
    candidate.text,
    candidate.preview ? JSON.stringify(candidate.preview) : null,
    candidate.expanded ? 1 : 0,
  ]);
  return { ...candidate, id: result.lastInsertId!, createdAt: new Date().toISOString(), imageId: null };
}

export const newBatch = () => ++batches.newest;

// a new batch takes over as the latest one. returns the reactive copies, so previews filling in show up
export async function addCandidates(added: Omit<Candidate, 'id' | 'createdAt' | 'imageId'>[]) {
  const saved: Candidate[] = [];
  for (const candidate of added) saved.push(await insert(candidate));
  if (saved[0] && saved[0].batch !== latestBatch.items[0]?.batch) latestBatch.items = [];
  latestBatch.items.unshift(...saved);
  return latestBatch.items.slice(0, saved.length);
}

// writes what can change after a candidate is made, and to the latest batch's copy when it's a different object
export async function saveCandidate(candidate: Candidate) {
  const { preview, expanded, imageId } = $state.snapshot(candidate);
  await db.execute('UPDATE prompt_candidates SET preview_json = $1, expanded = $2, image_id = $3 WHERE id = $4', [
    preview ? JSON.stringify(preview) : null,
    expanded ? 1 : 0,
    imageId,
    candidate.id,
  ]);
  const shown = latestBatch.items.find((item) => item.id === candidate.id);
  if (shown && shown !== candidate) Object.assign(shown, { preview, expanded, imageId });
}

// a preview that was still being made when the app closed never will be
await db.execute(
  `UPDATE prompt_candidates SET preview_json = json_set(preview_json, '$.failed', 'Interrupted')
   WHERE preview_json IS NOT NULL AND json_extract(preview_json, '$.src') IS NULL AND json_extract(preview_json, '$.failed') IS NULL`,
);

// candidates from before they moved into the database, saved oldest first so the order stays
const savedBefore = await persisted('prompt-generator.json', { candidates: [] as Candidate[] });
for (const candidate of $state.snapshot(savedBefore.candidates).reverse()) {
  const { id: _, createdAt: __, imageId: ___, ...rest } = candidate;
  const stalled = rest.preview && !rest.preview.src && !rest.preview.failed;
  // files from before captions were saved have no text field
  const migrated = { ...rest, text: rest.text ?? null };
  await insert(stalled ? { ...migrated, preview: { ...rest.preview!, failed: 'Interrupted' } } : migrated);
}
savedBefore.candidates = [];

const [newest] = await db.select<{ batch: number | null }[]>('SELECT MAX(batch) AS batch FROM prompt_candidates');
batches.newest = newest?.batch ?? -1;
latestBatch.items = (
  await db.select<CandidateRow[]>(`SELECT ${CANDIDATE_COLUMNS} FROM prompt_candidates WHERE batch = $1 ORDER BY id DESC`, [batches.newest])
).map(fromRow);

// candidates from before they had gallery entries get one, once. one with a preview is already in the gallery as
// that image, the rest become no-image entries dated when the candidate was made, so they don't all show as new
export async function linkOldCandidates() {
  const rows = await db.select<CandidateRow[]>(`SELECT ${CANDIDATE_COLUMNS} FROM prompt_candidates WHERE image_id IS NULL ORDER BY id`);
  for (const candidate of rows.map(fromRow)) {
    let imageId = candidate.preview?.image?.id ?? null;
    if (imageId === null) {
      const tags = formatTags(candidate.tags.map((tag) => (tag.category === 'artist' ? `@${tag.value}` : tag.value)));
      const promptText = [candidate.text === null || candidate.tags.length ? tags : '', candidate.text].filter(Boolean).join('\n');
      const size = candidate.preview?.size ?? { ...generationSettings.size };
      const setup = candidate.preview?.setup ?? setupFor(generationSettings.model);
      const record = buildGeneration({ promptText, size, samples: 1, setup });
      const built = buildPrompt(promptText);
      const entryTags = parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
      const seed = 'parameters' in record ? record.parameters.seed : 0;
      const { generationId, imageIds } = await saveGeneration(record, promptText, size, entryTags, [{ path: '', seed }]);
      await db.execute('UPDATE generations SET created_at = $1 WHERE id = $2', [candidate.createdAt, generationId]);
      imageId = imageIds[0];
    }
    await db.execute('UPDATE prompt_candidates SET image_id = $1 WHERE id = $2', [imageId, candidate.id]);
  }
  return rows.length;
}

// the Prompts page as it was left, kept between launches. the choices are checked against the page's own lists
// there, an empty Input starts from the main prompt and a missing preview size or setup from the main page's
export const promptPage = await persisted('prompts-page.json', {
  tags: '',
  task: 'none' as string,
  predictMeta: false,
  appendCaption: false,
  rating: 'general' as string,
  length: 'long' as string,
  count: 4,
  previewsOn: false,
  previewSize: null as Resolution | null,
  previewSetup: null as GenerationSetup | null,
  suggestQuery: '',
  suggestTypes: ['general', 'character', 'copyright', 'artist'] as RelatedTagType[],
});
