import { fetch } from '@tauri-apps/plugin-http';
import WebSocket from '@tauri-apps/plugin-websocket';
import type { Resolution } from '$lib/presets';

export class ComfyError extends Error {}

type ComfyNode = { class_type: string; inputs: Record<string, unknown> };
export type ComfyWorkflow = Record<string, ComfyNode>;

const MODEL_INPUTS = ['unet_name', 'ckpt_name'] as const;

export type WorkflowNodes = {
  sampler: string;
  positive: string;
  negative: string;
  latent: string;
  loader: string;
  modelInput: (typeof MODEL_INPUTS)[number];
};

export type SeedControl = 'fixed' | 'increment' | 'decrement' | 'randomize';

export type ComfySettings = {
  model: string;
  seed: number;
  seedControl: SeedControl;
  steps: number;
  cfg: number;
  sampler: string;
  scheduler: string;
  denoise: number;
  size: Resolution;
  batchSize: number;
};

export type ComfyOptions = { models: string[]; samplers: string[]; schedulers: string[]; loras: string[] };

export type ComfyImage = { bytes: Uint8Array; extension: string };

const POLL_MS = 500;

// the workflow from Anima's model card image (circlestone-labs/Anima), the model file is filled in per model.
// ComfyUI needs the model in models/diffusion_models, the text encoder in text_encoders and the VAE in vae
export const ANIMA_WORKFLOW: ComfyWorkflow = {
  '1': { class_type: 'PreviewImage', inputs: { images: ['8', 0] } },
  '8': { class_type: 'VAEDecode', inputs: { samples: ['19', 0], vae: ['15', 0] } },
  '11': { class_type: 'CLIPTextEncode', inputs: { text: '', clip: ['45', 0] } },
  '12': { class_type: 'CLIPTextEncode', inputs: { text: '', clip: ['45', 0] } },
  '15': { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
  '19': {
    class_type: 'KSampler',
    inputs: {
      seed: 0,
      steps: 30,
      cfg: 4,
      sampler_name: 'er_sde',
      scheduler: 'simple',
      denoise: 1,
      model: ['44', 0],
      positive: ['11', 0],
      negative: ['12', 0],
      latent_image: ['28', 0],
    },
  },
  '28': { class_type: 'EmptyLatentImage', inputs: { width: 1024, height: 1024, batch_size: 1 } },
  '44': { class_type: 'UNETLoader', inputs: { unet_name: '', weight_dtype: 'default' } },
  '45': { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_06b_base.safetensors', type: 'stable_diffusion', device: 'default' } },
};

// defaults from the model card: Turbo is distilled for CFG 1 and 8-12 steps, the others want 30-50 steps at CFG 4-5
export const ANIMA_MODELS = [
  { id: 'anima-turbo', label: 'Anima Turbo', file: 'anima-turbo-v1.1.safetensors', steps: 8, cfg: 1, scoreTags: true },
  { id: 'anima-aesthetic', label: 'Anima Aesthetic', file: 'anima-aesthetic-v1.1.safetensors', steps: 30, cfg: 4, scoreTags: false },
  { id: 'anima-base', label: 'Anima Base', file: 'anima-base-v1.0.safetensors', steps: 30, cfg: 4, scoreTags: true },
] as const;

export type AnimaModel = (typeof ANIMA_MODELS)[number];

export const animaModel = (id: string): AnimaModel | undefined => ANIMA_MODELS.find((model) => model.id === id);

function linkedNode(workflow: ComfyWorkflow, id: string, input: string) {
  const value = workflow[id].inputs[input];
  if (Array.isArray(value) && typeof value[0] === 'string' && workflow[value[0]]) return value[0];
  throw new ComfyError(`Nothing is connected to the ${input} input of ${workflow[id].class_type}`);
}

function numberInput(node: ComfyNode, input: string) {
  const value = node.inputs[input];
  if (typeof value !== 'number') throw new ComfyError(`${node.class_type} ${input} needs to be a number in the workflow`);
  return value;
}

function stringInput(node: ComfyNode, input: string) {
  const value = node.inputs[input];
  if (typeof value !== 'string') throw new ComfyError(`${node.class_type} ${input} needs to be set in the workflow`);
  return value;
}

export function parseWorkflow(text: string): ComfyWorkflow {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ComfyError("That file isn't JSON");
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new ComfyError("That file isn't a ComfyUI workflow");
  if ('nodes' in parsed && 'links' in parsed) throw new ComfyError('Export the workflow from ComfyUI with Workflow → Export (API)');
  const isNode = (node: unknown) =>
    typeof node === 'object' && node !== null && 'class_type' in node && typeof node.class_type === 'string' && 'inputs' in node;
  if (!Object.values(parsed).every(isNode)) throw new ComfyError("That file isn't a ComfyUI API workflow");
  return parsed as ComfyWorkflow;
}

export function findNodes(workflow: ComfyWorkflow): WorkflowNodes {
  const samplers = Object.keys(workflow).filter((id) => workflow[id].class_type === 'KSampler');
  if (samplers.length !== 1) throw new ComfyError(`The workflow needs exactly one KSampler node, it has ${samplers.length}`);
  const [sampler] = samplers;

  const textNode = (input: 'positive' | 'negative') => {
    const id = linkedNode(workflow, sampler, input);
    if (typeof workflow[id].inputs.text !== 'string') {
      throw new ComfyError(`The KSampler ${input} input needs to come straight from a CLIP Text Encode node`);
    }
    return id;
  };

  const latent = linkedNode(workflow, sampler, 'latent_image');
  if (!['width', 'height', 'batch_size'].every((input) => typeof workflow[latent].inputs[input] === 'number')) {
    throw new ComfyError('The KSampler latent_image input needs to come from an Empty Latent Image node');
  }

  const visited = new Set<string>();
  let loader = linkedNode(workflow, sampler, 'model');
  let modelInput = MODEL_INPUTS.find((input) => typeof workflow[loader].inputs[input] === 'string');
  while (!modelInput) {
    if (visited.has(loader)) throw new ComfyError("Couldn't find the node that loads the model");
    visited.add(loader);
    loader = linkedNode(workflow, loader, 'model');
    modelInput = MODEL_INPUTS.find((input) => typeof workflow[loader].inputs[input] === 'string');
  }

  return { sampler, positive: textNode('positive'), negative: textNode('negative'), latent, loader, modelInput };
}

export function workflowSettings(workflow: ComfyWorkflow, nodes: WorkflowNodes): Omit<ComfySettings, 'seedControl'> {
  const sampler = workflow[nodes.sampler];
  const latent = workflow[nodes.latent];
  return {
    model: stringInput(workflow[nodes.loader], nodes.modelInput),
    seed: numberInput(sampler, 'seed'),
    steps: numberInput(sampler, 'steps'),
    cfg: numberInput(sampler, 'cfg'),
    sampler: stringInput(sampler, 'sampler_name'),
    scheduler: stringInput(sampler, 'scheduler'),
    denoise: numberInput(sampler, 'denoise'),
    size: { width: numberInput(latent, 'width'), height: numberInput(latent, 'height') },
    batchSize: numberInput(latent, 'batch_size'),
  };
}

export function workflowText(workflow: ComfyWorkflow, nodes: WorkflowNodes) {
  return {
    positive: stringInput(workflow[nodes.positive], 'text'),
    negative: stringInput(workflow[nodes.negative], 'text'),
  };
}

export function applySettings(
  workflow: ComfyWorkflow,
  nodes: WorkflowNodes,
  settings: ComfySettings,
  text: { positive: string; negative: string },
): ComfyWorkflow {
  const applied = structuredClone(workflow);
  Object.assign(applied[nodes.loader].inputs, { [nodes.modelInput]: settings.model });
  Object.assign(applied[nodes.sampler].inputs, {
    seed: settings.seed,
    steps: settings.steps,
    cfg: settings.cfg,
    sampler_name: settings.sampler,
    scheduler: settings.scheduler,
    denoise: settings.denoise,
  });
  Object.assign(applied[nodes.latent].inputs, {
    width: settings.size.width,
    height: settings.size.height,
    batch_size: settings.batchSize,
  });
  applied[nodes.positive].inputs.text = text.positive;
  applied[nodes.negative].inputs.text = text.negative;
  return applied;
}

function comfyBase(address: string) {
  let base: URL;
  try {
    base = new URL(address.trim());
  } catch {
    throw new ComfyError(`"${address}" isn't a valid ComfyUI address`);
  }
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  return base;
}

async function comfyFetch(address: string, path: string, init: RequestInit = {}) {
  const base = comfyBase(address);
  try {
    return await fetch(new URL(path, base), { ...init, headers: { ...init.headers, Origin: base.origin } });
  } catch (e) {
    throw new ComfyError(`Couldn't reach ComfyUI at ${base.origin}`, { cause: e });
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new ComfyError(`ComfyUI sent an unexpected response (${response.status})`);
  }
}

type QueueError = {
  error?: { message: string };
  node_errors?: Record<string, { errors: { message: string; details: string }[] }>;
};

type HistoryImage = { filename: string; subfolder: string; type: string };

type Queue = { queue_running: [number, string][]; queue_pending: [number, string][] };

type HistoryEntry = {
  status: { status_str: string; completed: boolean; messages: [string, Record<string, unknown>][] };
  outputs: Record<string, { images?: HistoryImage[] }>;
};

function executionError(entry: HistoryEntry) {
  for (const [type, data] of entry.status.messages) {
    if (type === 'execution_error') return `${data.node_type}: ${data.exception_message}`;
    if (type === 'execution_interrupted') return 'The generation was interrupted in ComfyUI';
  }
  return 'ComfyUI failed to run the workflow';
}

async function getJson<T>(address: string, path: string) {
  const response = await comfyFetch(address, path);
  if (!response.ok) throw new ComfyError(`ComfyUI error ${response.status}`);
  return readJson<T>(response);
}

async function waitForResult(address: string, promptId: string) {
  for (;;) {
    const queue = await getJson<Queue>(address, 'queue');
    const entry = (await getJson<Record<string, HistoryEntry>>(address, `history/${promptId}`))[promptId];
    if (entry?.status.status_str === 'error') throw new ComfyError(executionError(entry));
    if (entry?.status.completed) return entry;
    const queued = [...queue.queue_running, ...queue.queue_pending].some(([, id]) => id === promptId);
    if (!entry && !queued) throw new ComfyError('ComfyUI dropped the generation, it may have restarted');
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

function toBase64(bytes: Uint8Array) {
  let binary = '';
  // in slices, spreading a whole image into fromCharCode overflows the call stack
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

// ComfyUI's binary frames start with a 4 byte event type. A plain preview (1) then has a 4 byte image type,
// a preview with metadata (4) has a 4 byte JSON length and the JSON, and the image comes last in both
function previewFromFrame(frame: number[], promptId: string | null) {
  const bytes = Uint8Array.from(frame);
  const view = new DataView(bytes.buffer);
  const event = view.getUint32(0);
  if (event === 1) return toBase64(bytes.subarray(8));
  if (event !== 4) return null;
  const metadataLength = view.getUint32(4);
  const metadata: { prompt_id?: string } = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + metadataLength)));
  if (metadata.prompt_id && metadata.prompt_id !== promptId) return null;
  return toBase64(bytes.subarray(8 + metadataLength));
}

export type ComfyListeners = {
  readonly onprogress?: (step: number, steps: number) => void;
  // base64 previews of the image while it samples
  readonly onpreview?: (image: string, index: number) => void;
  // what the server is doing, like "Loading model" or "Sampling", NovelAI never reports one
  readonly onstage?: (stage: string) => void;
};

const STAGES: Record<string, string> = {
  UNETLoader: 'Loading model',
  CheckpointLoaderSimple: 'Loading model',
  CLIPLoader: 'Loading text encoder',
  VAELoader: 'Loading VAE',
  CLIPTextEncode: 'Encoding prompt',
  EmptyLatentImage: 'Preparing',
  LoraLoaderModelOnly: 'Loading LoRA',
  KSampler: 'Sampling',
  VAEDecode: 'Decoding',
  PreviewImage: 'Saving',
  SaveImage: 'Saving',
};

// the websocket only carries progress and previews, so if it can't connect the generation still runs without them
async function watchProgress(
  address: string,
  workflow: ComfyWorkflow,
  clientId: string,
  listeners: ComfyListeners,
  promptId: () => string | null,
) {
  const url = comfyBase(address);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname += 'ws';
  url.searchParams.set('clientId', clientId);
  try {
    const socket = await WebSocket.connect(url.toString());
    socket.addListener((message) => {
      if (message.type === 'Text') {
        const event: { type: string; data: { prompt_id?: string; value?: number; max?: number; node?: string | null } } =
          JSON.parse(message.data);
        if (event.data?.prompt_id !== promptId()) return;
        if (event.type === 'progress') listeners.onprogress?.(event.data.value!, event.data.max!);
        // a null node means the whole job is done
        if (event.type === 'executing' && event.data.node) {
          const nodeClass = workflow[event.data.node]?.class_type ?? event.data.node;
          listeners.onstage?.(STAGES[nodeClass] ?? nodeClass);
        }
      } else if (message.type === 'Binary' && listeners.onpreview) {
        const image = previewFromFrame(message.data, promptId());
        if (image) listeners.onpreview(image, 0);
      }
    });
    return socket;
  } catch (error) {
    console.warn('[comfy] no progress, the websocket did not connect', error);
    return null;
  }
}

export async function generateComfyImages(address: string, workflow: ComfyWorkflow, listeners: ComfyListeners = {}): Promise<ComfyImage[]> {
  const clientId = crypto.randomUUID();
  let promptId: string | null = null;
  const socket = await watchProgress(address, workflow, clientId, listeners, () => promptId);
  listeners.onstage?.('Waiting in queue');
  try {
    const queued = await comfyFetch(address, 'prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // previews are off unless ComfyUI was started with --preview-method, but a single job can ask for them
      body: JSON.stringify({ prompt: workflow, client_id: clientId, extra_data: listeners.onpreview ? { preview_method: 'auto' } : {} }),
    });
    if (!queued.ok) {
      const body = await readJson<QueueError>(queued);
      const nodeErrors = Object.entries(body.node_errors ?? {}).flatMap(([id, node]) =>
        node.errors.map((error) => `${workflow[id]?.class_type ?? id}: ${error.message}${error.details ? ` (${error.details})` : ''}`),
      );
      throw new ComfyError([body.error?.message ?? `ComfyUI error ${queued.status}`, ...nodeErrors].join('\n'));
    }

    promptId = (await readJson<{ prompt_id: string }>(queued)).prompt_id;
    return await downloadResult(address, await waitForResult(address, promptId));
  } finally {
    socket?.disconnect().catch(() => {});
  }
}

async function downloadResult(address: string, entry: HistoryEntry): Promise<ComfyImage[]> {
  const images = Object.values(entry.outputs).flatMap((output) => output.images ?? []);
  const saved = images.some((image) => image.type === 'output') ? images.filter((image) => image.type === 'output') : images;
  if (!saved.length) throw new ComfyError('The workflow finished without making any images');

  return Promise.all(
    saved.map(async (image) => {
      const query = new URLSearchParams({ filename: image.filename, subfolder: image.subfolder, type: image.type });
      const response = await comfyFetch(address, `view?${query}`);
      if (!response.ok) throw new ComfyError(`Couldn't download ${image.filename} from ComfyUI (${response.status})`);
      return {
        bytes: new Uint8Array(await response.arrayBuffer()),
        extension: image.filename.slice(image.filename.lastIndexOf('.') + 1),
      };
    }),
  );
}

type ObjectInfo = Record<string, { input: { required: Record<string, unknown[]> } }>;

function comboOptions(info: ObjectInfo, nodeClass: string, input: string): string[] {
  const spec = info[nodeClass]?.input.required[input];
  if (Array.isArray(spec?.[0])) return spec[0];
  const config = spec?.[1];
  if (spec?.[0] === 'COMBO' && typeof config === 'object' && config !== null && 'options' in config && Array.isArray(config.options)) {
    return config.options;
  }
  throw new ComfyError(`ComfyUI didn't list the options for ${nodeClass} ${input}`);
}


export async function getComfyOptions(address: string, workflow: ComfyWorkflow, nodes: WorkflowNodes): Promise<ComfyOptions> {
  const loaderClass = workflow[nodes.loader].class_type;
  const [samplerInfo, loaderInfo, loraInfo] = await Promise.all([
    getJson<ObjectInfo>(address, 'object_info/KSampler'),
    getJson<ObjectInfo>(address, `object_info/${encodeURIComponent(loaderClass)}`),
    getJson<ObjectInfo>(address, 'object_info/LoraLoaderModelOnly'),
  ]);
  return {
    models: comboOptions(loaderInfo, loaderClass, nodes.modelInput),
    samplers: comboOptions(samplerInfo, 'KSampler', 'sampler_name'),
    schedulers: comboOptions(samplerInfo, 'KSampler', 'scheduler'),
    loras: comboOptions(loraInfo, 'LoraLoaderModelOnly', 'lora_name'),
  };
}

// prompts name LoRAs without the extension, like A1111
export const loraName = (file: string) => file.replace(/\.(safetensors|ckpt|pt|bin)$/i, '');

// each LoRA goes between the model loader and the sampler, chained in prompt order
export function addLoras(workflow: ComfyWorkflow, nodes: WorkflowNodes, loras: readonly { file: string; strength: number }[]): ComfyWorkflow {
  const withLoras = structuredClone(workflow);
  let model = withLoras[nodes.sampler].inputs.model;
  loras.forEach((lora, index) => {
    const id = `lora${index}`;
    withLoras[id] = { class_type: 'LoraLoaderModelOnly', inputs: { lora_name: lora.file, strength_model: lora.strength, model } };
    model = [id, 0];
  });
  withLoras[nodes.sampler].inputs.model = model;
  return withLoras;
}
