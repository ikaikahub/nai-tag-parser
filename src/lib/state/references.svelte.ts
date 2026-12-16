import { BaseDirectory, mkdir, readFile, remove, writeFile } from '@tauri-apps/plugin-fs';
import { maxSamples } from '$lib/presets';
import { animaModel } from '$lib/comfy';
import { generationSettings } from './generate.svelte';
import { persisted } from './persisted.svelte';

// an image to start from or keep a character from, by its path under the app's data folder. strength is how much of
// the base image gets redrawn, or how strongly the reference holds
export type ImageReference = { path: string; strength: number };

export type ReferenceImages = { base: ImageReference | null; character: ImageReference | null };

export type ReferenceKind = keyof ReferenceImages;

// NovelAI's Image2Image starts at 0.7, the IP-Adapter node at 1
const DEFAULT_STRENGTH: Record<ReferenceKind, number> = { base: 0.7, character: 1 };

// uploaded images are copied here, generated ones are used where they are
const UPLOAD_DIR = 'references';

// kept apart from the generation settings, so a backup or another device doesn't get paths to files it doesn't have
export const referenceImages = await persisted<ReferenceImages>('references.json', { base: null, character: null });

// an uploaded copy goes once nothing uses it
async function release(reference: ImageReference | null) {
  if (!reference?.path.startsWith(`${UPLOAD_DIR}/`)) return;
  await remove(reference.path, { baseDir: BaseDirectory.AppData }).catch(() => {});
}

// the base image's shape at about the pixels the current size has, in steps of 64 like the size presets
async function fittedSize(path: string) {
  const bitmap = await createImageBitmap(new Blob([await readFile(path, { baseDir: BaseDirectory.AppData })]));
  const { width, height } = bitmap;
  bitmap.close();
  const scale = Math.sqrt((generationSettings.size.width * generationSettings.size.height) / (width * height));
  const fitted = (side: number) => Math.max(64, Math.round((side * scale) / 64) * 64);
  return { width: fitted(width), height: fitted(height) };
}

// a new image keeps the strength the last one had. the size follows a base image's shape, like NovelAI's does
export async function setReference(kind: ReferenceKind, path: string) {
  const previous = referenceImages[kind];
  if (kind === 'base') {
    const size = await fittedSize(path);
    generationSettings.size = size;
    generationSettings.samples = Math.min(generationSettings.samples, maxSamples(size.width, size.height, !!animaModel(generationSettings.model)));
  }
  referenceImages[kind] = { path, strength: previous?.strength ?? DEFAULT_STRENGTH[kind] };
  if (previous?.path !== path) await release(previous);
}

export async function uploadReference(kind: ReferenceKind, file: File) {
  await mkdir(UPLOAD_DIR, { baseDir: BaseDirectory.AppData, recursive: true });
  const extension = file.name.match(/\.(\w+)$/)?.[1]?.toLowerCase() ?? 'png';
  const path = `${UPLOAD_DIR}/${crypto.randomUUID()}.${extension}`;
  await writeFile(path, new Uint8Array(await file.arrayBuffer()), { baseDir: BaseDirectory.AppData });
  await setReference(kind, path);
}

export async function clearReference(kind: ReferenceKind) {
  const previous = referenceImages[kind];
  referenceImages[kind] = null;
  await release(previous);
}
