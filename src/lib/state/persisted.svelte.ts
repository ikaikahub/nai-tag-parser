import { load } from '@tauri-apps/plugin-store';

export async function persisted<T extends object>(file: string, defaults: T): Promise<T> {
    const store = await load(file, { autoSave: 100 });
    const state = $state({ ...structuredClone(defaults), ...Object.fromEntries(await store.entries()) } as T);
    const lastSaved = new Map(
        Object.entries($state.snapshot(state) as object).map(([key, value]) => [key, JSON.stringify(value)]),
    );

    $effect.root(() => {
        $effect(() => {
            for (const [key, value] of Object.entries($state.snapshot(state) as object)) {
                const serialized = JSON.stringify(value);
                if (lastSaved.get(key) === serialized) continue;
                lastSaved.set(key, serialized);
                store.set(key, value);
            }
        });
    });

    return state;
}
