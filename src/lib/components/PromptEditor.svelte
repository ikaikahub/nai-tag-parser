<script lang="ts">
  import PromptText from './PromptText.svelte';
  import { suggestTags, type TagSuggestion } from '$lib/tagSuggestions';
  import { getTagQuery } from '$lib/tagQuery';

  let {
    value = $bindable(),
    selection = $bindable(),
    placeholder,
  }: {
    value: string;
    selection: { start: number; end: number };
    placeholder: string;
  } = $props();

  // textarea and the styled copy behind it must lay text out identically
  const TEXT_LAYOUT = 'px-3 py-2 text-sm leading-6 whitespace-pre-wrap break-words';
  // matches leading-6, so the list starts on the line below the caret
  const LINE_HEIGHT = 24;
  const LOOKUP_DELAY_MS = 180;

  // completions for the tag being typed
  type Popup = {
    query: string;
    items: TagSuggestion[];
    index: number;
  };

  let textarea = $state<HTMLTextAreaElement>();
  let caretMarker = $state<HTMLSpanElement>();
  let suggestionList = $state<HTMLDivElement>();
  let popup = $state<Popup | null>(null);
  let caret = $state({ top: 0, left: 0 });

  // bumped whenever the popup closes or a new lookup starts, so stale responses are dropped
  let requestId = 0;
  let lookupTimer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    if (textarea && (textarea.selectionStart !== selection.start || textarea.selectionEnd !== selection.end)) {
      textarea.setSelectionRange(selection.start, selection.end);
    }
  });

  $effect(() => {
    void value;
    void selection.start;
    if (popup && caretMarker) caret = { top: caretMarker.offsetTop + LINE_HEIGHT, left: caretMarker.offsetLeft };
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

  function oninput() {
    clearTimeout(lookupTimer);
    lookupTimer = setTimeout(lookUp, LOOKUP_DELAY_MS);
  }

  async function lookUp() {
    if (!textarea || textarea.selectionStart !== textarea.selectionEnd) return closePopup();
    const cursor = textarea.selectionStart;
    const tag = getTagQuery(textarea.value, cursor);
    if (!tag || cursor <= tag.start) return closePopup();
    if (popup?.query === tag.query) return;

    const id = ++requestId;
    try {
      const items = await suggestTags(tag.query);
      if (id !== requestId) return;
      popup = items.length ? { query: tag.query, items, index: 0 } : null;
    } catch (error) {
      if (id !== requestId) return;
      console.warn('[tag-suggest] lookup failed', error);
      popup = null;
    }
  }

  // execCommand keeps the edit on the undo stack, setRangeText covers webviews without it
  function replaceText(start: number, end: number, insert: string, caretAfter: number) {
    if (!textarea) return;
    textarea.setSelectionRange(start, end);
    if (!document.execCommand('insertText', false, insert)) textarea.setRangeText(insert, start, end);
    textarea.setSelectionRange(caretAfter, caretAfter);
    value = textarea.value;
  }

  // replaces the whole prompt as one edit, so Ctrl+Z brings the old prompt back
  export function overwrite(text: string) {
    if (!textarea) return;
    textarea.focus();
    replaceText(0, textarea.value.length, text, text.length);
    // the edit counts as typing, which would otherwise open suggestions for the last tag
    closePopup();
  }

  function accept(item: TagSuggestion) {
    if (!textarea) return;
    const text = textarea.value;
    const query = getTagQuery(text, textarea.selectionStart);
    if (!query) return closePopup();
    // NovelAI tags use spaces, emoticons like ^_^ keep their underscores
    const tag = /[a-z0-9]{2}/i.test(item.value) ? item.value.replaceAll('_', ' ') : item.value;
    // editing a tag mid-prompt already has a comma after it
    const insert = /^\s*,/.test(text.slice(query.end)) ? tag : `${tag}, `;
    // a tag that's already written out needs no edit, which would only add an empty undo step
    if (text.slice(query.start, query.end) !== insert) replaceText(query.start, query.end, insert, query.start + insert.length);
    closePopup();
  }

  // the list can still show results for what was typed before the last few keys, so those get looked up first
  async function acceptCurrent(index: number) {
    if (!textarea || !popup) return;
    const tag = getTagQuery(textarea.value, textarea.selectionStart);
    if (!tag || tag.query === popup.query) return accept(popup.items[index]);

    clearTimeout(lookupTimer);
    const id = ++requestId;
    try {
      const [first] = await suggestTags(tag.query);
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

<div class="relative rounded-field border border-base-content/20 bg-base-100 focus-within:border-base-content/50">
  <div class={[TEXT_LAYOUT, 'pointer-events-none min-h-32']} aria-hidden="true">
    <PromptText text={value} />{' '}
  </div>

  {#if popup}
    <!-- an invisible copy of the text up to the caret, to find where the list goes -->
    <div class={[TEXT_LAYOUT, 'pointer-events-none invisible absolute inset-0 overflow-hidden']} aria-hidden="true">{value.slice(0, selection.start)}<span bind:this={caretMarker}></span></div>
  {/if}

  <textarea
    bind:this={textarea}
    bind:value
    {placeholder}
    spellcheck="false"
    class={[
      TEXT_LAYOUT,
      'absolute inset-0 size-full resize-none overflow-hidden bg-transparent text-transparent caret-base-content outline-none',
      'placeholder:text-base-content/40',
    ]}
    {oninput}
    {onkeydown}
    onclick={closePopup}
    onblur={closePopup}
  ></textarea>

  {#if popup}
    <!-- mousedown is cancelled so clicking a row or dragging the scrollbar keeps focus in the textarea -->
    <div
      bind:this={suggestionList}
      role="listbox"
      tabindex="-1"
      class="absolute z-30 max-h-64 w-[min(18rem,100%)] overflow-y-auto rounded-box border border-base-300 bg-base-200 shadow-lg"
      style:top="{caret.top}px"
      style:left="min({caret.left}px, 100% - min(18rem, 100%))"
      onmousedown={(e) => e.preventDefault()}
    >
      {#each popup.items as item, index (item.value + ':' + index)}
        <button
          type="button"
          role="option"
          aria-selected={index === popup.index}
          class={[
            'flex w-full items-center gap-2 px-2 py-1 text-left text-xs',
            index === popup.index ? 'bg-primary/20' : 'hover:bg-base-300',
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
          {#if item.category === 'rating'}
            <span class="text-[10px] uppercase opacity-45">rating</span>
          {:else}
            <span class="text-[10px] uppercase opacity-45">{item.category}</span>
            <span class="text-[11px] tabular-nums opacity-50">{item.postCount.toLocaleString()}</span>
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
