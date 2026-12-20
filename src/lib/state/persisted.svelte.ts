import { load } from '@tauri-apps/plugin-store';

const flushers = new WeakMap<object, () => Promise<void>>();

export async function flushPersisted(state: object) {
    const flush = flushers.get(state);
    if (!flush) throw new Error('Unknown persistent state');
    await flush();
}

export async function persisted<T extends object>(file: string, defaults: T): Promise<T> {
    const store = await load(file, { autoSave: 100 });
    const state = $state({ ...structuredClone(defaults), ...Object.fromEntries(await store.entries()) } as T);
    const lastSaved = new Map(
        Object.entries($state.snapshot(state) as object).map(([key, value]) => [key, JSON.stringify(value)]),
    );

    // Serialize snapshots so a delayed autosave cannot enqueue older values after an import.
    let pending = Promise.resolve();
    function write(flush = false) {
        const entries = Object.entries($state.snapshot(state) as object);
        const result = pending.then(async () => {
            for (const [key, value] of entries) {
                const serialized = JSON.stringify(value);
                if (lastSaved.get(key) === serialized) continue;
                await store.set(key, value);
                lastSaved.set(key, serialized);
            }
            if (flush) await store.save();
        });
        pending = result.catch((error) => console.error('Could not persist', file, error));
        return result;
    }

    flushers.set(state, () => write(true));
    $effect.root(() => {
        $effect(() => { void write(); });
    });

    return state;
}
