import { convertFileSrc } from '@tauri-apps/api/core';
import { appDataDir, join } from '@tauri-apps/api/path';
import { save } from '@tauri-apps/plugin-dialog';
import { BaseDirectory, copyFile, readFile } from '@tauri-apps/plugin-fs';

const base = appDataDir();

export async function imageUrl(relativePath: string) {
    return convertFileSrc(await join(await base, relativePath));
}

// through the browser's clipboard, the clipboard plugin can't copy images on Android. it only takes PNGs, other
// formats are drawn into one first
export async function copyImage(relativePath: string) {
    const bytes = await readFile(relativePath, { baseDir: BaseDirectory.AppData });
    let blob = new Blob([bytes], { type: relativePath.endsWith('.png') ? 'image/png' : 'application/octet-stream' });
    if (blob.type !== 'image/png') {
        const bitmap = await createImageBitmap(blob);
        try {
            const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
            canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
            blob = await canvas.convertToBlob({ type: 'image/png' });
        } finally {
            bitmap.close();
        }
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export async function saveImage(relativePath: string, fileName: string) {
    const path = await save({ defaultPath: fileName });
    if (path) await copyFile(relativePath, path, { fromPathBaseDir: BaseDirectory.AppData });
}
