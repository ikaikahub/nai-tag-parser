<script lang="ts" generics="T extends string | number">
  import * as Select from '$lib/components/ui/select/index.js';
  import type { ClassValue } from 'svelte/elements';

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
    // options sharing a group are expected next to each other, and the group's name is shown above the first one
    options: readonly { value: T; label: string; suffix?: string; hint?: string; group?: string }[];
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
</script>

<Select.Root type="single" value={String(value)} onValueChange={pick} onOpenChange={(open) => open && onopen?.()} {disabled}>
  <Select.Trigger
    size="sm"
    {side}
    class={[
      'min-w-0',
      minimal && 'h-auto data-[size=sm]:h-auto gap-1 border-0 bg-transparent px-1.5 py-1 text-xs shadow-none hover:bg-muted dark:bg-transparent dark:hover:bg-muted',
      triggerClass,
    ]}
    {title}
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
      </Select.Item>
    {/each}
  </Select.Content>
</Select.Root>
