<script lang="ts" module>
  // the mounted dialog, which the Add overlay button opens with the prompt's suggestions
  let opener: ((selected: string | null) => void) | null = null;

  // with selected text its tags are filled in, without it the prompt's characters and overlays are offered
  export function openCreateOverlay(selected: string | null = null) {
    opener?.(selected);
  }
</script>

<script lang="ts">
  import { listen } from '@tauri-apps/api/event';
  import { onMount } from 'svelte';
  import { Button } from '$lib/components/ui/button/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  import Dialog from './Dialog.svelte';
  import PromptEditor from './PromptEditor.svelte';
  import { bareTag } from '$lib/overlayText';
  import { characterTags, genderOf, isGenderWord, parsePrompt } from '$lib/prompt';
  import { tagCategories, type TagCategory } from '$lib/tagSuggestions';
  import { parseTags } from '$lib/tags';
  import { prompt } from '$lib/state/generate.svelte';
  import { editPrompt } from '$lib/state/mainPage.svelte';
  import {
    isCharacterType,
    overlayStore,
    overlaySuggestions,
    saveOverlay,
    type OverlaySuggestion,
    type OverlayType,
  } from '$lib/state/overlays.svelte';

  const TYPES: readonly { readonly value: OverlayType; readonly label: string }[] = [
    { value: 'template', label: 'Template' },
    { value: 'female', label: 'Girl' },
    { value: 'male', label: 'Boy' },
    { value: 'other', label: 'Other gender' },
    { value: 'tags', label: 'Tags' },
  ];
  const sameKind = (first: OverlayType, second: OverlayType) => first === second || (isCharacterType(first) && isCharacterType(second));

  // a text field's selection isn't in the page's
  function selectedText() {
    const field = document.activeElement;
    if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) {
      return field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0);
    }
    return getSelection()?.toString() ?? '';
  }

  // the system's own menus offer Create overlay for selected text: WebView2's right-click menu sends the text it had
  // selected, Android's selection toolbar asks the page for it. see lib.rs and MainActivity.kt
  onMount(() => {
    opener = startCreate;
    const fromToolbar = () => {
      const text = selectedText();
      if (text.trim()) startCreate(text);
    };
    addEventListener('createoverlayfromselection', fromToolbar);
    const unlisten = listen<string>('create-overlay', ({ payload }) => startCreate(payload));
    return () => {
      if (opener === startCreate) opener = null;
      removeEventListener('createoverlayfromselection', fromToolbar);
      unlisten.then((stop) => stop());
    };
  });

  let dialogOpen = $state(false);
  let nameInput = $state('');
  let nameField = $state<HTMLInputElement | null>(null);
  let tagsInput = $state('');
  let tagsSelection = $state({ start: 0, end: 0 });
  let tagsEditor = $state<PromptEditor>();
  let type = $state<OverlayType>('tags');
  // the Danbooru lookup only picks a type for a dialog that's still the same one and wasn't picked in by hand
  let openCount = 0;
  let typePicked = false;

  const trimmedName = $derived(nameInput.trim());
  const nameTaken = $derived(overlayStore.overlays.some((overlay) => overlay.name === trimmedName));

  // the name field is focused as the dialog opens, so the dialog leaves focus where it is
  $effect(() => {
    nameField?.focus();
  });

  // the prompt the suggestions come from, empty when the dialog is for selected text
  let source = $state('');
  let categories = $state<ReadonlyMap<string, TagCategory>>(new Map());
  let picked = $state<OverlaySuggestion | null>(null);

  const suggestions = $derived(overlaySuggestions(source, categories));

  // the name is the first tag that isn't a gender, a named character's gender is left to be picked
  async function startCreate(selected: string | null) {
    const text = selected ?? '';
    const tags = parsePrompt(text).blocks.flatMap((block) => parseTags(block.positive));
    const named = tags.filter((tag) => !isGenderWord(tag));
    const gender = genderOf(tags);
    nameInput = bareTag(named[0] ?? '');
    tagsInput = gender ? characterTags(text) : text.trim();
    tagsSelection = { start: tagsInput.length, end: tagsInput.length };
    type = gender ?? 'tags';
    typePicked = false;
    picked = null;
    source = selected === null ? prompt.text : '';
    dialogOpen = true;

    const opened = ++openCount;
    const lookedUp = selected === null ? parsePrompt(source).blocks.flatMap((block) => parseTags(block.positive)) : named;
    const found = await tagCategories(lookedUp.map(bareTag));
    if (opened !== openCount) return;
    categories = found;
    if (selected !== null && !gender && !typePicked && [...found.values()].includes('character')) type = 'other';
  }

  function pickType(value: OverlayType) {
    type = value;
    typePicked = true;
  }

  // the tags field is focused, so Enter saves it straight away
  function pickSuggestion(suggestion: OverlaySuggestion) {
    picked = suggestion;
    nameInput = suggestion.name;
    tagsInput = suggestion.tags;
    tagsSelection = { start: tagsInput.length, end: tagsInput.length };
    type = suggestion.type;
    typePicked = true;
    tagsEditor?.focus();
  }

  // a character keeps only its own tags, without a gender word or extras. the prompt is rewritten to use what came
  // from it, unless it was saved as another kind of overlay
  function save(e?: Event) {
    e?.preventDefault();
    if (!trimmedName || !tagsInput.trim()) return;
    const overlay = saveOverlay(trimmedName, tagsInput, type);
    if (picked && sameKind(picked.type, type)) editPrompt(picked.convert(prompt.text, overlay.name));
    dialogOpen = false;
  }

  // the editor stops Enter itself while it's picking a completion
  function saveOnEnter(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.shiftKey || e.defaultPrevented) return;
    save(e);
  }
</script>

<Dialog bind:open={dialogOpen} title="🧩 Add overlay">
  <form class="flex flex-col gap-3" onsubmit={save}>
    {#if suggestions.length}
      <div class="flex flex-col gap-1">
        <span class="text-xs opacity-60">From the prompt</span>
        <div class="flex flex-wrap gap-1">
          {#each suggestions as suggestion (suggestion.key)}
            <Button variant="outline" size="xs" type="button" onclick={() => pickSuggestion(suggestion)}>➕ {suggestion.name}</Button>
          {/each}
        </div>
      </div>
    {/if}
    <Input class="w-full" name="overlayName" autocomplete="off" placeholder="Name" bind:ref={nameField} bind:value={nameInput} />
    {#if nameTaken}<span class="text-xs opacity-70">Another overlay already has this name, this one gets a number</span>{/if}
    <div class="flex flex-wrap gap-x-4 gap-y-2">
      {#each TYPES as option (option.value)}
        <label class="flex cursor-pointer items-center gap-2 text-sm">
          <input type="radio" name="overlayType" class="size-4 accent-primary" checked={type === option.value} onchange={() => pickType(option.value)} />
          {option.label}
        </label>
      {/each}
    </div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="flex flex-col gap-3" onkeydown={saveOnEnter}>
      <PromptEditor bind:this={tagsEditor} bind:value={tagsInput} bind:selection={tagsSelection} placeholder="Tags" />
      <span class="text-xs opacity-60">Enter saves, Shift+Enter starts a new line</span>
    </div>
    <Button type="submit" disabled={!trimmedName || !tagsInput.trim()}>Create</Button>
  </form>
</Dialog>
