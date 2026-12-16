import { untrack } from 'svelte';
import { toast } from 'svelte-sonner';
import {
  ANIMA_WORKFLOW,
  animaChoices,
  comfyModel,
  ComfyUnreachableError,
  comfyReachable,
  fileBaseName,
  findNodes,
  getComfyOptions,
  loraName,
  matchLora,
  modelFile,
  modelIdOfFile,
  serverLabel,
  type ChoiceGuide,
  type ComfyOptions,
} from '$lib/comfy';
import { promptLoras, withPromptLoras, type PromptLora } from '$lib/prompt';
import {
  generationSettings,
  isTurboLora,
  loraFirstSeen,
  prompt,
  sameLoras,
  switchLoras,
  switchModel,
  type GenerationSetup,
  type LoraChoice,
} from './generate.svelte';
import { comfyAddresses } from './settings.svelte';

export type ServerStatus = 'checking' | 'online' | 'offline';

// the models, LoRAs, samplers and schedulers the active ComfyUI server offers
export const comfyOptions = $state<ComfyOptions & { server: string | null; error: string }>({
  models: [],
  samplers: [],
  schedulers: [],
  loras: [],
  ipAdapters: [],
  server: null,
  error: '',
});

export const comfyServerStatus = $state<Record<string, ServerStatus>>({});

// the popup shown when no ComfyUI server answers, from whichever page was asking
export const comfyUnavailable = $state({ open: false });

// true when the error was ComfyUI not answering, which opens the popup instead of showing the error
export function handleUnreachable(error: unknown) {
  if (!(error instanceof ComfyUnreachableError)) return false;
  comfyUnavailable.open = true;
  return true;
}

// probes all configured servers in parallel and returns the highest-priority reachable one
async function resolveActiveComfyServer(exclude?: ReadonlySet<string>): Promise<string | null> {
  const candidates = comfyAddresses().filter((address) => !exclude?.has(address));
  if (!candidates.length) return null;
  const checks = candidates.map(async (address) => {
    const ok = await comfyReachable(address);
    comfyServerStatus[address] = ok ? 'online' : 'offline';
    return ok ? address : null;
  });
  for (const check of checks) {
    const reachable = await check;
    if (reachable) return reachable;
  }
  return null;
}

// for checking before a generation, answers as soon as any server does instead of waiting on the ones above it
export async function anyComfyServerReachable(): Promise<boolean> {
  const checks = comfyAddresses().map(async (address) => {
    const ok = await comfyReachable(address);
    comfyServerStatus[address] = ok ? 'online' : 'offline';
    if (!ok) throw new Error(`${address} didn't answer`);
  });
  return Promise.any(checks).then(
    () => true,
    () => false,
  );
}

// updates a GenerationSetup (sidebar or preview settings) when switching to a server with different files/options
export function reconcileComfySetup(
  setup: Pick<GenerationSetup, 'model' | 'loras' | 'params'>,
  options: ComfyOptions,
  server: string,
  // keepLoras: the Generate page's prompt picks its LoRAs, so they're left as written there
  actions: { setModel?: (model: string) => void; setLoras?: (loras: LoraChoice[]) => void; keepLoras?: boolean; notify?: boolean } = {},
) {
  const comfy = comfyModel(setup.model);
  if (!comfy) return;

  if (options.models.length > 0) {
    const installed = animaChoices(options.models).filter((choice) => modelFile(choice.value, options) !== undefined);
    const resolved = modelFile(setup.model, options);
    if (resolved) {
      const targetId = modelIdOfFile(resolved, options.models);
      if (targetId !== setup.model) setup.model = targetId;
    } else if (installed.length > 0) {
      const previousLabel = comfy.label;
      const fallback = installed[0];
      if (actions.setModel) actions.setModel(fallback.value);
      else setup.model = fallback.value;
      if (actions.notify) toast.warning(`Model "${previousLabel}" isn't on ${serverLabel(server)}, switched to ${fallback.label}`);
    }
  }

  // a LoRA the server doesn't have is dropped, the others stay picked
  if (!actions.keepLoras) {
    const kept = setup.loras.flatMap((lora) => {
      const matched = matchLora(lora.file, options.loras);
      if (matched) return [{ ...lora, file: matched }];
      if (actions.notify) toast.warning(`LoRA "${loraName(fileBaseName(lora.file))}" isn't on ${serverLabel(server)}, left it out`);
      return [];
    });
    if (kept.length !== setup.loras.length) {
      if (actions.setLoras) actions.setLoras(kept);
      else setup.loras = kept;
    } else if (kept.some((lora, index) => lora.file !== setup.loras[index].file)) {
      setup.loras = kept;
    }
  }

  if (options.samplers.length > 0 && !options.samplers.includes(setup.params.sampler)) {
    const previous = setup.params.sampler;
    const fallback = options.samplers.includes('euler') ? 'euler' : options.samplers[0];
    setup.params.sampler = fallback;
    if (actions.notify) toast.warning(`Sampler "${previous}" isn't on ${serverLabel(server)}, switched to ${fallback}`);
  }

  if (options.schedulers.length > 0 && !options.schedulers.includes(setup.params.scheduler)) {
    const previous = setup.params.scheduler;
    const fallback = options.schedulers.includes('simple') ? 'simple' : options.schedulers[0];
    setup.params.scheduler = fallback;
    if (actions.notify) toast.warning(`Scheduler "${previous}" isn't on ${serverLabel(server)}, switched to ${fallback}`);
  }
}

// bumped by each refresh, so a slow failure from an older list can't overwrite the newer answer
let refreshVersion = 0;
let activeRefresh: Promise<string | null> | null = null;

async function fetchActiveOptions(exclude?: ReadonlySet<string>): Promise<string | null> {
  const version = ++refreshVersion;
  const tried = new Set(exclude);
  const nodes = findNodes(ANIMA_WORKFLOW);

  for (;;) {
    const server = await resolveActiveComfyServer(tried);
    if (version !== refreshVersion) return comfyOptions.server;
    if (!server) {
      Object.assign(comfyOptions, { server: null, error: '' });
      return null;
    }
    try {
      const options = await getComfyOptions(server, ANIMA_WORKFLOW, nodes);
      if (version !== refreshVersion) return comfyOptions.server;
      comfyServerStatus[server] = 'online';
      Object.assign(comfyOptions, options, { server, error: '' });
      const seenAt = Date.now();
      for (const file of options.loras) loraFirstSeen[fileBaseName(file)] ??= seenAt;
      reconcileComfySetup(generationSettings, options, server, { setModel: switchModel, keepLoras: true, notify: true });
      return server;
    } catch (e) {
      if (version !== refreshVersion) return comfyOptions.server;
      if (e instanceof ComfyUnreachableError) {
        comfyServerStatus[server] = 'offline';
        tried.add(server);
        continue;
      }
      // no popup here, this runs on its own at launch and while servers change. generating shows it instead
      comfyOptions.server = server;
      comfyOptions.error = e instanceof Error ? e.message : String(e);
      return server;
    }
  }
}

export function refreshComfyOptions(exclude?: ReadonlySet<string>): Promise<string | null> {
  if (exclude?.size) return fetchActiveOptions(exclude);
  if (!activeRefresh) {
    activeRefresh = fetchActiveOptions().finally(() => {
      activeRefresh = null;
    });
  }
  return activeRefresh;
}

// the server already in use when it still answers. the ones above it that were down are checked without holding up
// this generation, and one that came back is used from the next one on
export async function ensureComfyServer(exclude?: ReadonlySet<string>): Promise<string | null> {
  const addresses = comfyAddresses();
  const active = comfyOptions.server;
  if (!exclude?.size && active && addresses.includes(active) && (await comfyReachable(active))) {
    comfyServerStatus[active] = 'online';
    const higher = addresses.slice(0, addresses.indexOf(active));
    if (higher.length) {
      void Promise.all(
        higher.map(async (address) => {
          const reachable = await comfyReachable(address);
          comfyServerStatus[address] = reachable ? 'online' : 'offline';
          return reachable;
        }),
      ).then((reachable) => {
        if (reachable.some(Boolean)) void refreshComfyOptions();
      });
    }
    return active;
  }
  return refreshComfyOptions(exclude);
}

export async function probeComfyServers() {
  const addresses = comfyAddresses();
  const activeSet = new Set(addresses);
  for (const key of Object.keys(comfyServerStatus)) {
    if (!activeSet.has(key)) delete comfyServerStatus[key];
  }
  for (const address of addresses) comfyServerStatus[address] = 'checking';
  await Promise.all([
    ...addresses.map(async (address) => {
      comfyServerStatus[address] = (await comfyReachable(address)) ? 'online' : 'offline';
    }),
    refreshComfyOptions(),
  ]);
}

// the ones adding noise first, then the deterministic ones. in each, fastest first, and within the same speed
// the default leads, labelled ai comes next to last and bad last. the current value stays listed even before
// ComfyUI has answered, if it doesn't know it or if it's hidden
export function comfyChoices(list: string[], current: string, guide: ChoiceGuide) {
  const shown = list.filter((value) => value === current || !guide.hidden?.has(value));
  const values = shown.includes(current) ? shown : [current, ...shown];
  const group = (value: string) => (guide.addsNoise ? (guide.addsNoise.has(value) ? 'Adds noise' : 'Deterministic') : undefined);
  const groupOrder = (value: string) => (guide.addsNoise?.has(value) ? 0 : 1);
  const lookOrder = (value: string) => {
    const label = guide.labels[value] ?? '';
    return /\bbad\b/i.test(label) ? 2 : /\bai\b/i.test(label) ? 1 : 0;
  };
  const time = (value: string) => guide.time?.[value] ?? 1;
  const isDefault = (value: string) => (guide.labels[value] === 'default' ? 0 : 1);
  return values
    .toSorted(
      (first, second) =>
        groupOrder(first) - groupOrder(second) ||
        time(first) - time(second) ||
        lookOrder(first) - lookOrder(second) ||
        isDefault(first) - isDefault(second) ||
        first.localeCompare(second),
    )
    .map((value) => {
      const time = guide.time?.[value];
      const hints = [guide.labels[value], guide.hidden?.has(value) && 'broken on Anima'];
      return {
        value,
        label: value,
        suffix: time ? `${time}× time` : undefined,
        hint: hints.filter(Boolean).join(' · ') || undefined,
        group: group(value),
      };
    });
}

// LoRAs as the prompt's <lora:> tags name them
export const asPromptLoras = (loras: readonly LoraChoice[]): PromptLora[] =>
  loras.map(({ file, strength }) => ({ name: loraName(fileBaseName(file)), strength }));

// picking LoRAs in the Generate page's dropdown writes their tags at the end of its prompt
export const withDropdownLoras = (text: string, loras: readonly LoraChoice[]) => withPromptLoras(text, asPromptLoras(loras));

// a Turbo model has no use for the Turbo LoRA, so switching the Generate page onto one takes its tag out
export function withoutTurboLora(text: string) {
  const written = promptLoras(text);
  return written.some((lora) => isTurboLora(lora.name)) ? withPromptLoras(text, written.filter((lora) => !isTurboLora(lora.name))) : text;
}

// the Generate page's LoRAs were only in the dropdown before the prompt could name them
if (comfyModel(generationSettings.model) && generationSettings.loras.length && !promptLoras(prompt.text).length) {
  prompt.text = withDropdownLoras(prompt.text, generationSettings.loras);
}

// the Generate page's prompt is what picks its LoRAs, matched to ComfyUI's files again whenever it lists them. a
// name ComfyUI doesn't have stays as written, and is left out with a warning when generating
$effect.root(() => {
  $effect(() => {
    if (!comfyModel(generationSettings.model)) return;
    const written = promptLoras(prompt.text);
    const installed = [...comfyOptions.loras];
    untrack(() => {
      // before ComfyUI has answered, a LoRA keeps the file it had
      const pickedFiles = generationSettings.loras.map((lora) => lora.file);
      const loras = written.map(({ name, strength }) => ({
        file: matchLora(name, installed) || matchLora(name, pickedFiles) || name,
        strength,
      }));
      if (!sameLoras(loras, generationSettings.loras)) switchLoras(loras);
    });
  });
});
