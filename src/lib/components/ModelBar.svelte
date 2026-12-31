<script lang="ts">
  import { Input } from '$lib/components/ui/input/index.js';
  import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
  import { Checkbox } from '$lib/components/ui/checkbox/index.js';
  import * as Popover from '$lib/components/ui/popover/index.js';
  import * as ContextMenu from '$lib/components/ui/context-menu/index.js';
  import Dialog from './Dialog.svelte';
  import SelectMenu from './SelectMenu.svelte';
  import { cn } from '$lib/utils.js';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import InfoIcon from '@lucide/svelte/icons/info';
  import { comfyModel, comfyModelChoices, fileBaseName, loraName, type ModelGuide } from '$lib/comfy';
  import { MODELS, MODES } from '$lib/napi';
  import { comfyOptions, refreshComfyOptions } from '$lib/state/comfy.svelte';
  import { loraAliases, loraFirstSeen, loraLastUsed, loraStrengths, type LoraChoice } from '$lib/state/generate.svelte';

  let {
    model,
    effort = $bindable(),
    mode = $bindable(),
    loras,
    onmodelchange,
    onloraschange,
  }: {
    model: string;
    effort: 'high' | 'medium';
    mode: 'anime' | 'furry';
    // the LoRAs for ComfyUI models, chained in the order they were picked
    loras: LoraChoice[];
    onmodelchange: (model: string) => void;
    // a LoRA was picked or dropped, or its strength changed
    onloraschange: (loras: LoraChoice[]) => void;
  } = $props();

  const hasEffort = $derived(MODELS.some((m) => m.id === model && m.mediumId));
  const comfy = $derived(!!comfyModel(model));
  // like the LoRAs, the picked model stays listed when ComfyUI doesn't have it
  const modelOptions = $derived.by(() => {
    const choices = comfyModelChoices(comfyOptions.models);
    const picked = comfyModel(model);
    if (picked && !choices.some((choice) => choice.value === model)) choices.unshift({ value: model, label: picked.label });
    return [
      ...MODELS.map((m) => ({ value: m.id as string, label: m.label as string })),
      ...choices.map((choice) => {
        const guide = comfyModel(choice.value)?.guide;
        return {
          value: choice.value,
          label: `${choice.label} (ComfyUI)`,
          oninfo: guide && (() => showGuide(choice.label, guide)),
        };
      }),
    ];
  });

  // the picked model's notes, for the ⓘ next to the picker
  const pickedGuide = $derived.by(() => {
    const picked = comfyModel(model);
    return picked?.guide ? { label: picked.label, guide: picked.guide } : null;
  });

  // the notes of the model whose ⓘ was pressed, kept while the dialog fades out
  let guideShown = $state<{ label: string; guide: ModelGuide } | null>(null);
  let guideOpen = $state(false);

  function showGuide(label: string, guide: ModelGuide) {
    guideShown = { label, guide };
    guideOpen = true;
  }

  const loraAlias = (file: string): string | undefined => loraAliases[fileBaseName(file)] || undefined;
  const loraLabel = (file: string) => loraAlias(file) ?? loraName(fileBaseName(file));

  let loraSearch = $state('');
  // the picked ones first, then the most recently generated with, then the ones never used, newest on the server
  // first. worked out when the dropdown opens so ticking one doesn't move it, ones that show up while it's open go last
  let loraOrder = $state<readonly string[]>([]);
  const usedAt = (file: string) => loraLastUsed[fileBaseName(file)] ?? 0;
  const seenAt = (file: string) => loraFirstSeen[fileBaseName(file)] ?? 0;
  const orderLoras = () => {
    const recent = comfyOptions.loras.toSorted(
      (first, second) => usedAt(second) - usedAt(first) || seenAt(second) - seenAt(first) || loraLabel(first).localeCompare(loraLabel(second)),
    );
    loraOrder = [...new Set([...loras.map((lora) => lora.file), ...recent])];
  };
  // the picked LoRAs stay listed before ComfyUI has answered, or after their files are gone. search finds a LoRA by
  // its alias or its file name
  const loraOptions = $derived.by(() => {
    const search = loraSearch.trim().toLowerCase();
    const listed = new Set([...loras.map((lora) => lora.file), ...comfyOptions.loras]);
    return [...new Set([...loraOrder.filter((file) => listed.has(file)), ...listed])]
      .map((file) => ({ file, name: loraName(fileBaseName(file)), label: loraLabel(file) }))
      .filter((option) => option.name.toLowerCase().includes(search) || option.label.toLowerCase().includes(search));
  });
  // each picked LoRA by its alias, or else the first word of its name, like turbo, pixel
  const loraSummary = $derived(
    loras.map((lora) => loraAlias(lora.file) ?? loraName(fileBaseName(lora.file)).split(/[-_\s]+/).find(Boolean) ?? lora.file).join(', ') ||
      'No LoRA',
  );

  // a touch screen gets the list in a dialog instead, which doesn't fight the page's scrolling
  const touch = matchMedia('(pointer: coarse)').matches;
  let loraPopoverOpen = $state(false);
  let loraDialogOpen = $state(false);
  let askingComfy = $state(false);

  // why ComfyUI's LoRAs are missing, shown under any picked ones
  const loraListStatus = $derived(
    comfyOptions.loras.length
      ? null
      : askingComfy
        ? 'Asking ComfyUI for its LoRAs…'
        : comfyOptions.error
          ? `ComfyUI didn't list its LoRAs: ${comfyOptions.error}`
          : comfyOptions.server
            ? 'ComfyUI has no LoRAs'
            : 'No ComfyUI server is reachable',
  );

  function setLorasOpen(open: boolean) {
    if (open) {
      orderLoras();
      askingComfy = true;
      void refreshComfyOptions().finally(() => (askingComfy = false));
    }
    if (!touch) loraPopoverOpen = open;
    else if (open) loraDialogOpen = true;
  }

  // the LoRA file the alias dialog is for
  let aliasFile = $state<string | null>(null);
  let aliasOpen = $state(false);
  let aliasInput = $state('');

  function startAlias(file: string) {
    aliasFile = file;
    aliasInput = loraAlias(file) ?? '';
    aliasOpen = true;
  }

  // an empty alias goes back to the file name. it stays saved as empty, so syncing doesn't bring the old one back
  function saveAlias(e: SubmitEvent) {
    e.preventDefault();
    if (!aliasFile) return;
    const alias = aliasInput.trim();
    loraAliases[fileBaseName(aliasFile)] = alias;
    aliasOpen = false;
  }

  // keeps intermediate text like "0." or ".5" while typing so decimals below 1 aren't wiped out
  let strengthDrafts = $state<Record<string, string>>({});

  // a LoRA picked again comes back with the strength it last had
  function toggleLora(file: string) {
    const picked = loras.some((lora) => lora.file === file);
    if (picked) delete strengthDrafts[file];
    onloraschange(picked ? loras.filter((lora) => lora.file !== file) : [...loras, { file, strength: loraStrengths[file] ?? 1 }]);
  }

  function setStrength(lora: LoraChoice, strength: number) {
    if (!Number.isFinite(strength)) return;
    loraStrengths[lora.file] = strength;
    onloraschange(loras.map((each) => (each === lora ? { ...lora, strength } : each)));
  }

  function onStrengthInput(lora: LoraChoice, raw: string) {
    strengthDrafts[lora.file] = raw;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '-' || trimmed === '.' || trimmed === '-.' || trimmed.endsWith('.')) return;
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) setStrength(lora, parsed);
  }

  function onStrengthBlur(lora: LoraChoice) {
    const raw = strengthDrafts[lora.file]?.trim();
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) setStrength(lora, parsed);
    }
    delete strengthDrafts[lora.file];
  }
</script>

<!-- the search and the LoRAs, in a dropdown or on a touch screen in a dialog -->
{#snippet loraList(listClass: string)}
  <Input class="h-8" name="loraSearch" autocomplete="off" placeholder="Search LoRAs" bind:value={loraSearch} />
  <div class={['flex flex-col gap-1 overflow-y-auto', listClass]}>
    {#each loraOptions as option (option.file)}
      {@const picked = loras.find((lora) => lora.file === option.file)}
      <!-- a right click or a long press offers the alias -->
      <ContextMenu.Root>
        <ContextMenu.Trigger>
          {#snippet child({ props })}
            <div
              {...props}
              class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm select-none [-webkit-touch-callout:none] hover:bg-muted"
            >
              <label class="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                <Checkbox checked={!!picked} onCheckedChange={() => toggleLora(option.file)} />
                <span class="min-w-0 flex-1 truncate" title={option.name}>{option.label}</span>
              </label>
              {#if picked}
                <Input
                  class="h-7 w-16 shrink-0 px-1.5 text-center"
                  type="text"
                  inputmode="decimal"
                  name="loraStrength"
                  aria-label="{option.label} strength"
                  value={strengthDrafts[option.file] ?? String(picked.strength)}
                  oninput={(e) => onStrengthInput(picked, e.currentTarget.value)}
                  onblur={() => onStrengthBlur(picked)}
                />
              {/if}
            </div>
          {/snippet}
        </ContextMenu.Trigger>
        <ContextMenu.Content class="min-w-44">
          <ContextMenu.Item onSelect={() => startAlias(option.file)}>✏️ Set alias</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>
    {/each}
    {#if loraListStatus || !loraOptions.length}
      <span class="px-2 py-1.5 text-sm opacity-60">{loraListStatus ?? 'No LoRA matches'}</span>
    {/if}
  </div>
{/snippet}

<div class="flex items-center gap-1">
  <SelectMenu value={model} options={modelOptions} class="flex-1" onchange={onmodelchange} onopen={refreshComfyOptions} />
  {#if pickedGuide}
    {@const guide = pickedGuide}
    <Button variant="outline" size="icon-sm" title="About {guide.label}" onclick={() => showGuide(guide.label, guide.guide)}>
      <InfoIcon class="size-4" />
    </Button>
  {/if}
  {#if comfy}
    <Popover.Root bind:open={() => loraPopoverOpen, setLorasOpen}>
      <Popover.Trigger
        class={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'min-w-0 flex-1 justify-between')}
        title={loras.map((lora) => `${loraLabel(lora.file)} · ${lora.strength}`).join('\n') || 'LoRA'}
      >
        <span class="truncate">{loraSummary}</span> ▾
      </Popover.Trigger>
      <Popover.Content align="start" class="flex w-72 flex-col gap-1 p-2">
        {@render loraList('max-h-72')}
      </Popover.Content>
    </Popover.Root>
    {#if touch}
      <Dialog bind:open={loraDialogOpen} title="LoRAs" menu>
        {@render loraList('max-h-[60dvh]')}
      </Dialog>
    {/if}
  {/if}
  {#if hasEffort}
    <Button variant="outline" size="sm" title="Effort" onclick={() => (effort = effort === 'high' ? 'medium' : 'high')}>
      {effort === 'high' ? '🔥 High' : '🌙 Medium'}
    </Button>
  {/if}
  <!-- the furry mode is a NovelAI prompt prefix, ComfyUI models have no such thing -->
  {#if !comfy}
    <Button variant="outline" size="sm" title="Mode" onclick={() => (mode = mode === 'anime' ? 'furry' : 'anime')}>
      {MODES[mode].label}
    </Button>
  {/if}
</div>

<Dialog bind:open={guideOpen} title="ⓘ {guideShown?.label ?? 'Model'}" focusesField={false}>
  {#if guideShown}
    <div class="flex max-h-[60dvh] flex-col gap-2 overflow-y-auto text-sm">
      <span class="font-medium">Prompting</span>
      <ul class="list-disc pl-5 opacity-80">
        {#each guideShown.guide.tips as tip (tip)}<li>{tip}</li>{/each}
      </ul>
      <span class="font-medium">Settings</span>
      <ul class="list-disc pl-5 opacity-80">
        {#each guideShown.guide.settings as setting (setting)}<li>{setting}</li>{/each}
      </ul>
    </div>
    <Button variant="outline" onclick={() => openUrl(guideShown!.guide.link)}>🔗 Model card</Button>
  {/if}
</Dialog>

<Dialog bind:open={aliasOpen} title="✏️ Alias for {aliasFile ? loraName(fileBaseName(aliasFile)) : 'LoRA'}">
  <form class="flex flex-col gap-3" onsubmit={saveAlias}>
    <Input class="w-full" name="loraAlias" autocomplete="off" placeholder="Empty uses the file name" bind:value={aliasInput} />
    <Button type="submit">Save</Button>
  </form>
</Dialog>
