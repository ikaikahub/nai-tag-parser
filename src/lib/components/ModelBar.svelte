<script lang="ts">
  import { Input } from '$lib/components/ui/input/index.js';
  import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
  import { Checkbox } from '$lib/components/ui/checkbox/index.js';
  import * as Popover from '$lib/components/ui/popover/index.js';
  import * as ContextMenu from '$lib/components/ui/context-menu/index.js';
  import Dialog from './Dialog.svelte';
  import SelectMenu from './SelectMenu.svelte';
  import { cn } from '$lib/utils.js';
  import { animaChoices, animaModel, fileBaseName, loraName } from '$lib/comfy';
  import { MODELS, MODES } from '$lib/napi';
  import { comfyOptions, refreshComfyOptions } from '$lib/state/comfy.svelte';
  import { loraAliases, loraStrengths, type LoraChoice } from '$lib/state/generate.svelte';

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
    // the LoRAs for Anima models, chained in the order they were picked
    loras: LoraChoice[];
    onmodelchange: (model: string) => void;
    // a LoRA was picked or dropped, or its strength changed
    onloraschange: (loras: LoraChoice[]) => void;
  } = $props();

  const hasEffort = $derived(MODELS.some((m) => m.id === model && m.mediumId));
  const anima = $derived(!!animaModel(model));
  // like the LoRAs, the picked model stays listed when ComfyUI doesn't have it
  const modelOptions = $derived.by(() => {
    const choices = animaChoices(comfyOptions.models);
    const picked = animaModel(model);
    if (picked && !choices.some((choice) => choice.value === model)) choices.unshift({ value: model, label: picked.label });
    return [
      ...MODELS.map((m) => ({ value: m.id as string, label: m.label as string })),
      ...choices.map((choice) => ({ value: choice.value, label: `${choice.label} (ComfyUI)` })),
    ];
  });

  const loraAlias = (file: string): string | undefined => loraAliases[fileBaseName(file)] || undefined;
  const loraLabel = (file: string) => loraAlias(file) ?? loraName(fileBaseName(file));

  let loraSearch = $state('');
  // the picked ones first, worked out when the dropdown opens so ticking one doesn't move it. ones that show up while
  // it's open go last
  let loraOrder = $state<readonly string[]>([]);
  const orderLoras = () => (loraOrder = [...new Set([...loras.map((lora) => lora.file), ...comfyOptions.loras])]);
  // the picked LoRAs stay listed before ComfyUI has answered, or after their files are gone. search finds a LoRA by
  // its alias or its file name
  const loraOptions = $derived.by(() => {
    const search = loraSearch.trim().toLowerCase();
    return [...new Set([...loraOrder, ...loras.map((lora) => lora.file), ...comfyOptions.loras])]
      .map((file) => ({ file, name: loraName(fileBaseName(file)), label: loraLabel(file) }))
      .filter((option) => option.name.toLowerCase().includes(search) || option.label.toLowerCase().includes(search));
  });
  // each picked LoRA by its alias, or else the first word of its name, like turbo, pixel
  const loraSummary = $derived(
    loras.map((lora) => loraAlias(lora.file) ?? loraName(fileBaseName(lora.file)).split(/[-_\s]+/).find(Boolean) ?? lora.file).join(', ') ||
      'No LoRA',
  );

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

  // a LoRA picked again comes back with the strength it last had
  function toggleLora(file: string) {
    const picked = loras.some((lora) => lora.file === file);
    onloraschange(picked ? loras.filter((lora) => lora.file !== file) : [...loras, { file, strength: loraStrengths[file] ?? 1 }]);
  }

  function setStrength(lora: LoraChoice, strength: number | null) {
    if (typeof strength !== 'number' || Number.isNaN(strength)) return;
    loraStrengths[lora.file] = strength;
    onloraschange(loras.map((each) => (each === lora ? { ...lora, strength } : each)));
  }
</script>

<div class="flex items-center gap-1">
  <SelectMenu value={model} options={modelOptions} class="flex-1" onchange={onmodelchange} onopen={refreshComfyOptions} />
  {#if anima}
    <Popover.Root
      onOpenChange={(open) => {
        if (!open) return;
        orderLoras();
        refreshComfyOptions();
      }}
    >
      <Popover.Trigger
        class={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'min-w-0 flex-1 justify-between')}
        title={loras.map((lora) => `${loraLabel(lora.file)} · ${lora.strength}`).join('\n') || 'LoRA'}
      >
        <span class="truncate">{loraSummary}</span> ▾
      </Popover.Trigger>
      <!-- ticking a LoRA rewrites the prompt, which briefly focuses its box so Ctrl+Z can undo it. a trapped focus
           would be pulled straight back -->
      <Popover.Content align="start" class="flex w-72 flex-col gap-1 p-2" trapFocus={false}>
        <Input class="h-8" name="loraSearch" autocomplete="off" placeholder="Search LoRAs" bind:value={loraSearch} />
        <div class="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {#each loraOptions as option (option.file)}
            {@const picked = loras.find((lora) => lora.file === option.file)}
            <!-- a right click or a long press offers the alias -->
            <ContextMenu.Root>
              <ContextMenu.Trigger>
                {#snippet child({ props })}
                  <label
                    {...props}
                    class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm select-none [-webkit-touch-callout:none] hover:bg-muted"
                  >
                    <Checkbox checked={!!picked} onCheckedChange={() => toggleLora(option.file)} />
                    <span class="min-w-0 flex-1 truncate" title={option.name}>{option.label}</span>
                    {#if picked}
                      <Input
                        class="h-7 w-16 shrink-0 px-1.5 text-center"
                        type="number"
                        name="loraStrength"
                        aria-label="{option.label} strength"
                        min="0"
                        max="2"
                        step="0.05"
                        bind:value={() => picked.strength, (strength) => setStrength(picked, strength)}
                      />
                    {/if}
                  </label>
                {/snippet}
              </ContextMenu.Trigger>
              <ContextMenu.Content class="min-w-44">
                <ContextMenu.Item onSelect={() => startAlias(option.file)}>✏️ Set alias</ContextMenu.Item>
              </ContextMenu.Content>
            </ContextMenu.Root>
          {:else}
            <span class="px-2 py-1.5 text-sm opacity-60">
              {comfyOptions.loras.length ? 'No LoRA matches' : 'ComfyUI has no LoRAs'}
            </span>
          {/each}
        </div>
      </Popover.Content>
    </Popover.Root>
  {/if}
  {#if hasEffort}
    <Button variant="outline" size="sm" title="Effort" onclick={() => (effort = effort === 'high' ? 'medium' : 'high')}>
      {effort === 'high' ? '🔥 High' : '🌙 Medium'}
    </Button>
  {/if}
  <!-- the furry mode is a NovelAI prompt prefix, Anima has no such thing -->
  {#if !anima}
    <Button variant="outline" size="sm" title="Mode" onclick={() => (mode = mode === 'anime' ? 'furry' : 'anime')}>
      {MODES[mode].label}
    </Button>
  {/if}
</div>

<Dialog bind:open={aliasOpen} title="✏️ Alias for {aliasFile ? loraName(fileBaseName(aliasFile)) : 'LoRA'}">
  <form class="flex flex-col gap-3" onsubmit={saveAlias}>
    <Input class="w-full" name="loraAlias" autocomplete="off" placeholder="Empty uses the file name" bind:value={aliasInput} />
    <Button type="submit">Save</Button>
  </form>
</Dialog>
