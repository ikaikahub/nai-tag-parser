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
  import { bareTag, renameSpans, spanBody } from '$lib/overlayText';
  import { baseGender, characterBlockText, characterTags, genderOf, isGenderWord, parsePrompt, type Gender } from '$lib/prompt';
  import { TEMPLATE } from '$lib/promptMarkers';
  import { tagCategories, type TagCategory } from '$lib/tagSuggestions';
  import { parseTags, tagKey } from '$lib/tags';
  import { prompt } from '$lib/state/generate.svelte';
  import { editPrompt } from '$lib/state/mainPage.svelte';
  import {
    addOverlay,
    asTemplate,
    overlayStore,
    overlayTags,
    toStored,
    withBlockAsCharacter,
    withNameAsCharacter,
    withPromptAsTemplate,
  } from '$lib/state/overlays.svelte';

  // a character's type is its gender
  type OverlayType = 'template' | Gender | 'tags';
  const TYPES: readonly { readonly value: OverlayType; readonly label: string }[] = [
    { value: 'template', label: 'Template' },
    { value: 'female', label: 'Girl' },
    { value: 'male', label: 'Boy' },
    { value: 'other', label: 'Other gender' },
    { value: 'tags', label: 'Tags' },
  ];
  const isCharacterType = (type: OverlayType): type is Gender => type !== 'template' && type !== 'tags';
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

  // what the prompt has that can be saved: its characters, the /o and /t lines with names that aren't saved, and the
  // whole prompt. convert rewrites the prompt to use the overlay once it's saved under its final name
  type Suggestion = {
    readonly key: string;
    readonly name: string;
    readonly type: OverlayType;
    readonly tags: string;
    readonly convert?: (text: string, name: string) => string;
  };

  // the prompt the suggestions come from, empty when the dialog is for selected text. Danbooru's categories say which
  // of its tags are named characters
  let source = $state('');
  let categories = $state<ReadonlyMap<string, TagCategory>>(new Map());
  let picked = $state<Suggestion | null>(null);

  const suggestions = $derived.by(() => {
    const whole = source.trim();
    if (!whole) return [];
    const { blocks, spans } = parsePrompt(source);
    const isCharacter = (tag: string) => categories.get(tagKey(tag)) === 'character';
    const savedTexts = new Set(overlayStore.overlays.map((overlay) => overlay.text));
    const savedNames = new Set(overlayStore.overlays.map((overlay) => overlay.name));
    const savedCharacters = new Set(overlayStore.overlays.filter((overlay) => overlay.kind === 'character').flatMap(overlayTags));
    const typed = blocks.filter((block) => block.character && block.characterOverlay === null && !block.freeSlot);
    const tagsOf = (block: (typeof blocks)[number]) => parseTags(block.positive).map(bareTag);
    const genderFor = (tags: readonly string[]) => genderOf(tags) ?? baseGender(blocks) ?? 'female';
    const list: Suggestion[] = [];

    // a named character's own block, if it has one, is saved with it
    const names = [...new Set(blocks.filter((block) => block.characterOverlay === null).flatMap(tagsOf).filter(isCharacter))];
    for (const name of names.filter((each) => !savedCharacters.has(tagKey(each)))) {
      const own = typed.find((block) => tagsOf(block).some((tag) => tagKey(tag) === tagKey(name)));
      list.push({
        key: `name ${name}`,
        name,
        type: genderFor(own ? parseTags(own.positive) : []),
        tags: own ? characterTags(characterBlockText(own)) : name,
        convert: (text, saved) => (own ? withBlockAsCharacter(text, own, saved) : withNameAsCharacter(text, name, saved)),
      });
    }

    typed.forEach((block, index) => {
      const tags = characterTags(characterBlockText(block));
      if (!tags || tagsOf(block).some(isCharacter) || savedTexts.has(toStored(tags))) return;
      const name = `character ${index + 1}`;
      list.push({ key: `block ${block.startLine}`, name, type: genderFor(parseTags(block.positive)), tags, convert: (text, saved) => withBlockAsCharacter(text, block, saved) });
    });

    // an unclosed one is closed, so it doesn't run on into what's typed after it
    for (const span of spans) {
      const body = spanBody(source, span);
      if (savedNames.has(span.name) || !body) continue;
      const template = span.marker === TEMPLATE;
      list.push({
        key: `span ${span.start}`,
        name: span.name,
        type: template ? 'template' : 'tags',
        tags: template ? asTemplate(body) : body,
        convert: (text, saved) => {
          const closed = span.closed ? text : `${text.slice(0, span.bodyEnd)} ${span.marker}${text.slice(span.bodyEnd)}`;
          return renameSpans(closed, (name) => (name === span.name ? saved : undefined));
        },
      });
    }

    if (!savedTexts.has(toStored(whole))) list.push({ key: 'prompt', name: 'Prompt', type: 'tags', tags: whole });
    const template = asTemplate(whole);
    if (template && !spans.some((span) => span.marker === TEMPLATE) && !savedTexts.has(toStored(template))) {
      list.push({ key: 'template', name: 'Template', type: 'template', tags: template, convert: withPromptAsTemplate });
    }
    return list;
  });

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
  function pickSuggestion(suggestion: Suggestion) {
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
    const overlay = isCharacterType(type)
      ? addOverlay(trimmedName, toStored(characterTags(tagsInput)), 'character', type)
      : addOverlay(trimmedName, toStored(tagsInput.trim()), type);
    if (picked?.convert && sameKind(picked.type, type)) editPrompt(picked.convert(prompt.text, overlay.name));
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
