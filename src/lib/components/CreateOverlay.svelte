<script lang="ts">
  import { listen } from '@tauri-apps/api/event';
  import { onMount } from 'svelte';
  import { Button } from '$lib/components/ui/button/index.js';
  import { Checkbox } from '$lib/components/ui/checkbox/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  import Dialog from './Dialog.svelte';
  import PromptEditor from './PromptEditor.svelte';
  import { bareTag } from '$lib/overlayText';
  import { characterTags, genderOf, isGenderWord, parsePrompt, PLACEHOLDER, type Gender } from '$lib/prompt';
  import { tagCategories } from '$lib/tagSuggestions';
  import { parseTags } from '$lib/tags';
  import { addOverlay, overlayStore, toStored } from '$lib/state/overlays.svelte';

  // in the order the boxes are shown. null is not a character
  const GENDERS: readonly { readonly value: Gender | null; readonly label: string }[] = [
    { value: 'male', label: 'Boy' },
    { value: 'female', label: 'Girl' },
    { value: 'other', label: 'Other' },
    { value: null, label: 'Not a character' },
  ];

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
    const fromToolbar = () => {
      const text = selectedText();
      if (text.trim()) startCreate(text);
    };
    addEventListener('createoverlayfromselection', fromToolbar);
    const unlisten = listen<string>('create-overlay', ({ payload }) => startCreate(payload));
    return () => {
      removeEventListener('createoverlayfromselection', fromToolbar);
      unlisten.then((stop) => stop());
    };
  });

  let dialogOpen = $state(false);
  let nameInput = $state('');
  let tagsInput = $state('');
  let tagsSelection = $state({ start: 0, end: 0 });
  let gender = $state<Gender | null>(null);
  // the Danbooru lookup only picks a gender for a dialog that's still the same one and wasn't picked in by hand
  let openCount = 0;
  let genderPicked = false;

  const trimmedName = $derived(nameInput.trim());
  const nameTaken = $derived(overlayStore.overlays.some((overlay) => overlay.name === trimmedName));
  // a template is never a character
  const isTemplate = $derived(tagsInput.includes(PLACEHOLDER));
  const chosenGender = $derived(isTemplate ? null : gender);

  // the name is the first tag that isn't a gender, the gender words come out of the tags and go back in when it's used
  async function startCreate(selected: string) {
    const tags = parsePrompt(selected).blocks.flatMap((block) => parseTags(block.positive));
    const named = tags.filter((tag) => !isGenderWord(tag));
    nameInput = bareTag(named[0] ?? '');
    tagsInput = characterTags(selected);
    tagsSelection = { start: tagsInput.length, end: tagsInput.length };
    gender = genderOf(tags);
    genderPicked = false;
    dialogOpen = true;

    const opened = ++openCount;
    if (gender || selected.includes(PLACEHOLDER)) return;
    const categories = await tagCategories(named.map(bareTag));
    if (opened === openCount && !genderPicked && [...categories.values()].includes('character')) gender = 'other';
  }

  function pickGender(value: Gender | null) {
    gender = value;
    genderPicked = true;
  }

  function save(e: SubmitEvent) {
    e.preventDefault();
    if (!trimmedName || !tagsInput.trim()) return;
    const text = chosenGender ? characterTags(tagsInput) : tagsInput.trim();
    addOverlay(trimmedName, toStored(text), chosenGender);
    dialogOpen = false;
  }
</script>

<Dialog bind:open={dialogOpen} title="🧩 Create overlay" focusesField={false}>
  <form class="flex flex-col gap-3" onsubmit={save}>
    <Input class="w-full" name="overlayName" autocomplete="off" placeholder="Name" bind:value={nameInput} />
    {#if nameTaken}<span class="text-xs opacity-70">Another overlay already has this name, this one gets a number</span>{/if}
    <div class="flex flex-wrap gap-x-4 gap-y-2">
      {#each GENDERS as option (option.label)}
        <label class="flex cursor-pointer items-center gap-2 text-sm has-disabled:cursor-not-allowed has-disabled:opacity-50">
          <!-- one is always ticked, so ticking the ticked one again keeps it -->
          <Checkbox
            bind:checked={() => chosenGender === option.value, () => pickGender(option.value)}
            disabled={isTemplate && option.value !== null}
          />
          {option.label}
        </label>
      {/each}
    </div>
    <PromptEditor bind:value={tagsInput} bind:selection={tagsSelection} placeholder="Tags" />
    <Button type="submit" disabled={!trimmedName || !tagsInput.trim()}>Create</Button>
  </form>
</Dialog>
