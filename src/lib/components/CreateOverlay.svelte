<script lang="ts" module>
  import type { Overlay } from '$lib/state/overlays.svelte';

  // the mounted dialog, which Add overlay opens for creating or OverlayBox opens for editing
  let opener: ((selected: string | null) => void) | null = null;
  let editor: ((overlay: Overlay) => void) | null = null;

  // with selected text its tags are filled in, without it the prompt's characters and overlays are offered
  export function openCreateOverlay(selected: string | null = null) {
    opener?.(selected);
  }

  export function openEditOverlay(overlay: Overlay) {
    editor?.(overlay);
  }
</script>

<script lang="ts">
  import { listen } from '@tauri-apps/api/event';
  import { onMount } from 'svelte';
  import { Button } from '$lib/components/ui/button/index.js';
  import { Checkbox } from '$lib/components/ui/checkbox/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  import Dialog from './Dialog.svelte';
  import PromptEditor from './PromptEditor.svelte';
  import SelectMenu from './SelectMenu.svelte';
  import { fileBaseName, loraName } from '$lib/comfy';
  import { bareTag, renameSpans } from '$lib/overlayText';
  import { characterTags, genderOf, isGenderWord, parsePrompt } from '$lib/prompt';
  import { tagCategories, type TagCategory } from '$lib/tagSuggestions';
  import { parseTags } from '$lib/tags';
  import { comfyOptions, refreshComfyOptions } from '$lib/state/comfy.svelte';
  import { loraAliases, loraFirstSeen, loraLastUsed, loraStrengths, prompt } from '$lib/state/generate.svelte';
  import { editPrompt } from '$lib/state/mainPage.svelte';
  import {
    editOverlay,
    fromStored,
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
    editor = startEdit;
    const fromToolbar = () => {
      const text = selectedText();
      if (text.trim()) startCreate(text);
    };
    addEventListener('createoverlayfromselection', fromToolbar);
    const unlisten = listen<string>('create-overlay', ({ payload }) => startCreate(payload));
    return () => {
      if (opener === startCreate) opener = null;
      if (editor === startEdit) editor = null;
      removeEventListener('createoverlayfromselection', fromToolbar);
      unlisten.then((stop) => stop());
    };
  });

  let dialogOpen = $state(false);
  let editing = $state<Overlay | null>(null);
  let nameInput = $state('');
  let nameField = $state<HTMLInputElement | null>(null);
  let tagsInput = $state('');
  let tagsSelection = $state({ start: 0, end: 0 });
  let tagsEditor = $state<PromptEditor>();
  let type = $state<OverlayType>('tags');
  let loraEnabled = $state(false);
  let loraFile = $state('');
  let loraStrengthInput = $state('1');
  // the Danbooru lookup only picks a type for a dialog that's still the same one and wasn't picked in by hand
  let openCount = 0;
  let typePicked = false;

  const trimmedName = $derived(nameInput.trim());
  const nameTaken = $derived(overlayStore.overlays.some((overlay) => overlay !== editing && overlay.name === trimmedName));

  const loraLabel = (file: string) => loraAliases[fileBaseName(file)] || loraName(fileBaseName(file));
  const usedAt = (file: string) => loraLastUsed[fileBaseName(file)] ?? 0;
  const seenAt = (file: string) => loraFirstSeen[fileBaseName(file)] ?? 0;
  const loraOptions = $derived.by(() => {
    const sorted = comfyOptions.loras.toSorted(
      (first, second) => usedAt(second) - usedAt(first) || seenAt(second) - seenAt(first) || loraLabel(first).localeCompare(loraLabel(second)),
    );
    const files = loraFile && !sorted.includes(loraFile) ? [loraFile, ...sorted] : sorted;
    if (!files.length) return [{ value: '', label: 'No LoRAs available' }];
    return files.map((file) => {
      const alias = loraAliases[fileBaseName(file)] || undefined;
      return { value: file, label: loraLabel(file), hint: alias ? loraName(fileBaseName(file)) : undefined };
    });
  });

  // the name field is focused as the dialog opens, so the dialog leaves focus where it is
  $effect(() => {
    nameField?.focus();
  });

  // the prompt the suggestions come from, empty when editing or when the dialog is for selected text
  let source = $state('');
  let categories = $state<ReadonlyMap<string, TagCategory>>(new Map());
  let picked = $state<OverlaySuggestion | null>(null);

  const suggestions = $derived(editing ? [] : overlaySuggestions(source, categories));

  // the name is the first tag that isn't a gender, a named character's gender is left to be picked
  async function startCreate(selected: string | null) {
    const text = selected ?? '';
    const tags = parsePrompt(text).blocks.flatMap((block) => parseTags(block.positive));
    const named = tags.filter((tag) => !isGenderWord(tag));
    const gender = genderOf(tags);
    editing = null;
    nameInput = bareTag(named[0] ?? '');
    tagsInput = gender ? characterTags(text) : text.trim();
    tagsSelection = { start: tagsInput.length, end: tagsInput.length };
    type = gender ?? 'tags';
    loraEnabled = false;
    loraFile = comfyOptions.loras[0] ?? '';
    loraStrengthInput = String(loraFile ? (loraStrengths[loraFile] ?? 1) : 1);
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

  function startEdit(overlay: Overlay) {
    openCount++;
    editing = overlay;
    nameInput = overlay.name;
    tagsInput = fromStored(overlay.text);
    tagsSelection = { start: tagsInput.length, end: tagsInput.length };
    type = overlay.kind === 'character' ? (overlay.gender ?? 'female') : overlay.kind;
    typePicked = true;
    picked = null;
    source = '';
    categories = new Map();
    loraEnabled = !!overlay.lora?.file;
    loraFile = overlay.lora?.file || comfyOptions.loras[0] || '';
    loraStrengthInput = String(overlay.lora?.strength ?? (loraFile ? (loraStrengths[loraFile] ?? 1) : 1));
    dialogOpen = true;
  }

  function pickType(value: OverlayType) {
    type = value;
    typePicked = true;
  }

  function onLoraEnabledChange(checked: boolean) {
    loraEnabled = checked;
    if (checked && !loraFile && comfyOptions.loras.length) {
      loraFile = comfyOptions.loras[0];
      loraStrengthInput = String(loraStrengths[loraFile] ?? 1);
    }
  }

  function onLoraFileChange(file: string) {
    loraFile = file;
    if (file) loraStrengthInput = String(loraStrengths[file] ?? 1);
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
    if (!trimmedName || !tagsInput.trim() || (editing && nameTaken)) return;
    const parsedStrength = Number(loraStrengthInput.trim());
    const lora = loraEnabled && loraFile ? { file: loraFile, strength: Number.isFinite(parsedStrength) && loraStrengthInput.trim() !== '' ? parsedStrength : 1 } : null;
    if (editing) {
      const { oldName, newName } = editOverlay(editing, { name: trimmedName, text: tagsInput, type, lora });
      if (oldName !== newName) {
        editPrompt(renameSpans(prompt.text, (name) => (name === oldName ? newName : undefined)));
      }
      dialogOpen = false;
      return;
    }
    const overlay = saveOverlay(trimmedName, tagsInput, type, lora);
    if (picked && sameKind(picked.type, type)) editPrompt(picked.convert(prompt.text, overlay.name));
    dialogOpen = false;
  }

  // the editor stops Enter itself while it's picking a completion
  function saveOnEnter(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.shiftKey || e.defaultPrevented) return;
    save(e);
  }
</script>

<Dialog bind:open={dialogOpen} title={editing ? '✏️ Edit overlay' : '🧩 Add overlay'}>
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
    {#if nameTaken}
      <span class="text-xs opacity-70">
        {editing ? 'Another overlay already has this name' : 'Another overlay already has this name, this one gets a number'}
      </span>
    {/if}
    <div class="flex flex-wrap gap-x-4 gap-y-2">
      {#each TYPES as option (option.value)}
        <label class="flex cursor-pointer items-center gap-2 text-sm">
          <input type="radio" name="overlayType" class="size-4 accent-primary" checked={type === option.value} onchange={() => pickType(option.value)} />
          {option.label}
        </label>
      {/each}
    </div>
    <div class="flex flex-col gap-2">
      <label class="flex cursor-pointer items-center gap-2 text-sm">
        <Checkbox checked={loraEnabled} onCheckedChange={onLoraEnabledChange} />
        Toggle LoRA
      </label>
      {#if loraEnabled}
        <div class="flex items-center gap-1">
          <SelectMenu
            value={loraFile}
            options={loraOptions}
            class="flex-1"
            onchange={onLoraFileChange}
            onopen={refreshComfyOptions}
          />
          <Input
            class="h-8 w-16 shrink-0 px-1.5 text-center"
            type="text"
            inputmode="decimal"
            name="overlayLoraStrength"
            aria-label="Overlay LoRA strength"
            bind:value={loraStrengthInput}
          />
        </div>
      {/if}
    </div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="flex flex-col gap-3" onkeydown={saveOnEnter}>
      <PromptEditor bind:this={tagsEditor} bind:value={tagsInput} bind:selection={tagsSelection} placeholder="Tags" />
      <span class="text-xs opacity-60">Enter saves, Shift+Enter starts a new line</span>
    </div>
    <Button type="submit" disabled={!trimmedName || !tagsInput.trim() || (!!editing && nameTaken)}>
      {editing ? 'Save' : 'Create'}
    </Button>
  </form>
</Dialog>
