export function parseTags(text: string) {
    const tags = text
        .split(/[,\n]/)
        .map((t) => t.trim())
        .filter(Boolean);
    return [...new Set(tags)];
}

export function formatTags(tags: string[]) {
    return tags.join(', ');
}

export function joinTags(...parts: string[]) {
    return parts
        .map((p) => p.trim().replace(/,$/, ''))
        .filter(Boolean)
        .join(', ');
}

// the same tag written with spaces or underscores, in any case, is the same key
export const tagKey = (tag: string) => tag.trim().toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ');

// items with the same tags in any order, each group in the order its items came in and placed where its first one
// was. reordered marks the ones whose tags come in another order than the group's first
export function groupSameTags<T>(items: readonly T[], tagsOf: (item: T) => readonly string[]) {
    const groups = new Map<string, { order: string; members: { item: T; reordered: boolean }[] }>();
    for (const item of items) {
        const keys = [...new Set(tagsOf(item).map(tagKey).filter(Boolean))];
        const order = keys.join(',');
        const group = groups.get(keys.toSorted().join(','));
        if (group) group.members.push({ item, reordered: order !== group.order });
        else groups.set(keys.toSorted().join(','), { order, members: [{ item, reordered: false }] });
    }
    return [...groups.values()].map((group) => group.members);
}
