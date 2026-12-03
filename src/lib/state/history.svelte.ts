import { goto } from '$app/navigation';
import { listGenerations, type GenerationImage, type GenerationRow } from '$lib/db/generations';
import { deleteImageRows, listImages, selectedImages, type GallerySort, type ImageFilter, type ImageRow, type ImageSelection } from '$lib/db/images';
import { BaseDirectory, exists, remove } from '@tauri-apps/plugin-fs';
import { imageUrl } from '$lib/images';
import type { Resolution } from '$lib/presets';
import { parseTags } from '$lib/tags';
import { persisted } from './persisted.svelte';

const PAGE_SIZE = 30;

export type GalleryItem = ImageRow & { src: string };
export type HistoryImage = GenerationImage & { src: string; fileName: string };
export type HistoryEntry = Omit<GenerationRow, 'images'> & { images: HistoryImage[] };

// an empty path is an old favourite prompt that never had an image
const withSrc = async <T extends { relative_path: string }>(image: T) => ({
    ...image,
    src: image.relative_path ? await imageUrl(image.relative_path) : '',
});

const fileName = (path: string) => path.split('/').pop() ?? path;

export function pagedFeed<T>(fetchPage: (offset: number, limit: number) => Promise<T[]>) {
    const feed = $state({ items: [] as T[], loading: false, done: false });

    let version = 0;

    async function loadMore() {
        if (feed.loading || feed.done) return;
        const loadingVersion = version;
        feed.loading = true;
        try {
            const items = await fetchPage(feed.items.length, PAGE_SIZE);
            if (loadingVersion !== version) return;
            feed.items.push(...items);
            feed.done = items.length < PAGE_SIZE;
        } finally {
            if (loadingVersion === version) feed.loading = false;
        }
    }

    async function replaceItems(limit: number) {
        const reloadVersion = ++version;
        feed.loading = true;
        try {
            const items = await fetchPage(0, limit);
            if (reloadVersion !== version) return;
            feed.items = items;
            feed.done = items.length < limit;
        } finally {
            if (reloadVersion === version) feed.loading = false;
        }
    }

    const reload = () => replaceItems(PAGE_SIZE);
    const refresh = () => replaceItems(Math.max(feed.items.length, PAGE_SIZE));

    return { feed, loadMore, reload, refresh };
}

async function fetchHistory(offset: number, limit: number): Promise<HistoryEntry[]> {
    const rows = await listGenerations(offset, limit);
    return Promise.all(
        rows.map(async (row) => ({
            ...row,
            images: await Promise.all(
                row.images.map(async (image) => ({
                    ...image,
                    src: await imageUrl(image.relative_path),
                    fileName: fileName(image.relative_path),
                })),
            ),
        })),
    );
}

const historyFeed = pagedFeed(fetchHistory);
export const history = historyFeed.feed;
export const loadMoreHistory = historyFeed.loadMore;

export const historySelection = $state({
    entryId: null as number | null,
    enlargedImageId: null as number | null,
});

export async function reloadHistory() {
    historySelection.entryId = null;
    historySelection.enlargedImageId = null;
    await historyFeed.reload();
    historySelection.entryId = history.items[0]?.id ?? null;
}

export const galleryDirty = $state({ value: false });

export async function addNewestHistory() {
    const [entry] = await fetchHistory(0, 1);
    if (entry && entry.id !== history.items[0]?.id) {
        history.items.unshift(entry);
        galleryDirty.value = true;
    }
}

// picks up a group that got another image, wherever it sits in the loaded list
export const refreshHistory = historyFeed.refresh;

const defaultGalleryFilter = () => ({
    favourites: false,
    include: '',
    exclude: '',
    size: null as Resolution | null,
});

export const galleryFilter = $state(defaultGalleryFilter());

// one image per row instead of cards, and rows with the same tags merged into one
export const galleryView = await persisted('gallery-view.json', {
    rows: false,
    merge: false,
    columns: null as number | null,
    sortBy: 'date' as GallerySort,
    sortDescending: true,
});

// picking the column it's already sorted by flips the direction, a new one starts from the most, settings from A
export function sortGalleryBy(column: GallerySort) {
    if (galleryView.sortBy === column) galleryView.sortDescending = !galleryView.sortDescending;
    else Object.assign(galleryView, { sortBy: column, sortDescending: column !== 'settings' });
}

export const resetGalleryFilter = () => Object.assign(galleryFilter, defaultGalleryFilter());

// an image the gallery should scroll to once it shows
export const galleryTarget = $state({ imageId: null as number | null });

// the filters are cleared, so the image is sure to be listed
export async function seeInGallery(imageId: number) {
    resetGalleryFilter();
    galleryTarget.imageId = imageId;
    await goto('/history');
}

export function galleryQuery(): ImageFilter {
    return {
        favourites: galleryFilter.favourites,
        include: parseTags(galleryFilter.include),
        exclude: parseTags(galleryFilter.exclude),
        size: galleryFilter.size,
    };
}

export const gallery = pagedFeed(async (offset, limit) =>
    Promise.all(
        (
            await listImages(
                galleryQuery(),
                galleryView.sortBy,
                galleryView.sortDescending,
                offset,
                limit,
                galleryView.rows || galleryView.sortBy === 'prompts',
            )
        ).map(withSrc),
    ),
);

export async function deleteImages(selection: ImageSelection) {
    const images = await selectedImages(selection, galleryQuery());
    await deleteImageRows(images.map((image) => image.id));
    for (const { relative_path } of images) {
        // an empty path would point at the app's whole data folder
        if (relative_path && await exists(relative_path, { baseDir: BaseDirectory.AppData })) {
            await remove(relative_path, { baseDir: BaseDirectory.AppData });
        }
    }
    await Promise.all([gallery.reload(), reloadHistory()]);
    return images.length;
}
