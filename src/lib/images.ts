import { convertFileSrc } from '@tauri-apps/api/core';
import { appDataDir, join } from '@tauri-apps/api/path';
import { save } from '@tauri-apps/plugin-dialog';
import { BaseDirectory, copyFile, readFile } from '@tauri-apps/plugin-fs';
import { androidBridge } from './android';

const base = appDataDir();

export async function imageUrl(relativePath: string) {
    return convertFileSrc(await join(await base, relativePath));
}

// Android goes through its bridge. elsewhere it's the browser's clipboard, which only takes PNGs, so other formats
// are drawn into one first
export async function copyImage(relativePath: string) {
    const android = androidBridge();
    if (android) return android.copyImage(await join(await base, relativePath));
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

// straight to the gallery on Android, elsewhere it asks where. false when nothing was saved
export async function saveImage(relativePath: string, fileName: string) {
    const android = androidBridge();
    if (android) return android.saveToGallery(await join(await base, relativePath));
    const path = await save({ defaultPath: fileName });
    if (!path) return false;
    await copyFile(relativePath, path, { fromPathBaseDir: BaseDirectory.AppData });
    return true;
}
