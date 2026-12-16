<script lang="ts">
  import { Input } from '$lib/components/ui/input/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import * as ContextMenu from '$lib/components/ui/context-menu/index.js';
  import Dialog from './Dialog.svelte';
  import SelectMenu from './SelectMenu.svelte';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import InfoIcon from '@lucide/svelte/icons/info';
  import { animaChoices, comfyModel, fileBaseName, loraName, type ModelGuide } from '$lib/comfy';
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
    const choices = animaChoices(comfyOptions.models);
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

  const usedAt = (file: string) => loraLastUsed[fileBaseName(file)] ?? 0;
  const seenAt = (file: string) => loraFirstSeen[fileBaseName(file)] ?? 0;
  const orderedLoras = $derived(
    comfyOptions.loras.toSorted(
      (first, second) => usedAt(second) - usedAt(first) || seenAt(second) - seenAt(first) || loraLabel(first).localeCompare(loraLabel(second)),
    ),
  );
  const pickedFiles = $derived(new Set(loras.map((lora) => lora.file)));
  const unselectedLoras = $derived(orderedLoras.filter((file) => !pickedFiles.has(file)));

  const loraOption = (file: string) => {
    const alias = loraAlias(file);
    return { value: file, label: loraLabel(file), hint: alias ? loraName(fileBaseName(file)) : undefined };
  };

  const rowLoraOptions = (currentFile: string) => {
    const available = orderedLoras.filter((file) => file === currentFile || !pickedFiles.has(file));
    if (!available.includes(currentFile)) available.unshift(currentFile);
    return [{ value: '', label: 'None' }, ...available.map(loraOption)];
  };

  const addLoraOptions = $derived([{ value: '', label: loras.length ? '+ Add LoRA' : 'No LoRA' }, ...unselectedLoras.map(loraOption)]);

  let askingComfy = $state(false);

  // why ComfyUI's LoRAs are missing, shown when none are available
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

  function onLoraMenuOpen() {
    askingComfy = true;
    void refreshComfyOptions().finally(() => (askingComfy = false));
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

  // a LoRA picked again comes back with the strength it last had
  function addLora(file: string) {
    if (!file || loras.some((lora) => lora.file === file)) return;
    onloraschange([...loras, { file, strength: loraStrengths[file] ?? 1 }]);
  }

  function replaceLora(target: LoraChoice, nextFile: string) {
    if (!nextFile) {
      onloraschange(loras.filter((lora) => lora !== target));
      return;
    }
    if (nextFile === target.file) return;
    onloraschange(loras.map((lora) => (lora === target ? { file: nextFile, strength: loraStrengths[nextFile] ?? 1 } : lora)));
  }

  function removeLora(target: LoraChoice) {
    onloraschange(loras.filter((lora) => lora !== target));
  }

  function setStrength(lora: LoraChoice, strength: number | null) {
    if (typeof strength !== 'number' || Number.isNaN(strength)) return;
    loraStrengths[lora.file] = strength;
    onloraschange(loras.map((each) => (each === lora ? { ...lora, strength } : each)));
  }
</script>

<div class="flex flex-col gap-1.5">
  <div class="flex items-center gap-1">
    <SelectMenu value={model} options={modelOptions} class="flex-1" onchange={onmodelchange} onopen={refreshComfyOptions} />
    {#if pickedGuide}
      {@const guide = pickedGuide}
      <Button variant="outline" size="icon-sm" title="About {guide.label}" onclick={() => showGuide(guide.label, guide.guide)}>
        <InfoIcon class="size-4" />
      </Button>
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

  {#if comfy}
    <div class="flex flex-col gap-1">
      {#each loras as lora (lora.file)}
        <div class="flex items-center gap-1">
          <!-- a right click or a long press offers the alias -->
          <ContextMenu.Root>
            <ContextMenu.Trigger>
              {#snippet child({ props })}
                <div {...props} class="min-w-0 flex-1 [-webkit-touch-callout:none]">
                  <SelectMenu
                    bind:value={() => lora.file, (file) => replaceLora(lora, file)}
                    options={rowLoraOptions(lora.file)}
                    class="w-full"
                    title="LoRA · right-click to set alias"
                    onopen={onLoraMenuOpen}
                  />
                </div>
              {/snippet}
            </ContextMenu.Trigger>
            <ContextMenu.Content class="min-w-44">
              <ContextMenu.Item onSelect={() => startAlias(lora.file)}>✏️ Set alias</ContextMenu.Item>
            </ContextMenu.Content>
          </ContextMenu.Root>
          <Input
            class="h-8 w-16 shrink-0 px-1.5 text-center"
            type="number"
            name="loraStrength"
            aria-label="{loraLabel(lora.file)} strength"
            min="-2"
            max="2"
            step="0.05"
            bind:value={() => lora.strength, (strength) => setStrength(lora, strength)}
          />
          <Button variant="ghost" size="icon-sm" type="button" title="Remove LoRA" onclick={() => removeLora(lora)}>×</Button>
        </div>
      {/each}
      {#if !loras.length || unselectedLoras.length}
        <SelectMenu
          bind:value={() => '', addLora}
          options={addLoraOptions}
          class="w-full"
          title="Add LoRA"
          onopen={onLoraMenuOpen}
        />
      {/if}
      {#if loraListStatus && !loras.length}
        <span class="px-1 text-xs opacity-60">{loraListStatus}</span>
      {/if}
    </div>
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
