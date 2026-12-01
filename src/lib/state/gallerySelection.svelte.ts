import type { Attachment } from 'svelte/attachments';
import { SvelteSet } from 'svelte/reactivity';
import { countImages, type ImageSelection } from '$lib/db/images';
import { gallery, galleryQuery } from './history.svelte';

const allSelected = $state({ active: false, total: 0 });
const toggled = new SvelteSet<number>();
let anchor: number | null = null;

export const isSelected = (id: number) => allSelected.active !== toggled.has(id);

export const selectedCount = () => (allSelected.active ? allSelected.total - toggled.size : toggled.size);

function setSelected(id: number, selected: boolean) {
    if (selected !== allSelected.active) toggled.add(id);
    else toggled.delete(id);
}

export function toggle(id: number) {
    setSelected(id, !isSelected(id));
    anchor = id;
}

export function select(id: number) {
    setSelected(id, true);
    anchor = id;
}

export function selectRange(id: number) {
    const ids = gallery.feed.items.map((item) => item.id);
    const from = anchor === null ? -1 : ids.indexOf(anchor);
    const to = ids.indexOf(id);
    if (from === -1 || to === -1) return toggle(id);
    for (const rangeId of ids.slice(Math.min(from, to), Math.max(from, to) + 1)) setSelected(rangeId, true);
}

export async function selectAll() {
    allSelected.total = await countImages(galleryQuery());
    allSelected.active = true;
    toggled.clear();
}

export function clearSelection() {
    allSelected.active = false;
    toggled.clear();
    anchor = null;
}

export const currentSelection = (): ImageSelection => ({ all: allSelected.active, ids: [...toggled] });

// a merged row's images are picked together, all of them unless all of them already are
export function toggleMany(ids: readonly number[]) {
    const selected = !ids.every(isSelected);
    for (const id of ids) setSelected(id, selected);
    anchor = ids[0] ?? anchor;
}

const LONG_PRESS_MS = 500;
// a finger that moves further than this is scrolling, not pressing
const PRESS_SLOP_PX = 10;

// phones start selecting with a long press, like a photo gallery app. the tap that ends it isn't a click
export function longPress(onlongpress: () => void): Attachment<HTMLElement> {
    return (element) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        let start: { x: number; y: number } | null = null;
        let pressed = false;
        const cancel = () => {
            clearTimeout(timer);
            start = null;
        };
        const down = (e: PointerEvent) => {
            if (e.pointerType !== 'touch') return;
            pressed = false;
            start = { x: e.clientX, y: e.clientY };
            timer = setTimeout(() => {
                pressed = true;
                onlongpress();
            }, LONG_PRESS_MS);
        };
        const move = (e: PointerEvent) => {
            if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > PRESS_SLOP_PX) cancel();
        };
        const click = (e: MouseEvent) => {
            if (!pressed) return;
            pressed = false;
            e.preventDefault();
            e.stopPropagation();
        };
        const menu = (e: Event) => (start || pressed) && e.preventDefault();
        element.addEventListener('pointerdown', down);
        element.addEventListener('pointermove', move);
        element.addEventListener('pointerup', cancel);
        element.addEventListener('pointercancel', cancel);
        element.addEventListener('click', click, true);
        element.addEventListener('contextmenu', menu);
        return () => {
            cancel();
            element.removeEventListener('pointerdown', down);
            element.removeEventListener('pointermove', move);
            element.removeEventListener('pointerup', cancel);
            element.removeEventListener('pointercancel', cancel);
            element.removeEventListener('click', click, true);
            element.removeEventListener('contextmenu', menu);
        };
    };
}

// everything the filters show is picked, with none taken back out
export const allPicked = () => allSelected.active && toggled.size === 0;
