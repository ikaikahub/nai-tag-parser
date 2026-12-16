import { I as snapshot } from "./internal.js";
import { Gt as buildPrompt, Ir as SvelteMap, N as saveGeneration, Pt as persisted, Y as db, a as buildGeneration, an as parseTags, bt as setupFor, ft as generationSettings, in as joinTags, nn as formatTags } from "./check.js";
// src/lib/state/promptGenerator.svelte.ts
var fromRow = (row) => ({
	id: row.id,
	batch: row.batch,
	tags: JSON.parse(row.tags_json),
	text: row.text,
	preview: row.preview_json ? JSON.parse(row.preview_json) : null,
	expanded: !!row.expanded,
	createdAt: `${row.created_at.replace(" ", "T")}Z`,
	imageId: row.image_id
});
var CANDIDATE_COLUMNS = "id, batch, tags_json, text, preview_json, expanded, created_at, image_id";
var batches = { newest: -1 };
var latestBatch = { items: [] };
var previewProgress = new SvelteMap();
var candidateActions = {
	generatePreview: null,
	generateFromTags: null
};
async function getCandidate(id) {
	const [row] = await db.select(`SELECT ${CANDIDATE_COLUMNS} FROM prompt_candidates WHERE id = $1`, [id]);
	return row ? fromRow(row) : null;
}
async function insert(candidate) {
	const result = await db.execute("INSERT INTO prompt_candidates (batch, tags_json, text, preview_json, expanded) VALUES ($1, $2, $3, $4, $5)", [
		candidate.batch,
		JSON.stringify(candidate.tags),
		candidate.text,
		candidate.preview ? JSON.stringify(candidate.preview) : null,
		candidate.expanded ? 1 : 0
	]);
	return {
		...candidate,
		id: result.lastInsertId,
		createdAt: (/* @__PURE__ */ new Date()).toISOString(),
		imageId: null
	};
}
var newBatch = () => ++batches.newest;
async function addCandidates(added) {
	const saved = [];
	for (const candidate of added) saved.push(await insert(candidate));
	if (saved[0] && saved[0].batch !== latestBatch.items[0]?.batch) latestBatch.items = [];
	latestBatch.items.unshift(...saved);
	return latestBatch.items.slice(0, saved.length);
}
async function saveCandidate(candidate) {
	const tmp = candidate, preview = tmp.preview, expanded = tmp.expanded, imageId = tmp.imageId;
	await db.execute("UPDATE prompt_candidates SET preview_json = $1, expanded = $2, image_id = $3 WHERE id = $4", [
		preview ? JSON.stringify(preview) : null,
		expanded ? 1 : 0,
		imageId,
		candidate.id
	]);
	const shown = latestBatch.items.find((item) => item.id === candidate.id);
	if (shown && shown !== candidate) Object.assign(shown, {
		preview,
		expanded,
		imageId
	});
}
await db.execute(`UPDATE prompt_candidates SET preview_json = json_set(preview_json, '$.failed', 'Interrupted')
   WHERE preview_json IS NOT NULL AND json_extract(preview_json, '$.src') IS NULL AND json_extract(preview_json, '$.failed') IS NULL`);
var savedBefore = await persisted("prompt-generator.json", { candidates: [] });
for (const candidate of snapshot(savedBefore.candidates).reverse()) {
	const { id: _, createdAt: __, imageId: ___, ...rest } = candidate;
	const stalled = rest.preview && !rest.preview.src && !rest.preview.failed;
	const migrated = {
		...rest,
		text: rest.text ?? null
	};
	await insert(stalled ? {
		...migrated,
		preview: {
			...rest.preview,
			failed: "Interrupted"
		}
	} : migrated);
}
savedBefore.candidates = [];
var [newest] = await db.select("SELECT MAX(batch) AS batch FROM prompt_candidates");
batches.newest = newest?.batch ?? -1;
latestBatch.items = (await db.select(`SELECT ${CANDIDATE_COLUMNS} FROM prompt_candidates WHERE batch = $1 ORDER BY id DESC`, [batches.newest])).map(fromRow);
async function linkOldCandidates() {
	const rows = await db.select(`SELECT ${CANDIDATE_COLUMNS} FROM prompt_candidates WHERE image_id IS NULL ORDER BY id`);
	for (const candidate of rows.map(fromRow)) {
		let imageId = candidate.preview?.image?.id ?? null;
		if (imageId === null) {
			const tags = formatTags(candidate.tags.map((tag) => tag.category === "artist" ? `@${tag.value}` : tag.value));
			const promptText = [candidate.text === null || candidate.tags.length ? tags : "", candidate.text].filter(Boolean).join("\n");
			const size = candidate.preview?.size ?? { ...generationSettings.size };
			const setup = candidate.preview?.setup ?? setupFor(generationSettings.model);
			const record = buildGeneration({
				promptText,
				size,
				samples: 1,
				setup
			});
			const built = buildPrompt(promptText);
			const entryTags = parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
			const seed = "parameters" in record ? record.parameters.seed : 0;
			const { generationId, imageIds } = await saveGeneration(record, promptText, size, entryTags, [{
				path: "",
				seed
			}]);
			await db.execute("UPDATE generations SET created_at = $1 WHERE id = $2", [candidate.createdAt, generationId]);
			imageId = imageIds[0];
		}
		await db.execute("UPDATE prompt_candidates SET image_id = $1 WHERE id = $2", [imageId, candidate.id]);
	}
	return rows.length;
}
var promptPage = await persisted("prompts-page.json", {
	tags: "",
	task: "none",
	predictMeta: false,
	appendCaption: false,
	rating: "general",
	length: "long",
	count: 4,
	previewsOn: false,
	previewSize: null,
	suggestQuery: "",
	suggestTypes: [
		"general",
		"character",
		"copyright",
		"artist"
	]
});
export { linkOldCandidates as a, promptPage as c, latestBatch as i, saveCandidate as l, candidateActions as n, newBatch as o, getCandidate as r, previewProgress as s, addCandidates as t };
