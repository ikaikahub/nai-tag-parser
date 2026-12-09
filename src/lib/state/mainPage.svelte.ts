import { goto } from '$app/navigation';
import { tick } from 'svelte';
import { prompt } from './generate.svelte';
import { fromOldSyntax } from '$lib/oldPromptSyntax';
import { withSavedCharacterTags } from './overlays.svelte';

// the Generate page hands these over while it's mounted. other tabs use a prompt through them, so Ctrl+Z in the
// prompt box can bring back the one it replaced
type MainPage = { readonly overwrite: (text: string) => void; readonly goToEntry: (entryId: number) => void };

let mainPage: MainPage | null = null;

// returns the cleanup for when the page unmounts
export function registerMainPage(page: MainPage) {
  mainPage = page;
  return () => {
    if (mainPage === page) mainPage = null;
  };
}

// rewrites the Generate page's prompt, as an edit Ctrl+Z can take back while the page is open
export function editPrompt(text: string) {
  if (text === prompt.text) return;
  if (mainPage) mainPage.overwrite(text);
  else prompt.text = text;
}

// puts the text in the prompt box and switches to the Generate tab, scrolled to an image of its history when given
export async function usePrompt(text: string, entryId: number | null) {
  await goto('/');
  // a Generate tab that wasn't open yet mounts with this navigation
  await tick();
  text = withSavedCharacterTags(fromOldSyntax(text));
  if (mainPage) mainPage.overwrite(text);
  else prompt.text = text;
  if (entryId !== null) mainPage?.goToEntry(entryId);
}
