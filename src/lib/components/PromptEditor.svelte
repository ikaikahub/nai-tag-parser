<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import { readText, writeText } from '@tauri-apps/plugin-clipboard-manager';
  import PromptText from './PromptText.svelte';
  import { overlayTokens } from '$lib/overlayText';
  import { suggestTags, type TagSuggestion } from '$lib/tagSuggestions';
  import { getTagQuery } from '$lib/tagQuery';
  import { comfyModel, fileBaseName, loraName } from '$lib/comfy';
  import { comfyOptions } from '$lib/state/comfy.svelte';
  import { generationSettings, loraAliases, loraStrengths } from '$lib/state/generate.svelte';
  import { overlayLinesAt } from '$lib/state/overlays.svelte';

  let {
    value = $bindable(),
    selection = $bindable(),
    placeholder,
    completes = true,
    singleTag = false,
    countTags = '',
  }: {
    value: string;
    selection: { start: number; end: number };
    placeholder: string;
    // off for text that isn't tags, like a caption
    completes?: boolean;
    // one tag on one line, a completion replaces it without the comma
    singleTag?: boolean;
    // the count tags the characters add up to, shown in front of the text without being written in it
    countTags?: string;
  } = $props();

  // the textarea's first line is indented by the count tags' width, so the text lines up with the copy behind it
  let countRect = $state<DOMRectReadOnly>();

  // textarea and the styled copy behind it must lay text out identically, the right side leaves room for the buttons
  const TEXT_LAYOUT = 'pl-3 pr-16 py-2 text-sm leading-6 whitespace-pre-wrap break-words';
  const COPIED_MS = 1500;

  let copied = $state(false);

  async function copy() {
    await writeText(value);
    copied = true;
    setTimeout(() => (copied = false), COPIED_MS);
  }

  // replaces everything as one edit, so Ctrl+Z brings back what was there
  async function paste() {
    const text = await readText();
    if (text) overwrite(singleTag ? text.trim() : text);
  }
  // matches leading-6, so the list starts on the line below the caret
  const LINE_HEIGHT = 24;
  const LOOKUP_DELAY_MS = 180;

  // the picked model's own tags, like UltraReal's @ tags, complete along with Danbooru's
  const modelTags = $derived(comfyModel(generationSettings.model)?.promptTags ?? []);

  // completions for the tag or <lora: being typed
  type LoraSuggestion = { file: string; name: string; alias: string | undefined };
  type Popup = { query: string; index: number } & ({ kind: 'tags'; items: TagSuggestion[] } | { kind: 'loras'; items: LoraSuggestion[] });

  // the name typed after a <lora: before the caret, start is where the <lora: is
  function loraQueryAt(text: string, cursor: number) {
    const match = text.slice(text.lastIndexOf('\n', cursor - 1) + 1, cursor).match(/<lora:([^<>:\n]*)$/i);
    return match ? { query: match[1], start: cursor - match[0].length } : null;
  }

  // ComfyUI's LoRAs whose name or alias has the query in it
  function loraSuggestions(query: string): LoraSuggestion[] {
    const search = query.trim().toLowerCase();
    return comfyOptions.loras
      .map((file) => ({ file, name: loraName(fileBaseName(file)), alias: loraAliases[fileBaseName(file)] || undefined }))
      .filter((lora) => lora.name.toLowerCase().includes(search) || lora.alias?.toLowerCase().includes(search));
  }

  let editorBox = $state<HTMLDivElement>();
  let textarea = $state<HTMLTextAreaElement>();
  let caretMarker = $state<HTMLSpanElement>();
  let suggestionList = $state<HTMLDivElement>();
  let popup = $state<Popup | null>(null);
  // the list's tallest, and the least it shrinks to when there's little room on either side
  const LIST_HEIGHT = 256;
  const LIST_MIN_HEIGHT = 2 * LINE_HEIGHT;
  let caret = $state({ top: 0, left: 0, above: false, maxHeight: LIST_HEIGHT });

  // bumped whenever the popup closes or a new lookup starts, so stale responses are dropped
  let requestId = 0;
  let lookupTimer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    if (textarea && (textarea.selectionStart !== selection.start || textarea.selectionEnd !== selection.end)) {
      textarea.setSelectionRange(selection.start, selection.end);
    }
  });

  // the part of the screen the list can be seen in: above a phone's keyboard, and inside every box around the editor
  // that cuts off what overflows it, like a scrolling sidebar above its footer
  function visibleArea(element: HTMLElement) {
    const viewport = window.visualViewport;
    let top = viewport?.offsetTop ?? 0;
    let bottom = top + (viewport?.height ?? window.innerHeight);
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflowY === 'visible') continue;
      const rect = parent.getBoundingClientRect();
      top = Math.max(top, rect.top);
      bottom = Math.min(bottom, rect.bottom);
    }
    return { top, bottom };
  }

  // the list goes under the caret's line, or over it when there's more room there
  $effect(() => {
    void value;
    void selection.start;
    if (!popup || !caretMarker || !editorBox) return;
    const lineTop = caretMarker.offsetTop;
    const lineOnScreen = editorBox.getBoundingClientRect().top + lineTop;
    const area = visibleArea(editorBox);
    const roomBelow = area.bottom - (lineOnScreen + LINE_HEIGHT);
    const roomAbove = lineOnScreen - area.top;
    const above = roomBelow < LIST_HEIGHT && roomAbove > roomBelow;
    caret = {
      top: above ? lineTop : lineTop + LINE_HEIGHT,
      left: caretMarker.offsetLeft,
      above,
      maxHeight: Math.max(Math.min(LIST_HEIGHT, above ? roomAbove : roomBelow), LIST_MIN_HEIGHT),
    };
  });

  $effect(() => () => clearTimeout(lookupTimer));

  function onselectionchange() {
    if (textarea && document.activeElement === textarea) {
      selection = { start: textarea.selectionStart, end: textarea.selectionEnd };
    }
  }

  function closePopup() {
    popup = null;
    clearTimeout(lookupTimer);
    requestId++;
  }

  function oninput(e: Event) {
    // a line break typed after a /co, /t or /o line naming a saved overlay writes out the rest of its lines
    const inputType = (e as InputEvent).inputType;
    if (textarea && inputType?.startsWith('insert') && inputType !== 'insertFromPaste' && textarea.selectionStart === textarea.selectionEnd) {
      const lines = overlayLinesAt(textarea.value, textarea.selectionStart);
      if (lines) {
        replaceText(textarea.selectionStart, textarea.selectionStart, lines.insert, lines.caret);
        return;
      }
    }
    if (!completes) return;
    clearTimeout(lookupTimer);
    lookupTimer = setTimeout(lookUp, LOOKUP_DELAY_MS);
  }

  async function lookUp() {
    if (!textarea || textarea.selectionStart !== textarea.selectionEnd) return closePopup();
    const cursor = textarea.selectionStart;
    const lora = loraQueryAt(textarea.value, cursor);
    if (lora) {
      const items = loraSuggestions(lora.query);
      popup = items.length ? { kind: 'loras', query: lora.query, items, index: 0 } : null;
      return;
    }
    const tag = getTagQuery(textarea.value, cursor);
    // an overlay's name isn't a tag to complete
    const line = textarea.value.slice(textarea.value.lastIndexOf('\n', cursor - 1) + 1, cursor);
    if (!tag || cursor <= tag.start || overlayTokens(line).some((token) => token.name !== null)) return closePopup();
    if (popup?.kind === 'tags' && popup.query === tag.query) return;

    const id = ++requestId;
    try {
      const items = await suggestTags(tag.query, modelTags);
      if (id !== requestId) return;
      popup = items.length ? { kind: 'tags', query: tag.query, items, index: 0 } : null;
    } catch (error) {
      if (id !== requestId) return;
      console.warn('[tag-suggest] lookup failed', error);
      popup = null;
    }
  }

  // execCommand keeps the edit on the undo stack, setRangeText covers webviews without it. an open popover that keeps
  // focus inside itself takes it straight back, and execCommand would then insert at the box's old caret instead of
  // replacing, so that edit isn't undoable
  function replaceText(start: number, end: number, insert: string, caretAfter: number) {
    if (!textarea) return;
    textarea.setSelectionRange(start, end);
    const focused = document.activeElement === textarea;
    // inserting nothing doesn't delete in every webview
    const edited = focused && (insert ? document.execCommand('insertText', false, insert) : start === end || document.execCommand('delete'));
    if (!edited) textarea.setRangeText(insert, start, end);
    textarea.setSelectionRange(caretAfter, caretAfter);
    value = textarea.value;
  }

  // editing commands only act on the focused box. a box that wasn't focused is focused without bringing up a phone's
  // keyboard, and left as it was found
  function whileFocused(edit: () => void) {
    if (!textarea) return;
    const previousFocus = document.activeElement;
    const wasFocused = previousFocus === textarea;
    // on a touch screen, typing in another box like a LoRA's strength keeps its focus, so the keyboard doesn't close and
    // open again on every key. there's no Ctrl+Z to keep the edit for there
    const typingElsewhere = previousFocus instanceof HTMLInputElement || previousFocus instanceof HTMLTextAreaElement;
    if (!wasFocused && typingElsewhere && matchMedia('(pointer: coarse)').matches) {
      edit();
      closePopup();
      return;
    }
    if (!wasFocused) textarea.inputMode = 'none';
    textarea.focus({ preventScroll: true });
    edit();
    // the edit counts as typing, which would otherwise open suggestions for the last tag
    closePopup();
    if (!wasFocused) {
      // what was being used, like a checkbox in an open dropdown, gets focus back
      if (previousFocus instanceof HTMLElement && previousFocus !== document.body) previousFocus.focus({ preventScroll: true });
      else textarea.blur();
      textarea.inputMode = 'text';
    }
  }

  // replaces the whole prompt as one edit, so Ctrl+Z brings the old prompt back
  export function overwrite(text: string) {
    whileFocused(() => replaceText(0, textarea!.value.length, text, text.length));
  }

  // the same as Ctrl+Z and Ctrl+Shift+Z
  export function undo() {
    whileFocused(() => document.execCommand('undo'));
  }

  export function redo() {
    whileFocused(() => document.execCommand('redo'));
  }

  // with the caret at the end, so Enter can carry on from what was filled in
  export function focus() {
    textarea?.focus();
    textarea?.setSelectionRange(value.length, value.length);
  }

  function accept(item: TagSuggestion) {
    if (!textarea) return;
    const text = textarea.value;
    const query = getTagQuery(text, textarea.selectionStart);
    if (!query) return closePopup();
    // NovelAI tags use spaces, emoticons like ^_^ and the model's own tags keep their underscores
    const tag = !item.fromModel && /[a-z0-9]{2}/i.test(item.value) ? item.value.replaceAll('_', ' ') : item.value;
    // editing a tag mid-prompt already has a comma after it. one typed in front of another tag needs one between them
    const insert = singleTag || (!query.beforeRest && /^\s*,/.test(text.slice(query.end))) ? tag : `${tag}, `;
    // a tag that's already written out needs no edit, which would only add an empty undo step
    if (text.slice(query.start, query.end) !== insert) replaceText(query.start, query.end, insert, query.start + insert.length);
    closePopup();
  }

  // writes the whole tag over the <lora: being typed and the rest of it, if it was already written out
  function acceptLora(lora: LoraSuggestion) {
    if (!textarea) return;
    const text = textarea.value;
    const cursor = textarea.selectionStart;
    const query = loraQueryAt(text, cursor);
    if (!query) return closePopup();
    const end = cursor + (text.slice(cursor).match(/^[^<>,\n]*>/)?.[0].length ?? 0);
    const tag = `<lora:${lora.name}:${loraStrengths[lora.file] ?? 1}>`;
    const insert = /^\s*,/.test(text.slice(end)) ? tag : `${tag}, `;
    replaceText(query.start, end, insert, query.start + insert.length);
    closePopup();
  }

  // the list can still show results for what was typed before the last few keys, so those get looked up first
  async function acceptCurrent(index: number) {
    if (!textarea || !popup) return;
    if (popup.kind === 'loras') {
      const query = loraQueryAt(textarea.value, textarea.selectionStart);
      const lora = query?.query === popup.query ? popup.items[index] : query && loraSuggestions(query.query)[0];
      return lora ? acceptLora(lora) : closePopup();
    }
    const tag = getTagQuery(textarea.value, textarea.selectionStart);
    if (!tag || tag.query === popup.query) return accept(popup.items[index]);

    clearTimeout(lookupTimer);
    const id = ++requestId;
    try {
      const [first] = await suggestTags(tag.query, modelTags);
      if (id !== requestId) return;
      if (first) accept(first);
      else closePopup();
    } catch (error) {
      if (id !== requestId) return;
      console.warn('[tag-suggest] lookup failed', error);
      closePopup();
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if (singleTag && e.key === 'Enter' && !popup) e.preventDefault();
    if (!popup) return;
    const count = popup.items.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      popup.index = (popup.index + (e.key === 'ArrowDown' ? 1 : count - 1)) % count;
      suggestionList?.children[popup.index]?.scrollIntoView({ block: 'nearest' });
    } else if ((e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) || e.key === 'Tab') {
      acceptCurrent(popup.index);
    } else if (e.key === 'Escape') {
      closePopup();
    } else {
      // moving the caret or a modified Enter (new line, generate) closes the list and does its usual thing
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(e.key)) closePopup();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }
</script>

<svelte:document {onselectionchange} />

<div bind:this={editorBox} class="relative rounded-md border border-foreground/20 bg-background focus-within:border-foreground/50">
  <!-- a character's tags shown at the end of a long line are cut off at the edge rather than spilling out -->
  <div class={[TEXT_LAYOUT, 'pointer-events-none overflow-x-clip', singleTag ? 'min-h-10' : 'min-h-32']} aria-hidden="true">
    <!-- inline-block so its width can be measured, and pre so its trailing space counts -->
    {#if countTags}<span class="inline-block whitespace-pre opacity-55" bind:contentRect={countRect}>{countTags}, </span
      >{/if}<PromptText text={value} />{' '}
  </div>

  {#if popup}
    <!-- an invisible copy of the text up to the caret, to find where the list goes -->
    <div
      class={[TEXT_LAYOUT, 'pointer-events-none invisible absolute inset-0 overflow-hidden']}
      style:text-indent={countTags && countRect ? `${countRect.width}px` : undefined}
      aria-hidden="true">{value.slice(0, selection.start)}<span bind:this={caretMarker}></span></div>
  {/if}

  <textarea
    bind:this={textarea}
    bind:value
    {placeholder}
    style:text-indent={countTags && countRect ? `${countRect.width}px` : undefined}
    spellcheck="false"
    autocorrect="off"
    class={[
      TEXT_LAYOUT,
      'absolute inset-0 size-full resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-none',
      'placeholder:text-foreground/40',
    ]}
    {oninput}
    {onkeydown}
    onclick={closePopup}
    onblur={closePopup}
  ></textarea>

  <div class="absolute top-2 right-2 grid grid-cols-2 gap-0.5">
    <Button variant="outline" size="icon-xs" type="button" title="Copy field to clipboard" onclick={copy}>{copied ? '✅' : '📋'}</Button>
    <Button variant="outline" size="icon-xs" type="button" title="Replace field with clipboard" onclick={paste}>
      📥
    </Button>
    {#if !singleTag}
      <!-- under the paste button, Ctrl+Z brings the text back -->
      <Button variant="outline" size="icon-xs" class="col-start-2" title="Clear the field" disabled={!value} onclick={() => overwrite('')}>
        🧹
      </Button>
    {/if}
  </div>

  {#if popup}
    <!-- mousedown is cancelled so clicking a row or dragging the scrollbar keeps focus in the textarea -->
    <div
      bind:this={suggestionList}
      role="listbox"
      tabindex="-1"
      class={['absolute z-30 w-[min(18rem,100%)] overflow-y-auto rounded-lg border border-border bg-card shadow-lg', caret.above && '-translate-y-full']}
      style:top="{caret.top}px"
      style:max-height="{caret.maxHeight}px"
      style:left="min({caret.left}px, 100% - min(18rem, 100%))"
      onmousedown={(e) => e.preventDefault()}
    >
      {#if popup.kind === 'loras'}
        {#each popup.items as lora, index (lora.file)}
          <button
            type="button"
            role="option"
            aria-selected={index === popup.index}
            class={['flex w-full items-center gap-2 px-2 py-1 text-left text-xs', index === popup.index ? 'bg-primary/20' : 'hover:bg-muted']}
            onclick={() => acceptLora(lora)}
            onmouseenter={() => {
              if (popup) popup.index = index;
            }}
          >
            <span class="min-w-0 flex-1 truncate">{lora.alias ?? lora.name}</span>
            {#if lora.alias}<span class="truncate text-[11px] opacity-50">{lora.name}</span>{/if}
            <span class="text-[10px] uppercase opacity-45">lora</span>
          </button>
        {/each}
      {:else}
        {#each popup.items as item, index (item.value + ':' + index)}
          <button
            type="button"
            role="option"
            aria-selected={index === popup.index}
            class={[
              'flex w-full items-center gap-2 px-2 py-1 text-left text-xs',
              index === popup.index ? 'bg-primary/20' : 'hover:bg-muted',
            ]}
            onclick={() => accept(item)}
            onmouseenter={() => {
              if (popup) popup.index = index;
            }}
          >
            <span class="min-w-0 flex-1 truncate">{item.label}</span>
            {#if item.antecedent}
              <span class="truncate text-[11px] opacity-50">← {item.antecedent.replaceAll('_', ' ')}</span>
            {/if}
            {#if item.fromModel}
              <span class="text-[10px] uppercase opacity-45">model</span>
            {:else if item.category === 'rating'}
              <span class="text-[10px] uppercase opacity-45">rating</span>
            {:else}
              <span class="text-[10px] uppercase opacity-45">{item.category}</span>
              <span class="text-[11px] tabular-nums opacity-50">{item.postCount.toLocaleString()}</span>
            {/if}
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</div>
