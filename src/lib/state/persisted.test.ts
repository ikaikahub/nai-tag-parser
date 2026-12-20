import { expect, test, vi } from 'vitest';
import { persisted, flushPersisted } from './persisted.svelte';

const store = vi.hoisted(() => ({
    entries: async () => [],
    set: vi.fn(async (_key: string, _value: unknown) => {}),
    save: vi.fn(async () => {}),
}));
vi.mock('@tauri-apps/plugin-store', () => ({ load: async () => store }));

test('an explicit save retries failed writes and includes nested changes', async () => {
    const state = await persisted('test.json', { tags: [] as string[] });
    state.tags.push('sky');
    store.set.mockRejectedValueOnce(new Error('write failed'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
        await expect(flushPersisted(state)).rejects.toThrow('write failed');
        await flushPersisted(state);
        expect(store.set).toHaveBeenLastCalledWith('tags', ['sky']);
        expect(store.save).toHaveBeenCalledOnce();
    } finally {
        log.mockRestore();
    }
});
