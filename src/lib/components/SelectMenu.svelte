<script lang="ts" generics="T extends string | number">
  import * as Select from '$lib/components/ui/select/index.js';
  import type { ClassValue } from 'svelte/elements';
  import CheckIcon from '@lucide/svelte/icons/check';
  import InfoIcon from '@lucide/svelte/icons/info';
  import Dialog from './Dialog.svelte';

  let {
    value = $bindable(),
    options,
    class: triggerClass,
    minimal = false,
    disabled = false,
    side = 'bottom',
    title,
    onchange,
    onopen,
  }: {
    value: T;
    // the suffix sits right after the label and the hint is pushed to the right, both greyed out in the list.
    // options sharing a group are expected next to each other, and the group's name is shown above the first one.
    // oninfo gives an option an ⓘ at the end of its row, which closes the list without picking it
    options: readonly { value: T; label: string; suffix?: string; hint?: string; group?: string; oninfo?: () => void }[];
    class?: ClassValue;
    // just the text and an arrow, for small pickers next to something else
    minimal?: boolean;
    disabled?: boolean;
    side?: 'top' | 'right' | 'bottom' | 'left';
    title?: string;
    onchange?: (value: T) => void;
    // for lists worth reloading each time they're looked at
    onopen?: () => void;
  } = $props();

  const current = $derived(options.find((option) => option.value === value));

  // the select works in strings, numbers are matched back to their option
  function pick(picked: string) {
    const option = options.find((each) => String(each.value) === picked);
    if (!option || option.value === value) return;
    value = option.value;
    onchange?.(option.value);
  }

  // a touch screen gets the list in a dialog instead, which doesn't fight the page's scrolling. the select stays for
  // its trigger and never opens itself. the dialog opens on the trigger's click: the select opens as the finger
  // lifts, and the tap's click that follows would land on whichever option is under it
  const touch = matchMedia('(pointer: coarse)').matches;
  let selectOpen = $state(false);
  let dialogOpen = $state(false);

  function setOpen(open: boolean) {
    if (open) onopen?.();
    if (!touch) selectOpen = open;
  }

  function showInfo(oninfo: () => void) {
    selectOpen = false;
    dialogOpen = false;
    oninfo();
  }
</script>

{#snippet infoButton(oninfo: () => void, label: string)}
  <!-- the row picks its option on pointerup unless that's prevented, which a press on the ⓘ does -->
  <button
    type="button"
    class="shrink-0 rounded-md p-1 opacity-50 hover:bg-muted hover:opacity-100"
    title="About {label}"
    aria-label="About {label}"
    onpointerdown={(e) => e.preventDefault()}
    onpointerup={(e) => {
      e.preventDefault();
      showInfo(oninfo);
    }}
    onclick={(e) => {
      e.stopPropagation();
      if (e.detail === 0) showInfo(oninfo);
    }}
  >
    <InfoIcon class="size-4" />
  </button>
{/snippet}

<Select.Root type="single" value={String(value)} onValueChange={pick} bind:open={() => selectOpen, setOpen} {disabled}>
  <Select.Trigger
    size="sm"
    {side}
    class={[
      'min-w-0',
      minimal && 'h-auto data-[size=sm]:h-auto gap-1 border-0 bg-transparent px-1.5 py-1 text-xs shadow-none hover:bg-muted dark:bg-transparent dark:hover:bg-muted',
      triggerClass,
    ]}
    {title}
    onclick={() => {
      if (touch) dialogOpen = true;
    }}
  >
    <span class="truncate">{current?.label ?? ''}</span>
  </Select.Trigger>
  <Select.Content {side}>
    {#each options as option, index (option.value)}
      {#if option.group && option.group !== options[index - 1]?.group}
        <Select.Label>{option.group}</Select.Label>
      {/if}
      <Select.Item value={String(option.value)} label={option.label}>
        <span>{option.label}{#if option.suffix}<span class="ml-2 text-xs opacity-50">{option.suffix}</span>{/if}</span>
        {#if option.hint}<span class="ml-auto pl-4 text-xs opacity-50">{option.hint}</span>{/if}
        {#if option.oninfo}
          <span class={['-my-1', !option.hint && 'ml-auto pl-4']}>{@render infoButton(option.oninfo, option.label)}</span>
        {/if}
      </Select.Item>
    {/each}
  </Select.Content>
</Select.Root>

{#if touch}
  <Dialog bind:open={dialogOpen} title={title ?? current?.label ?? 'Choose'} menu>
    {#each options as option, index (option.value)}
      {@const selected = option.value === value}
      {#if option.group && option.group !== options[index - 1]?.group}
        <span class="px-2 pt-2 pb-1 text-xs text-muted-foreground">{option.group}</span>
      {/if}
      <!-- the picked one starts in view, like a phone's own pickers. the ⓘ sits beside the row's button, not in it -->
      <div class={['flex items-center rounded-md hover:bg-muted', selected && 'bg-muted']}>
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left text-sm"
          {@attach (button) => {
            if (selected) button.scrollIntoView({ block: 'center' });
          }}
          onclick={() => {
            pick(String(option.value));
            dialogOpen = false;
          }}
        >
          <span class="min-w-0 flex-1">{option.label}{#if option.suffix}<span class="ml-2 text-xs opacity-50">{option.suffix}</span>{/if}</span>
          {#if option.hint}<span class="text-xs opacity-50">{option.hint}</span>{/if}
          <CheckIcon class={['size-4 shrink-0', !selected && 'invisible']} />
        </button>
        {#if option.oninfo}<span class="pr-1">{@render infoButton(option.oninfo, option.label)}</span>{/if}
      </div>
    {/each}
  </Dialog>
{/if}
