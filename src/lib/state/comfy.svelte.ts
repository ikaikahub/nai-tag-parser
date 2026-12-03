import { toast } from 'svelte-sonner';
import {
  ANIMA_WORKFLOW,
  animaChoices,
  animaModel,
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
import { generationSettings, switchLora, switchModel, type GenerationSetup } from './generate.svelte';
import { comfyAddresses } from './settings.svelte';

export type ServerStatus = 'checking' | 'online' | 'offline';

// the models, LoRAs, samplers and schedulers the active ComfyUI server offers
export const comfyOptions = $state<ComfyOptions & { server: string | null; error: string }>({
  models: [],
  samplers: [],
  schedulers: [],
  loras: [],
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
export async function resolveActiveComfyServer(exclude?: ReadonlySet<string>): Promise<string | null> {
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

// updates a GenerationSetup (sidebar or preview settings) when switching to a server with different files/options
export function reconcileComfySetup(
  setup: Pick<GenerationSetup, 'model' | 'lora' | 'params'>,
  options: ComfyOptions,
  server: string,
  actions: { setModel?: (model: string) => void; setLora?: (lora: string) => void; notify?: boolean } = {},
) {
  if (!animaModel(setup.model)) return;

  if (options.models.length > 0) {
    const installedAnima = animaChoices(options.models).filter((choice) => modelFile(choice.value, options.models) !== undefined);
    const resolved = modelFile(setup.model, options.models);
    if (resolved) {
      const targetId = modelIdOfFile(resolved, options.models);
      if (targetId !== setup.model) setup.model = targetId;
    } else if (installedAnima.length > 0) {
      const previousLabel = animaModel(setup.model)?.label ?? setup.model;
      const fallback = installedAnima[0];
      if (actions.setModel) actions.setModel(fallback.value);
      else setup.model = fallback.value;
      if (actions.notify) toast.warning(`Model "${previousLabel}" isn't on ${serverLabel(server)}, switched to ${fallback.label}`);
    }
  }

  if (setup.lora) {
    const matched = matchLora(setup.lora, options.loras);
    if (matched !== undefined) {
      if (matched !== setup.lora) setup.lora = matched;
    } else {
      const missingName = loraName(fileBaseName(setup.lora));
      if (actions.setLora) actions.setLora('');
      else setup.lora = '';
      if (actions.notify) toast.warning(`LoRA "${missingName}" isn't on ${serverLabel(server)}, switched to No LoRA`);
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
      reconcileComfySetup(generationSettings, options, server, { setModel: switchModel, setLora: switchLora, notify: true });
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

export async function ensureComfyServer(exclude?: ReadonlySet<string>): Promise<string | null> {
  const primary = comfyAddresses()[0];
  if (!exclude?.size && primary && comfyOptions.server === primary && (await comfyReachable(primary))) {
    comfyServerStatus[primary] = 'online';
    return primary;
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
