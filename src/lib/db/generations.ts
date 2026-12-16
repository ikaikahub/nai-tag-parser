import { db } from '.';
import type { ComfyWorkflow } from '$lib/comfy';
import type { GenerateRequest } from '$lib/napi';
import type { ImageRow } from './images';
import { ensureTags } from './tags';

export type GenerationImage = Pick<ImageRow, 'id' | 'relative_path' | 'seed' | 'favourite'>;
export type GenerationRow = {
    id: number;
    width: number;
    height: number;
    // the prompt as it was written, the first generation's for a group made from several prompts
    prompt_text: string;
    images: GenerationImage[];
};

// a group is listed as one entry under its first generation's id, so the id stays the same while it grows
export async function listGenerations(offset: number, limit: number): Promise<GenerationRow[]> {
    const rows = await db.select<(Omit<GenerationRow, 'images'> & { images: string })[]>(
        `SELECT COALESCE(g.group_id, g.id) AS id, MIN(g.width) AS width, MIN(g.height) AS height,
                COALESCE(MAX(CASE WHEN g.group_id IS NULL THEN g.prompt_text END), MIN(g.prompt_text)) AS prompt_text,
                json_group_array(json_object(
                    'id', i.id, 'relative_path', i.relative_path, 'seed', i.seed, 'favourite', i.favourite)) AS images
         FROM generations g
         JOIN generation_image gi ON gi.generation_id = g.id
         JOIN images i ON i.id = gi.image_id
         -- the old favourite prompts have an image row without a file, they only show in the gallery
         WHERE i.relative_path <> ''
         GROUP BY COALESCE(g.group_id, g.id)
         ORDER BY COALESCE(g.group_id, g.id) DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
    );
    return rows.map((row) => ({
        ...row,
        images: (JSON.parse(row.images) as GenerationImage[]).sort((a, b) => a.id - b.id),
    }));
}

// the prompts of the old favourites already in the gallery, which have an image row without a file
export async function imagelessPromptTexts() {
    const rows = await db.select<{ prompt_text: string }[]>(
        `SELECT DISTINCT g.prompt_text
         FROM generations g
         JOIN generation_image gi ON gi.generation_id = g.id
         JOIN images i ON i.id = gi.image_id
         WHERE i.relative_path = ''`,
    );
    return new Set(rows.map((row) => row.prompt_text));
}

export async function saveGeneration(
    record: GenerationRecord,
    promptText: string,
    size: { width: number; height: number },
    tags: string[],
    images: { path: string; seed: number }[],
    groupId: number | null = null,
    seconds: number | null = null,
) {
    const generation = await db.execute(
        'INSERT INTO generations (parameters_json, prompt_text, width, height, group_id, seconds) VALUES ($1, $2, $3, $4, $5, $6)',
        [JSON.stringify(record), promptText, size.width, size.height, groupId, seconds],
    );
    const generationId = generation.lastInsertId!;

    try {
        const tagIds = await ensureTags(tags);
        if (tagIds.length) {
            const rows = tagIds.map((_, i) => `($1, $${i + 2})`).join(', ');
            await db.execute(`INSERT INTO generation_tag (generation_id, tag_id) VALUES ${rows}`, [generationId, ...tagIds]);
        }

        // in the order the images were given
        const imageIds: number[] = [];
        for (const image of images) {
            const row = await db.execute('INSERT INTO images (relative_path, seed) VALUES ($1, $2)', [image.path, image.seed]);
            await db.execute('INSERT INTO generation_image (generation_id, image_id) VALUES ($1, $2)', [
                generationId,
                row.lastInsertId!,
            ]);
            imageIds.push(row.lastInsertId!);
        }

        return { generationId, imageIds };
    } catch (error) {
        await db.execute('DELETE FROM generations WHERE id = $1', [generationId]).catch(() => {});
        throw error;
    }
}

export type SearchResult = {
    id: number;
    // the history entry it shows up in, which differs for a grouped generation
    entry_id: number;
    prompt_text: string;
    width: number;
    height: number;
    relative_path: string;
};

// every term has to appear inside at least one of the generation's tags, so "hair" finds "long hair"
export function searchGenerations(terms: string[], offset: number, limit: number) {
    const escaped = terms.map((term) => term.replace(/[\\%_]/g, '\\$&'));
    return db.select<SearchResult[]>(
        `SELECT g.id, COALESCE(g.group_id, g.id) AS entry_id, g.prompt_text, g.width, g.height,
                (SELECT i.relative_path FROM generation_image gi JOIN images i ON i.id = gi.image_id
                 WHERE gi.generation_id = g.id ORDER BY i.id LIMIT 1) AS relative_path
         FROM generations g
         WHERE EXISTS (SELECT 1 FROM generation_image gi WHERE gi.generation_id = g.id)
           AND NOT EXISTS (
               SELECT 1 FROM json_each($1) term
               WHERE NOT EXISTS (
                   SELECT 1 FROM generation_tag gt JOIN tags t ON t.id = gt.tag_id
                   WHERE gt.generation_id = g.id AND t.value LIKE '%' || term.value || '%' ESCAPE '\\'))
         ORDER BY g.id DESC
         LIMIT $2 OFFSET $3`,
        [JSON.stringify(escaped), limit, offset],
    );
}

export type ComfyRecord = {
    backend: 'comfyui';
    prompt: string;
    negative: string;
    workflow: ComfyWorkflow;
};

export type GenerationRecord = GenerateRequest | ComfyRecord;

export const isComfyRecord = (record: GenerationRecord): record is ComfyRecord => 'backend' in record;

export type GenerationDetails = {
    createdAt: string;
    promptText: string;
    record: GenerationRecord;
    // null for ones made before it was saved, and prompts saved without an image
    seconds: number | null;
};

export async function getGenerationDetails(id: number): Promise<GenerationDetails> {
    const [row] = await db.select<{ created_at: string; prompt_text: string; parameters_json: string; seconds: number | null }[]>(
        'SELECT created_at, prompt_text, parameters_json, seconds FROM generations WHERE id = $1',
        [id],
    );
    return { createdAt: row.created_at, promptText: row.prompt_text, record: JSON.parse(row.parameters_json), seconds: row.seconds };
}
