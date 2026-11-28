import { persisted } from './persisted.svelte';

const MAX_RECENT = 5;

// the last few picks of each dropdown that asks for it, newest first
const recent = await persisted('recent-choices.json', { byList: {} as Record<string, (string | number)[]> });

export const recentChoices = (list: string) => recent.byList[list] ?? [];

export function rememberChoice(list: string, value: string | number) {
  recent.byList[list] = [value, ...recentChoices(list).filter((previous) => previous !== value)].slice(0, MAX_RECENT);
}
