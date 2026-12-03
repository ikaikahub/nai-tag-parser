import { db } from '.';
import type { Resolution } from '$lib/presets';

export type ImageRow = {
    id: number;
    generation_id: number;
    relative_path: string;
    seed: number;
    favourite: 0 | 1;
    width: number;
    height: number;
    prompt_text: string;
    // the history entry it shows up in, which differs for a grouped generation
    entry_id: number;
    created_at: string;
    // the request or workflow it ran with, as JSON
    parameters_json: string;
    // how many of the matching images have the same tags in any order
    prompt_count: number;
    tag_count: number;
    // the TIPO candidate it stands for, with its tags and Danbooru categories as JSON and any caption
    candidate_id: number | null;
    candidate_tags: string | null;
    candidate_text: string | null;
};

export type ImageFilter = {
    favourites: boolean;
    // every term has to appear inside at least one of the generation's tags, so "hair" finds "long hair"
    include: string[];
    // and none of these inside any of them
    exclude: string[];
    size: Resolution | null;
};

const FILTERED_IMAGES = `
    FROM images i
    JOIN generation_image gi ON gi.image_id = i.id
    JOIN generations g ON g.id = gi.generation_id
    LEFT JOIN prompt_candidates pc ON pc.image_id = i.id
    WHERE ($1 = 0 OR i.favourite = 1)
      AND NOT EXISTS (
          SELECT 1 FROM json_each($2) term
          WHERE NOT EXISTS (
              SELECT 1 FROM generation_tag gt JOIN tags t ON t.id = gt.tag_id
              WHERE gt.generation_id = g.id AND t.value LIKE '%' || term.value || '%' ESCAPE '\\'))
      AND NOT EXISTS (
          SELECT 1 FROM json_each($3) term JOIN generation_tag gt ON gt.generation_id = g.id JOIN tags t ON t.id = gt.tag_id
          WHERE t.value LIKE '%' || term.value || '%' ESCAPE '\\')
      AND ($4 IS NULL OR (g.width = $4 AND g.height = $5))`;

const filterParams = (filter: ImageFilter) => [
    filter.favourites ? 1 : 0,
    JSON.stringify(filter.include.map((term) => term.replace(/[\\%_]/g, '\\$&'))),
    JSON.stringify(filter.exclude.map((term) => term.replace(/[\\%_]/g, '\\$&'))),
    filter.size?.width ?? null,
    filter.size?.height ?? null,
];

// what the gallery can be sorted by, each from the most first unless it's flipped, settings from A to Z
export const GALLERY_SORTS = [
    { value: 'date', label: 'Date' },
    { value: 'settings', label: 'Settings' },
    { value: 'tags', label: 'Tags' },
    { value: 'size', label: 'Size' },
    { value: 'prompts', label: 'Images' },
] as const;

export type GallerySort = (typeof GALLERY_SORTS)[number]['value'];

// each sort's columns, the later ones settling ties of the earlier ones
const SORT_COLUMNS: Record<GallerySort, string[]> = {
    // the saved date, so old TIPO candidates that became entries later stay in their place
    date: ['created_at', 'id'],
    settings: ['model_name', 'steps'],
    tags: ['tag_count'],
    size: ['width * height'],
    prompts: ['prompt_count'],
};

// the model and steps are in the saved request, a NovelAI one names the model and a ComfyUI workflow names its file.
// only looked up when sorting by them, since it reads every matching image's request
const MODEL_NAME = `(SELECT value FROM json_tree(g.parameters_json) WHERE key IN ('model', 'unet_name') AND type = 'text' LIMIT 1)`;
const STEPS = `(SELECT value FROM json_tree(g.parameters_json) WHERE key = 'steps' AND type = 'integer' LIMIT 1)`;

// a prompt's tags in any order, the same way merging tells prompts apart
const PROMPT_SET = `(SELECT group_concat(tag_id, ',') FROM (
    SELECT gt.tag_id FROM generation_tag gt WHERE gt.generation_id = g.id ORDER BY gt.tag_id))`;

// ties go newest first, and images of the same prompt stay next to each other so merging can put them in one row
export function listImages(
    filter: ImageFilter,
    sort: GallerySort,
    descending: boolean,
    offset: number,
    limit: number,
    includePromptCount = true,
) {
    const direction = descending ? 'DESC' : 'ASC';
    const bySettings = sort === 'settings';
    const withCounts = includePromptCount || sort === 'prompts';
    const order = `${SORT_COLUMNS[sort].map((column) => `${column} ${direction}`).join(', ')}${withCounts ? ', prompt_set' : ''}, id DESC`;
    return db.select<ImageRow[]>(
        `SELECT *${withCounts ? ', COUNT(*) OVER (PARTITION BY prompt_set) AS prompt_count' : ''} FROM (
             SELECT i.id, gi.generation_id, i.relative_path, i.seed, i.favourite, g.width, g.height, g.prompt_text,
                    COALESCE(g.group_id, g.id) AS entry_id, g.created_at, g.parameters_json,
                    (SELECT COUNT(*) FROM generation_tag gt WHERE gt.generation_id = g.id) AS tag_count,
                    pc.id AS candidate_id, pc.tags_json AS candidate_tags, pc.text AS candidate_text,
                    ${withCounts ? `${PROMPT_SET} AS prompt_set` : '1 AS prompt_count'},
                    ${bySettings ? MODEL_NAME : 'NULL'} AS model_name,
                    ${bySettings ? STEPS : 'NULL'} AS steps
             ${FILTERED_IMAGES}
         )
         ORDER BY ${order}
         LIMIT $6 OFFSET $7`,
        [...filterParams(filter), limit, offset],
    );
}

export async function countImages(filter: ImageFilter) {
    const [row] = await db.select<{ count: number }[]>(`SELECT COUNT(*) AS count ${FILTERED_IMAGES}`, filterParams(filter));
    return row.count;
}

export type ImageSelection = { all: boolean; ids: number[] };

export async function selectedImages(selection: ImageSelection, filter: ImageFilter) {
    if (!selection.all) {
        return db.select<Pick<ImageRow, 'id' | 'relative_path'>[]>(
            'SELECT id, relative_path FROM images WHERE id IN (SELECT value FROM json_each($1))',
            [JSON.stringify(selection.ids)],
        );
    }
    return db.select<Pick<ImageRow, 'id' | 'relative_path'>[]>(
        `SELECT i.id, i.relative_path ${FILTERED_IMAGES} AND i.id NOT IN (SELECT value FROM json_each($6))`,
        [...filterParams(filter), JSON.stringify(selection.ids)],
    );
}

// a generation goes once all its images do. only these images' own generations are looked at, a sweep of every
// generation without images would also catch one that another generation is still saving
export async function deleteImageRows(ids: number[]) {
    const list = JSON.stringify(ids);
    // the image links go with the generation, and the trigger removes the images
    await db.execute(
        `DELETE FROM generations
         WHERE id IN (SELECT generation_id FROM generation_image WHERE image_id IN (SELECT value FROM json_each($1)))
           AND NOT EXISTS (
               SELECT 1 FROM generation_image gi
               WHERE gi.generation_id = generations.id AND gi.image_id NOT IN (SELECT value FROM json_each($1)))`,
        [list],
    );
    // images of a generation that keeps others
    await db.execute('DELETE FROM generation_image WHERE image_id IN (SELECT value FROM json_each($1))', [list]);
}

export async function setFavourite(id: number, favourite: boolean) {
    await db.execute('UPDATE images SET favourite = $1 WHERE id = $2', [favourite ? 1 : 0, id]);
}

export async function toggleFavourite(image: Pick<ImageRow, 'id' | 'favourite'>) {
    const next = image.favourite ? 0 : 1;
    await setFavourite(image.id, next === 1);
    image.favourite = next;
}

export type SelectedEntry = Pick<ImageRow, 'id' | 'prompt_text' | 'parameters_json' | 'width' | 'height' | 'candidate_tags' | 'candidate_text'>;

// what making more of the selected images needs from each, in the order the gallery lists them by date
export async function selectedEntries(selection: ImageSelection, filter: ImageFilter) {
    const columns = 'i.id, g.prompt_text, g.parameters_json, g.width, g.height, pc.tags_json AS candidate_tags, pc.text AS candidate_text';
    if (!selection.all) {
        return db.select<SelectedEntry[]>(
            `SELECT ${columns} FROM images i
             JOIN generation_image gi ON gi.image_id = i.id
             JOIN generations g ON g.id = gi.generation_id
             LEFT JOIN prompt_candidates pc ON pc.image_id = i.id
             WHERE i.id IN (SELECT value FROM json_each($1))
             ORDER BY i.id DESC`,
            [JSON.stringify(selection.ids)],
        );
    }
    return db.select<SelectedEntry[]>(
        `SELECT ${columns} ${FILTERED_IMAGES} AND i.id NOT IN (SELECT value FROM json_each($6)) ORDER BY i.id DESC`,
        [...filterParams(filter), JSON.stringify(selection.ids)],
    );
}

// what using one image's prompt and settings needs
export async function imageSource(imageId: number) {
    const [row] = await db.select<{ generation_id: number; entry_id: number; prompt_text: string; seed: number }[]>(
        `SELECT g.id AS generation_id, COALESCE(g.group_id, g.id) AS entry_id, g.prompt_text, i.seed
         FROM images i
         JOIN generation_image gi ON gi.image_id = i.id
         JOIN generations g ON g.id = gi.generation_id
         WHERE i.id = $1`,
        [imageId],
    );
    return row;
}
