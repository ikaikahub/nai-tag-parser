import { Channel, invoke } from '@tauri-apps/api/core';
import { fetch } from '@tauri-apps/plugin-http';
import type { Resolution } from '$lib/presets';

export class ComfyError extends Error {}
// the server didn't answer at all, shown as a popup rather than an error message
export class ComfyUnreachableError extends ComfyError {}

type ComfyNode = { class_type: string; inputs: Record<string, unknown> };
export type ComfyWorkflow = Record<string, ComfyNode>;

const MODEL_INPUTS = ['unet_name', 'ckpt_name'] as const;

export type WorkflowNodes = {
  sampler: string;
  positive: string;
  positiveInput: string;
  negative: string;
  negativeInput: string;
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

// ipAdapters are the Anima IP-Adapter weights, empty when the server doesn't have its custom nodes
export type ComfyOptions = {
  models: string[];
  samplers: string[];
  schedulers: string[];
  loras: string[];
  ipAdapters: string[];
  textEncoders: string[];
  vaes: string[];
};

export type ComfyImage =
  | { path: string; extension: string; bytes?: undefined }
  | { bytes: Uint8Array; extension: string; path?: undefined };

const SOCKET_FALLBACK_POLL_MS = 2500;
const FINISH_POLL_MS = 150;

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

// the workflow from ChatR Labs' Qwen-Image-2.1 Uncensored Omni v0.2 examples.
// ComfyUI needs the model in models/diffusion_models, a Qwen3-VL 8B text encoder in text_encoders,
// and qwen_image_2.1_vae_bf16.safetensors in vae
export const QWEN_IMAGE_21_WORKFLOW: ComfyWorkflow = {
  '1': { class_type: 'PreviewImage', inputs: { images: ['8', 0] } },
  '3': { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen3vl_8b_w4a8.safetensors', type: 'qwen_image', device: 'default' } },
  '4': { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_2.1_vae_bf16.safetensors' } },
  '5': {
    class_type: 'TextEncodeQwenImage21',
    inputs: { clip: ['3', 0], prompt: '', negative_prompt: '', resolution: 1024 },
  },
  '8': { class_type: 'VAEDecode', inputs: { samples: ['14', 0], vae: ['4', 0] } },
  '9': { class_type: 'EmptyLatentImage', inputs: { width: 1024, height: 1024, batch_size: 1 } },
  '10': { class_type: 'UNETLoader', inputs: { unet_name: '', weight_dtype: 'default' } },
  '12': { class_type: 'QwenImage21Cache', inputs: { model: ['10', 0], device: 'auto', dtype: 'default' } },
  '13': {
    class_type: 'ModelSamplingFlux',
    inputs: { model: ['12', 0], max_shift: 0.6935483870967742, base_shift: 0.5, width: 1024, height: 1024 },
  },
  '14': {
    class_type: 'KSampler',
    inputs: {
      seed: 0,
      steps: 35,
      cfg: 5,
      sampler_name: 'er_sde',
      scheduler: 'simple',
      denoise: 1,
      model: ['13', 0],
      positive: ['5', 0],
      negative: ['5', 1],
      latent_image: ['9', 0],
    },
  },
};

// the model card recommends score tags, except for Aesthetic which was tuned without them
const SCORED_QUALITY = 'masterpiece, best quality, score_7';
const SCORED_NEGATIVE = 'worst quality, low quality, score_1, score_2, score_3, artist name, blurry, jpeg artifacts, chromatic aberration';

// defaults from the model card: Turbo is distilled for CFG 1 and 8-12 steps, the others want 30-50 steps at CFG 4-5.
// each family's id also stands for the newest official file of it that ComfyUI has, so updating keeps its settings
export const ANIMA_FAMILIES = [
  { id: 'anima-turbo', label: 'Anima Turbo', steps: 8, cfg: 1, quality: SCORED_QUALITY, negative: SCORED_NEGATIVE },
  {
    id: 'anima-aesthetic',
    label: 'Anima Aesthetic',
    steps: 30,
    cfg: 4,
    quality: 'masterpiece, best quality',
    negative: 'worst quality, low quality, artist name, blurry, jpeg artifacts, chromatic aberration',
  },
  { id: 'anima-base', label: 'Anima Base', steps: 30, cfg: 4, quality: SCORED_QUALITY, negative: SCORED_NEGATIVE },
] as const;

type AnimaFamily = (typeof ANIMA_FAMILIES)[number]['id'];

// what a model's ⓘ in the model picker shows, for remembering how to prompt it
export type ModelGuide = { readonly tips: readonly string[]; readonly settings: readonly string[]; readonly link: string };

export type AnimaModel = {
  id: string;
  architecture: 'anima';
  family: AnimaFamily;
  label: string;
  steps: number;
  cfg: number;
  sampler: string;
  scheduler: string;
  quality: string;
  negative: string;
  // the prompt is sent as written, for a model trained on sentences rather than Anima's tag order
  asTyped: boolean;
  // tags the model was trained with that Danbooru doesn't have, offered as completions while it's picked
  promptTags: readonly string[];
  guide?: ModelGuide;
};

// finetunes of Anima Base, picked out by their file name, with their card's defaults and notes
const ANIMA_FINETUNES: readonly (Partial<Omit<AnimaModel, 'id' | 'architecture' | 'family' | 'label'>> & { name: RegExp })[] = [
  {
    name: /ultrareal/i,
    // the card has no negative, only that scores can go in it
    quality: '',
    negative: 'score_1, score_2, score_3, score_4',
    asTyped: true,
    promptTags: [
      ...['@smartphone_photo', '@compact_digital_photo', '@film_photo', '@vhs_screencap', '@dslr_photo'],
      ...['@available_light', '@direct_flash', '@candid_photo', '@posed_photo', '@mirror_reflection', '@underexposed', '@overexposed'],
      ...['@sfw', '@nsfw'],
      ...['@1995', '@2000', '@2005', '@2010', '@2020', '@2025'],
      ...['score_6', 'score_7', 'score_8', 'score_9'],
    ],
    guide: {
      tips: [
        'Write camera and look tags, then a plain English description, then an era tag and a score. Avoid tag soup',
        'Camera: @smartphone_photo, @compact_digital_photo, @film_photo, @vhs_screencap, @dslr_photo',
        'Look: @available_light, @direct_flash, @candid_photo, @posed_photo, @mirror_reflection, @underexposed, @overexposed',
        'Always add @sfw or @nsfw',
        'Era: @1995, @2000, @2005, @2010, @2020, @2025',
        'score_8 or score_9 for clean detail. score_6 or score_7 with a phone or compact camera for a lo-fi look',
        "Pouting doesn't work well yet",
        'The prompt is sent as typed, nothing is reordered',
      ],
      settings: [
        "The card gives no sampling settings, these are Anima Base's: 30 steps, CFG 4, er_sde with simple",
        'Negative: score_1 to score_4',
      ],
      link: 'https://huggingface.co/Danrisi/UltraReal_FineTune_Anima_base1_v3',
    },
  },
  {
    name: /realcosplay/i,
    cfg: 4.5,
    quality: 'masterpiece, best quality, newest, high resolution',
    negative: 'worst quality, low quality, lowres, signature, text, logo',
    guide: {
      tips: [
        'Danbooru tags and artists like Anima',
        'For more realism add photo (medium), weighted 0.5 to 3, like 1.5::photo (medium)::',
        'Use solo focus instead of solo, which pushes it toward 2D',
        "Don't repeat tags like shirt, red shirt",
      ],
      settings: [
        'CFG 3 to 5, 4.5 for realistic',
        'Sampler: er_sde, euler SDE, heun or dpmpp_2m_sde',
        'Scheduler: beta or simple',
        'Quality: masterpiece, best quality, newest, high resolution',
        'Negative: worst quality, low quality, lowres, signature, text, logo',
      ],
      link: 'https://huggingface.co/Sennke/RealCosplayAnima_All-IN-ONE_FullFinetuned',
    },
  },
];

export type QwenImage21Model = {
  id: string;
  architecture: 'qwen-image-2.1';
  family: 'qwen-image-2.1' | 'qwen-image-2.1-turbo';
  label: string;
  steps: number;
  cfg: number;
  sampler: string;
  scheduler: string;
  quality: string;
  negative: string;
  asTyped: boolean;
  promptTags: readonly string[];
  guide?: ModelGuide;
};

const QWEN_OMNI_GUIDE: ModelGuide = {
  tips: [
    'Write natural English or Chinese descriptions rather than Danbooru tag lists',
    'The prompt is sent as typed, nothing is reordered',
    'Add a Reference / Edit image in the sidebar for native image editing and keeping identity across scenes',
    'Each Omni v0.2 build already has the main Omni LoRA merged at 1.0 — only add a Turbo LoRA for 4 or 8 steps',
  ],
  settings: [
    'Standard: 35 steps, CFG 5.0, er_sde with simple scheduler',
    '8-step Turbo LoRA (chatrlabs-omni-turbo-v0.2-8step-fp32): 8 steps, CFG 1.0, er_sde with simple',
    '4-step Turbo LoRA (chatrlabs-omni-turbo-v0.2-4step-fp32): 4 steps, CFG 1.0, er_sde with simple',
    'Recommended starting resolutions: 768×1152 or 1024×1024',
  ],
  link: 'https://huggingface.co/chatrlabs/Qwen-Image-2.1-Uncensored-Omni-Quantized',
};

// every kind of model that runs on ComfyUI, each telling itself apart by its architecture
export type ComfyModel = AnimaModel | QwenImage21Model;

// any model that runs on ComfyUI rather than NovelAI
export const comfyModel = (id: string): ComfyModel | undefined => qwenImage21Model(id) ?? animaModel(id);

const MODEL_FILE = /\.(safetensors|ckpt|pt|bin|gguf)$/i;
const OFFICIAL_FILE = /^(anima-(?:turbo|aesthetic|base))-v([\d.]+)\.safetensors$/;
const QWEN_IMAGE_21_FILE = /qwen[-_ ]?image[-_ ]?2\.?1/i;

function qwenImage21Label(file: string) {
  const base = loraName(fileBaseName(file));
  const omni = base.match(/omni[-_ ]?v([\d.]+)(?:[-_ ](.+))?$/i);
  if (omni) {
    const variant = omni[2]?.replace(/[-_ ]?comfy$/i, '').trim();
    return variant ? `Qwen-Image 2.1 Omni v${omni[1]} (${variant})` : `Qwen-Image 2.1 Omni v${omni[1]}`;
  }
  const step = base.match(/step(\d+)(?:[-_ ](.+))?$/i);
  if (step) {
    const variant = step[2]?.replace(/[-_ ]?comfy$/i, '').trim();
    return variant ? `Qwen-Image 2.1 Omni (${variant})` : 'Qwen-Image 2.1 Omni';
  }
  return base;
}

export function qwenImage21Model(id: string): QwenImage21Model | undefined {
  if (!MODEL_FILE.test(id) || !QWEN_IMAGE_21_FILE.test(fileBaseName(id))) return undefined;
  const base = fileBaseName(id);
  const turbo = /turbo/i.test(base);
  const omni = /omni|step\d+|chatrlabs/i.test(base);
  return {
    id,
    architecture: 'qwen-image-2.1',
    family: turbo ? 'qwen-image-2.1-turbo' : 'qwen-image-2.1',
    label: qwenImage21Label(id),
    steps: turbo ? 8 : 35,
    cfg: turbo ? 1 : 5,
    sampler: 'er_sde',
    scheduler: 'simple',
    quality: '',
    negative: '',
    asTyped: true,
    promptTags: [],
    guide: omni ? QWEN_OMNI_GUIDE : undefined,
  };
}

export const fileBaseName = (file: string) => file.split(/[\\/]/).at(-1)!;
const normalizePath = (file: string) => file.replace(/\\/g, '/').toLowerCase();
const officialMatch = (file: string) => fileBaseName(file).match(OFFICIAL_FILE);

export function serverLabel(address: string) {
  try {
    return new URL(address.trim()).host;
  } catch {
    return address.trim();
  }
}

export function normalizeServerAddress(raw: string) {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
}

const FAMILY_DEFAULTS = { sampler: 'er_sde', scheduler: 'simple', asTyped: false, promptTags: [] } as const;

// any other Anima model's id is its file, with the defaults of the family its name mentions, Base otherwise. a known
// finetune's own defaults go over Base's
export function animaModel(id: string): AnimaModel | undefined {
  const named = ANIMA_FAMILIES.find((family) => family.id === id);
  if (named) return { ...named, ...FAMILY_DEFAULTS, architecture: 'anima', family: named.id };
  if (!MODEL_FILE.test(id)) return undefined;
  const [turbo, aesthetic, base] = ANIMA_FAMILIES;
  const family = /turbo/i.test(id) ? turbo : /aesthetic/i.test(id) ? aesthetic : base;
  const { name: _, ...finetune } = ANIMA_FINETUNES.find((each) => each.name.test(fileBaseName(id))) ?? { name: null };
  return { ...family, ...FAMILY_DEFAULTS, ...finetune, id, architecture: 'anima', family: family.id, label: loraName(id) };
}

const newestOfficial = (family: string, installed: readonly string[]) =>
  installed
    .filter((file) => officialMatch(file)?.[1] === family)
    .toSorted((first, second) => officialMatch(first)![2].localeCompare(officialMatch(second)![2], undefined, { numeric: true }))
    .at(-1);

const samePath = (file: string, installed: readonly string[]) =>
  installed.includes(file) ? file : installed.find((each) => normalizePath(each) === normalizePath(file));
const sameName = (file: string, installed: readonly string[]) =>
  installed.find((each) => fileBaseName(each).toLowerCase() === fileBaseName(file).toLowerCase());

// the file ComfyUI loads for a model, undefined when it doesn't have it. a file in another subfolder still counts
export function modelFile(id: string, options: Pick<ComfyOptions, 'models'>) {
  const installed = options.models;
  if (ANIMA_FAMILIES.some((family) => family.id === id)) return newestOfficial(id, installed);
  const pathMatch = samePath(id, installed);
  if (pathMatch) return pathMatch;
  const family = officialMatch(id)?.[1];
  if (family) return newestOfficial(family, installed);
  return sameName(id, installed);
}

// resolves a saved LoRA name across path separator or subfolder differences, undefined when missing
export function matchLora(lora: string, installed: readonly string[]): string | undefined {
  if (!lora) return '';
  const fileMatch = samePath(lora, installed) ?? sameName(lora, installed);
  if (fileMatch) return fileMatch;
  const stem = loraName(fileBaseName(lora)).toLowerCase();
  return installed.find((file) => loraName(fileBaseName(file)).toLowerCase() === stem);
}

// the model a saved workflow's file stands for. an official version that was since replaced means its family
export function modelIdOfFile(file: string, installed: readonly string[]) {
  const family = officialMatch(file)?.[1];
  return family && (!installed.includes(file) || newestOfficial(family, installed) === file) ? family : file;
}

// the Anima models to pick from, ComfyUI's other diffusion models are left out by name. before it has answered
// the three families stand in
export function animaChoices(installed: readonly string[]) {
  const files = installed.filter((file) => /anima/i.test(file));
  if (!files.length) return ANIMA_FAMILIES.map(({ id, label }) => ({ value: id as string, label }));
  return files.map((file) => {
    const id = modelIdOfFile(file, installed);
    const family = ANIMA_FAMILIES.find((each) => each.id === id);
    return { value: id, label: family ? `${family.label} v${officialMatch(file)![2]}` : loraName(file) };
  });
}

// all ComfyUI models this app supports (Anima + Qwen-Image 2.1)
export function comfyModelChoices(installed: readonly string[]) {
  const qwen = installed
    .filter((file) => !!qwenImage21Model(file))
    .map((file) => ({ value: file, label: qwenImage21Model(file)!.label }));
  return [...animaChoices(installed), ...qwen];
}

const QWEN_21_CLIPS = ['qwen3vl_8b_w4a8.safetensors', 'qwen3vl_8b_int8_convrot.safetensors', 'qwen3vl_8b_bf16.safetensors'];

// picks whichever Qwen3-VL 8B text encoder and Qwen-Image 2.1 VAE the active ComfyUI server has installed
export function resolveQwen21Components(
  workflow: ComfyWorkflow,
  options: Pick<ComfyOptions, 'textEncoders' | 'vaes'>,
): ComfyWorkflow {
  const resolved = structuredClone(workflow);
  for (const node of Object.values(resolved)) {
    if (node.class_type === 'CLIPLoader' && options.textEncoders.length) {
      const preferred =
        QWEN_21_CLIPS.map((name) => sameName(name, options.textEncoders)).find(Boolean) ??
        options.textEncoders.find((file) => /qwen3vl[-_]?8b/i.test(fileBaseName(file)));
      if (preferred) node.inputs.clip_name = preferred;
    }
    if (node.class_type === 'VAELoader' && options.vaes.length) {
      const preferred =
        sameName('qwen_image_2.1_vae_bf16.safetensors', options.vaes) ??
        options.vaes.find((file) => /qwen[-_]?image[-_]?2\.?1.*vae/i.test(fileBaseName(file)));
      if (preferred) node.inputs.vae_name = preferred;
    }
  }
  return resolved;
}

// the model a saved workflow ran on, null when it has no loader this app knows
export function workflowModel(workflow: ComfyWorkflow, installed: readonly string[]) {
  const nodes = findNodes(workflow);
  const file = workflow[nodes.loader].inputs[nodes.modelInput];
  if (typeof file !== 'string') return null;
  return modelIdOfFile(file, installed);
}

// how a ComfyUI dropdown lists its choices: the ones that add noise, then the deterministic ones, each fastest
// first, with the ones labelled ai after the rest of their speed and bad after those
export type ChoiceGuide = {
  // what each looked like in a sweep of Turbo at 10 steps, CFG 1, against euler + simple
  readonly labels: Readonly<Record<string, string>>;
  // fresh seeded noise every step, so the image changes with the step count instead of settling
  readonly addsNoise?: ReadonlySet<string>;
  // generation time against euler, only the ones from 1.1× up
  readonly time?: Readonly<Record<string, number>>;
  readonly hidden?: ReadonlySet<string>;
};

export const ANIMA_SAMPLERS: ChoiceGuide = {
  labels: {
    euler: 'default',
    ddim: '',
    ipndm: '',
    deis: '',
    cfgpp_ud10_ab: '',
    uni_pc: 'shadows+',
    uni_pc_bh2: 'shadows+',
    res_multistep: 'shadows+',
    dpm_2: 'shadows+',
    gradient_estimation: 'ai+',
    euler_cfg_pp: 'ai+',
    heun: 'ai+',
    heunpp2: 'ai+',
    exp_heun_2_x0: 'ai+',
    dpmpp_2m: 'ai+',
    lms: 'bad at 10 steps',
    ipndm_v: 'bad at 10 steps',
    euler_ancestral: 'varied',
    er_sde: 'varied',
    euler_ancestral_cfg_pp: 'varied',
    exp_heun_2_x0_sde: 'varied+',
    seeds_2: 'varied+',
    seeds_3: 'varied+ ai+',
    sa_solver: 'colors+',
    sa_solver_pece: 'colors+',
    dpmpp_2m_sde: 'varied++',
    dpmpp_2m_sde_gpu: 'varied++',
    dpmpp_2m_sde_heun: 'varied++',
    dpmpp_2m_sde_heun_gpu: 'varied++',
    dpmpp_3m_sde: 'varied++',
    dpmpp_3m_sde_gpu: 'varied++ ai+',
    dpmpp_sde: 'ai++',
    dpmpp_sde_gpu: 'varied+',
    dpm_2_ancestral: 'ai++',
    dpmpp_2s_ancestral: 'ai++',
    lcm: 'looks the best on turbo lora',
  },
  addsNoise: new Set([
    'euler_ancestral',
    'euler_ancestral_cfg_pp',
    'er_sde',
    'exp_heun_2_x0_sde',
    'seeds_2',
    'seeds_3',
    'sa_solver',
    'sa_solver_pece',
    'dpmpp_sde',
    'dpmpp_sde_gpu',
    'dpmpp_2m_sde',
    'dpmpp_2m_sde_gpu',
    'dpmpp_2m_sde_heun',
    'dpmpp_2m_sde_heun_gpu',
    'dpmpp_3m_sde',
    'dpmpp_3m_sde_gpu',
    'dpm_2_ancestral',
    'dpmpp_2s_ancestral',
    'lcm',
  ]),
  // from a sweep with Aesthetic + the Turbo LoRA at 8 steps
  time: {
    sa_solver: 1.1,
    dpmpp_2m_sde: 1.2,
    dpmpp_2m_sde_heun: 1.2,
    dpmpp_3m_sde: 1.3,
    heun: 1.8,
    exp_heun_2_x0: 1.8,
    exp_heun_2_x0_sde: 1.8,
    dpm_2: 1.8,
    dpm_2_ancestral: 1.8,
    dpmpp_2s_ancestral: 1.8,
    dpmpp_sde_gpu: 1.8,
    seeds_2: 1.8,
    sa_solver_pece: 1.8,
    euler_cfg_pp: 1.9,
    euler_ancestral_cfg_pp: 1.9,
    dpmpp_sde: 2.2,
    heunpp2: 2.4,
    seeds_3: 2.5,
  },
  // purple, black or posterized at any step count. ddpm and res_multistep_ancestral only know the maths of
  // older noise prediction models, Anima is a flow model
  hidden: new Set([
    'ddpm',
    'res_multistep_ancestral',
    'dpmpp_2m_cfg_pp',
    'res_multistep_cfg_pp',
    'res_multistep_ancestral_cfg_pp',
    'gradient_estimation_cfg_pp',
    'dpmpp_2s_ancestral_cfg_pp',
    'dpm_fast',
    'dpm_adaptive',
  ]),
};

// every scheduler runs at the same speed and none add noise, they only change where the steps are spent
export const ANIMA_SCHEDULERS: ChoiceGuide = {
  labels: {
    simple: 'default',
    sgm_uniform: 'looks identical',
    beta: 'looks identical',
    normal: 'looks identical',
    linear_quadratic: 'slight variation',
    kl_optimal: 'slight variation',
    ddim_uniform: 'very different',
    karras: 'blurry at 10 steps',
    exponential: 'blurry at 10 steps',
  },
};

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
    const inputs = workflow[id].inputs;
    if (typeof inputs.text === 'string') return { id, input: 'text' };
    const qwenInput = input === 'positive' ? 'prompt' : 'negative_prompt';
    if (typeof inputs[qwenInput] === 'string') return { id, input: qwenInput };
    throw new ComfyError(`The KSampler ${input} input needs to come straight from a CLIP Text Encode node`);
  };

  const hasSize = (id: string) => ['width', 'height', 'batch_size'].every((input) => typeof workflow[id].inputs[input] === 'number');
  // a sampler starting from an image still has the size and batch on the empty latent it would otherwise start from
  const linkedLatent = linkedNode(workflow, sampler, 'latent_image');
  const latent = hasSize(linkedLatent)
    ? linkedLatent
    : Object.keys(workflow).find((id) => workflow[id].class_type === 'EmptyLatentImage' && hasSize(id));
  if (!latent) {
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

  const positive = textNode('positive');
  const negative = textNode('negative');
  return {
    sampler,
    positive: positive.id,
    positiveInput: positive.input,
    negative: negative.id,
    negativeInput: negative.input,
    latent,
    loader,
    modelInput,
  };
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
    positive: stringInput(workflow[nodes.positive], nodes.positiveInput),
    negative: stringInput(workflow[nodes.negative], nodes.negativeInput),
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
  for (const node of Object.values(applied)) {
    if (node.class_type === 'ModelSamplingFlux') {
      Object.assign(node.inputs, { width: settings.size.width, height: settings.size.height });
    }
  }
  applied[nodes.positive].inputs[nodes.positiveInput] = text.positive;
  applied[nodes.negative].inputs[nodes.negativeInput] = text.negative;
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

// a connection that drops mid-request never errors on its own, so every request gives up after this long.
// the slowest is downloading a finished image, polling covers a long generation with many short requests
const REQUEST_TIMEOUT_MS = 30_000;

async function comfyFetch(address: string, path: string, init: RequestInit = {}) {
  const base = comfyBase(address);
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  // aborts with whichever comes first. AbortSignal.any would do this, but iPadOS 16 doesn't have it
  const either = new AbortController();
  for (const source of init.signal ? [init.signal, timeout] : [timeout]) {
    if (source.aborted) either.abort(source.reason);
    else source.addEventListener('abort', () => either.abort(source.reason), { once: true, signal: either.signal });
  }
  const { signal } = either;
  try {
    return await fetch(new URL(path, base), { ...init, signal, headers: { ...init.headers, Origin: base.origin } });
  } catch (e) {
    throw new ComfyUnreachableError(`Couldn't reach ComfyUI at ${base.origin}`, { cause: e });
  }
}

const REACH_TIMEOUT_MS = 3000;

// a quick check before sending work, an address that doesn't answer would otherwise hang until the OS gives up
export async function comfyReachable(address: string) {
  try {
    const response = await comfyFetch(address, 'system_stats', { signal: AbortSignal.timeout(REACH_TIMEOUT_MS) });
    return response.ok;
  } catch {
    return false;
  }
}

// the body arrives after the response does, so the connection can still drop or time out while reading it
async function readBody<T>(read: Promise<T>) {
  try {
    return await read;
  } catch (e) {
    throw new ComfyUnreachableError('Lost the connection to ComfyUI', { cause: e });
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await readBody(response.text());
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

async function getJson<T>(address: string, path: string, signal?: AbortSignal) {
  const response = await comfyFetch(address, path, signal ? { signal } : {});
  if (!response.ok) throw new ComfyError(`ComfyUI error ${response.status}`);
  return readJson<T>(response);
}

async function waitForResult(
  address: string,
  promptId: string,
  waitForNextPoll: () => Promise<void>,
  options: { delayFirstPoll?: boolean; signal?: AbortSignal } = {},
) {
  if (options.delayFirstPoll) await waitForNextPoll();
  for (;;) {
    if (options.signal?.aborted) throw new Error('Polling cancelled');
    const queue = await getJson<Queue>(address, 'queue', options.signal);
    const entry = (await getJson<Record<string, HistoryEntry>>(address, `history/${promptId}`, options.signal))[promptId];
    if (entry?.status.status_str === 'error') throw new ComfyError(executionError(entry));
    if (entry?.status.completed) return entry;
    const queued = [...queue.queue_running, ...queue.queue_pending].some(([, id]) => id === promptId);
    if (!entry && !queued) throw new ComfyError('ComfyUI dropped the generation, it may have restarted');
    await waitForNextPoll();
  }
}

type ComfyWsEvent =
  | { type: 'text'; data: string }
  | { type: 'savedImage'; path: string; extension: string }
  | { type: 'preview'; base64: string }
  | { type: 'error'; message: string }
  | { type: 'closed' };

// PreviewImage writes every image to ComfyUI's temp folder. this node sends it over the websocket instead and writes
// nothing, it's the example node in ComfyUI's custom_nodes/websocket_image_save.py. SaveImage is left alone since
// a workflow with it wants the file kept on the server
const WEBSOCKET_OUTPUT = 'SaveImageWebsocket';

const withWebsocketOutput = (workflow: ComfyWorkflow): ComfyWorkflow =>
  Object.fromEntries(
    Object.entries(workflow).map(([id, node]) => [
      id,
      node.class_type === 'PreviewImage' ? { class_type: WEBSOCKET_OUTPUT, inputs: { images: node.inputs.images } } : node,
    ]),
  );

export type ComfyListeners = {
  readonly onprogress?: (step: number, steps: number) => void;
  // base64 or Blob previews of the image while it samples
  readonly onpreview?: (image: string | Blob, index: number) => void;
  // what the server is doing, like "Loading model" or "Sampling", NovelAI never reports one
  readonly onstage?: (stage: string) => void;
  // aborting stops the job in ComfyUI, and the generation then throws
  readonly signal?: AbortSignal;
};

// a job still waiting is taken out of the queue, a running one is interrupted. ComfyUI only interrupts when the
// id is the one running, so another client's job is never stopped
async function cancelJob(address: string, promptId: string) {
  const post = (path: string, body: object) =>
    comfyFetch(address, path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await Promise.allSettled([post('queue', { delete: [promptId] }), post('interrupt', { prompt_id: promptId })]);
}

const STAGES: Record<string, string> = {
  UNETLoader: 'Loading model',
  CheckpointLoaderSimple: 'Loading model',
  CLIPLoader: 'Loading text encoder',
  VAELoader: 'Loading VAE',
  CLIPTextEncode: 'Encoding prompt',
  TextEncodeQwenImage21: 'Encoding prompt',
  QwenImage21Cache: 'Preparing',
  ModelSamplingFlux: 'Preparing',
  EmptyLatentImage: 'Preparing',
  LoraLoaderModelOnly: 'Loading LoRA',
  LoadImage: 'Loading image',
  JoinImageWithAlpha: 'Loading image',
  VAEEncode: 'Encoding image',
  AnimaIPAdapterLoader: 'Loading IP-Adapter',
  AnimaIPAdapterApply: 'Reading reference',
  KSampler: 'Sampling',
  VAEDecode: 'Decoding',
  SaveImageWebsocket: 'Saving',
  SaveImage: 'Saving',
};

// the websocket carries progress, previews and the finished images, so a generation can't run without it.
// ComfyUI sends a job's events only to the client that queued it, and every generation has its own client, so
// nothing needs filtering by the prompt id, which arrives after the job may have already started.
// finished SaveImageWebsocket frames are written straight to disk in Rust to avoid JSON-serializing megabytes over IPC
async function watchProgress(
  address: string,
  workflow: ComfyWorkflow,
  clientId: string,
  saveDir: string,
  listeners: ComfyListeners,
  onwake: () => void,
) {
  const url = comfyBase(address);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname += 'ws';
  url.searchParams.set('clientId', clientId);

  const images: ComfyImage[] = [];
  let closed = false;
  let wsSucceeded = false;
  let wsError: string | null = null;
  let markFinished = () => {};
  // the job's last event, the images sent before it have all arrived and been written to disk by then
  const finished = new Promise<void>((resolve) => (markFinished = resolve));
  // ComfyUI's first preview of a job is the last preview of the job before it, the real ones follow
  let skippedStalePreview = false;

  const onEvent = new Channel<ComfyWsEvent>((message) => {
    if (message.type === 'text') {
      const event: {
        type: string;
        data: { value?: number; max?: number; node?: string | null; node_type?: string; exception_message?: string };
      } = JSON.parse(message.data);
      if (event.type === 'progress') listeners.onprogress?.(event.data.value!, event.data.max!);
      // a null node means the whole job is done
      if (event.type === 'executing' && event.data.node) {
        const nodeClass = workflow[event.data.node]?.class_type ?? event.data.node;
        listeners.onstage?.(STAGES[nodeClass] ?? nodeClass);
      }
      if (event.type === 'execution_error') {
        wsError =
          event.data.node_type && event.data.exception_message
            ? `${event.data.node_type}: ${event.data.exception_message}`
            : 'ComfyUI failed to run the workflow';
        markFinished();
        onwake();
      } else if (event.type === 'execution_interrupted') {
        wsError = 'The generation was interrupted in ComfyUI';
        markFinished();
        onwake();
      } else if (event.type === 'execution_success' || (event.type === 'executing' && !event.data.node)) {
        wsSucceeded = true;
        markFinished();
        onwake();
      }
    } else if (message.type === 'savedImage') {
      images.push({ path: message.path, extension: message.extension });
    } else if (message.type === 'preview') {
      if (listeners.onpreview) {
        if (skippedStalePreview) listeners.onpreview(message.base64, 0);
        skippedStalePreview = true;
      }
    } else if (message.type === 'error') {
      wsError = message.message;
      markFinished();
      onwake();
    } else if (message.type === 'closed') {
      closed = true;
      markFinished();
      onwake();
    }
  });

  const outputNodes = Object.entries(workflow)
    .filter(([, node]) => node.class_type === WEBSOCKET_OUTPUT)
    .map(([id]) => id);

  let socketId: number;
  try {
    socketId = await invoke<number>('comfy_ws_connect', {
      url: url.toString(),
      outputNodes,
      saveDir,
      sendPreviews: !!listeners.onpreview,
      onEvent,
    });
  } catch (error) {
    if (!(await comfyReachable(address))) throw new ComfyUnreachableError(`Couldn't reach ComfyUI at ${url.origin}`, { cause: error });
    throw new ComfyError("Couldn't connect to ComfyUI's websocket, the images are sent over it", { cause: error });
  }

  return {
    disconnect: () => invoke<void>('comfy_ws_disconnect', { id: socketId }),
    images,
    finished,
    isClosed: () => closed,
    didSucceed: () => wsSucceeded,
    getError: () => wsError,
  };
}

export async function generateComfyImages(
  address: string,
  workflow: ComfyWorkflow,
  listeners: ComfyListeners = {},
  saveDir = `images/${new Date().toISOString().slice(0, 10)}`,
): Promise<ComfyImage[]> {
  const clientId = crypto.randomUUID();
  let wake: (() => void) | null = null;
  let woken = false;
  let finishing = false;
  const triggerWake = () => {
    finishing = true;
    if (wake) {
      const resolve = wake;
      wake = null;
      resolve();
    } else {
      woken = true;
    }
  };
  const sent = withWebsocketOutput(workflow);
  const hasDiskOutput = Object.values(sent).some((node) => node.class_type === 'SaveImage');
  let watch: Awaited<ReturnType<typeof watchProgress>> | null = null;
  const waitForNextPoll = () => {
    if (woken) {
      woken = false;
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        wake = null;
        resolve();
      }, finishing ? FINISH_POLL_MS : SOCKET_FALLBACK_POLL_MS);
      wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  };
  listeners.onstage?.('Waiting in queue');
  // a cancel before ComfyUI has answered with the id waits for it
  let promptId: string | null = null;
  const cancel = () => promptId && cancelJob(address, promptId);
  listeners.signal?.addEventListener('abort', cancel);
  const pollAbort = new AbortController();
  try {
    watch = await watchProgress(address, sent, clientId, saveDir, listeners, triggerWake);
    const queued = await comfyFetch(address, 'prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // previews are off unless ComfyUI was started with --preview-method, but a single job can ask for them
      body: JSON.stringify({ prompt: sent, client_id: clientId, extra_data: listeners.onpreview ? { preview_method: 'auto' } : {} }),
    });
    if (!queued.ok) {
      const body = await readJson<QueueError>(queued);
      const nodeErrors = Object.entries(body.node_errors ?? {}).flatMap(([id, node]) =>
        node.errors.map((error) => `${sent[id]?.class_type ?? id}: ${error.message}${error.details ? ` (${error.details})` : ''}`),
      );
      throw new ComfyError([body.error?.message ?? `ComfyUI error ${queued.status}`, ...nodeErrors].join('\n'));
    }

    promptId = (await readJson<{ prompt_id: string }>(queued)).prompt_id;
    if (listeners.signal?.aborted) cancel();

    if (!hasDiskOutput) {
      // fast path: return as soon as the websocket finishes and delivers the saved image(s),
      // without waiting on extra /queue + /history HTTP round-trips. fallback polling still watches
      // in case the server restarts or silently drops the job
      const pollFallback = waitForResult(address, promptId, waitForNextPoll, {
        delayFirstPoll: true,
        signal: pollAbort.signal,
      });
      const outcome = await Promise.race([
        watch.finished.then(() => ({ kind: 'ws' as const })),
        pollFallback.then((entry) => ({ kind: 'poll' as const, entry })),
      ]);

      if (outcome.kind === 'ws') {
        pollAbort.abort();
        // prevent unhandled rejection if pollAbort aborts an in-flight fetch
        pollFallback.catch(() => {});
        const wsError = watch.getError();
        if (wsError) throw new ComfyError(wsError);
        if (watch.didSucceed() && watch.images.length > 0) return watch.images;
        // socket closed early or sent no images: fall back to history + HTTP download
        const entry = await waitForResult(address, promptId, waitForNextPoll);
        return await downloadResult(address, entry, watch.images, watch.isClosed());
      }

      // history reported completion before the websocket delivered everything
      await Promise.race([watch.finished, new Promise((resolve) => setTimeout(resolve, REQUEST_TIMEOUT_MS))]);
      return await downloadResult(address, outcome.entry, watch.images, watch.isClosed());
    }

    const entry = await waitForResult(address, promptId, waitForNextPoll, { delayFirstPoll: true });
    // history can say it's done before the websocket has delivered everything
    await Promise.race([watch.finished, new Promise((resolve) => setTimeout(resolve, REQUEST_TIMEOUT_MS))]);
    return await downloadResult(address, entry, watch.images, watch.isClosed());
  } catch (error) {
    if (error instanceof ComfyError && !(error instanceof ComfyUnreachableError)) {
      const prefix = `[${serverLabel(address)}] `;
      if (!error.message.startsWith(prefix)) throw new ComfyError(`${prefix}${error.message}`, { cause: error });
    }
    throw error;
  } finally {
    pollAbort.abort();
    listeners.signal?.removeEventListener('abort', cancel);
    watch?.disconnect().catch(() => {});
  }
}

// images kept in ComfyUI's output folder win, then the websocket's, then whatever else the workflow made
async function downloadResult(address: string, entry: HistoryEntry, socketImages: ComfyImage[], socketClosed: boolean): Promise<ComfyImage[]> {
  const images = Object.values(entry.outputs).flatMap((output) => output.images ?? []);
  const outputs = images.filter((image) => image.type === 'output');
  if (!outputs.length && socketImages.length) return socketImages;
  const saved = outputs.length ? outputs : images;
  if (!saved.length) {
    throw new ComfyError(socketClosed ? 'Lost the websocket connection to ComfyUI before the images arrived' : 'The workflow finished without making any images');
  }

  return Promise.all(
    saved.map(async (image) => {
      const query = new URLSearchParams({ filename: image.filename, subfolder: image.subfolder, type: image.type });
      const response = await comfyFetch(address, `view?${query}`);
      if (!response.ok) throw new ComfyError(`Couldn't download ${image.filename} from ComfyUI (${response.status})`);
      return {
        bytes: new Uint8Array(await readBody(response.arrayBuffer())),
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
  const [samplerInfo, loaderInfo, loraInfo, ipAdapterInfo, clipInfo, vaeInfo] = await Promise.all([
    getJson<ObjectInfo>(address, 'object_info/KSampler'),
    getJson<ObjectInfo>(address, `object_info/${encodeURIComponent(loaderClass)}`),
    getJson<ObjectInfo>(address, 'object_info/LoraLoaderModelOnly'),
    // ComfyUI answers {} for a node it doesn't have
    getJson<ObjectInfo>(address, `object_info/${IP_ADAPTER_LOADER}`),
    getJson<ObjectInfo>(address, 'object_info/CLIPLoader'),
    getJson<ObjectInfo>(address, 'object_info/VAELoader'),
  ]);
  return {
    models: comboOptions(loaderInfo, loaderClass, nodes.modelInput),
    samplers: comboOptions(samplerInfo, 'KSampler', 'sampler_name'),
    schedulers: comboOptions(samplerInfo, 'KSampler', 'scheduler'),
    loras: comboOptions(loraInfo, 'LoraLoaderModelOnly', 'lora_name'),
    ipAdapters: ipAdapterInfo[IP_ADAPTER_LOADER] ? comboOptions(ipAdapterInfo, IP_ADAPTER_LOADER, 'ip_adapter_name') : [],
    textEncoders: clipInfo.CLIPLoader ? comboOptions(clipInfo, 'CLIPLoader', 'clip_name') : [],
    vaes: vaeInfo.VAELoader ? comboOptions(vaeInfo, 'VAELoader', 'vae_name') : [],
  };
}

// puts an image in ComfyUI's input folder, replacing one of the same name, and returns the name a LoadImage node reads
export async function uploadComfyImage(address: string, name: string, bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const form = new FormData();
  form.append('image', new Blob([bytes]), name);
  form.append('overwrite', 'true');
  const response = await comfyFetch(address, 'upload/image', { method: 'POST', body: form });
  if (!response.ok) throw new ComfyError(`ComfyUI didn't take the image (error ${response.status})`);
  const uploaded = await readJson<{ name: string; subfolder?: string }>(response);
  return uploaded.subfolder ? `${uploaded.subfolder}/${uploaded.name}` : uploaded.name;
}

// image to image: the sampler starts from the image, scaled and cropped to the latent's size, instead of from noise.
// denoise is how much of it gets redrawn
export function withBaseImage(workflow: ComfyWorkflow, nodes: WorkflowNodes, image: string, denoise: number): ComfyWorkflow {
  const withImage = structuredClone(workflow);
  const latent = withImage[nodes.latent].inputs;
  const vae = Object.values(withImage).find((node) => node.class_type === 'VAEDecode')?.inputs.vae;
  if (!vae) throw new ComfyError('The workflow needs a VAE Decode node to start from an image');
  withImage.baseImage = { class_type: 'LoadImage', inputs: { image } };
  withImage.baseImageScaled = {
    class_type: 'ImageScale',
    inputs: { image: ['baseImage', 0], upscale_method: 'lanczos', width: latent.width, height: latent.height, crop: 'center' },
  };
  withImage.baseLatent = { class_type: 'VAEEncode', inputs: { pixels: ['baseImageScaled', 0], vae } };
  withImage.baseLatentBatch = { class_type: 'RepeatLatentBatch', inputs: { samples: ['baseLatent', 0], amount: latent.batch_size } };
  Object.assign(withImage[nodes.sampler].inputs, { latent_image: ['baseLatentBatch', 0], denoise });
  return withImage;
}

// the Anima IP-Adapter custom nodes (LuciferTC9527/ComfyUI-Anima_IP-Adapter), which keep a character from a reference
// image. the weights go in models/ipadapter, and the SigLIP2 image encoder it needs downloads itself the first time
const IP_ADAPTER_LOADER = 'AnimaIPAdapterLoader';

// the reference goes right before the sampler, after any LoRAs
export function withReferenceImage(
  workflow: ComfyWorkflow,
  nodes: WorkflowNodes,
  reference: { image: string; ipAdapter: string; strength: number },
): ComfyWorkflow {
  const withReference = structuredClone(workflow);
  withReference.referenceAdapter = { class_type: IP_ADAPTER_LOADER, inputs: { ip_adapter_name: reference.ipAdapter, auto_download: true } };
  withReference.referenceImage = { class_type: 'LoadImage', inputs: { image: reference.image } };
  // the rest are the node's defaults
  withReference.referenceApply = {
    class_type: 'AnimaIPAdapterApply',
    inputs: {
      model: withReference[nodes.sampler].inputs.model,
      ip_adapter: ['referenceAdapter', 0],
      ref_image: ['referenceImage', 0],
      strength: reference.strength,
      ref_image_size: 512,
      siglip_layer: -1,
      ip_cfg_scale: 4,
      ip_cfg_separate: false,
      gray_null: false,
      use_lora: true,
    },
  };
  withReference[nodes.sampler].inputs.model = ['referenceApply', 0];
  return withReference;
}

// Qwen-Image-2.1 has built-in image editing/reference conditioning in TextEncodeQwenImage21
export function withQwenReferenceImage(workflow: ComfyWorkflow, nodes: WorkflowNodes, image: string): ComfyWorkflow {
  const withRef = structuredClone(workflow);
  const vae = Object.values(withRef).find((node) => node.class_type === 'VAEDecode')?.inputs.vae;
  if (!vae) throw new ComfyError('The workflow needs a VAE Decode node to use a reference image');
  const latent = withRef[nodes.latent].inputs;
  const resolution = Math.max(256, Math.round(Math.sqrt((latent.width as number) * (latent.height as number)) / 32) * 32);
  withRef.referenceImage = { class_type: 'LoadImage', inputs: { image } };
  withRef.referenceAlpha = {
    class_type: 'JoinImageWithAlpha',
    inputs: { image: ['referenceImage', 0], alpha: ['referenceImage', 1] },
  };
  Object.assign(withRef[nodes.positive].inputs, {
    vae,
    resolution,
    'images.image_1': ['referenceAlpha', 0],
  });
  return withRef;
}

// prompts name LoRAs without the extension, like A1111
export const loraName = (file: string) => file.replace(/\.(safetensors|ckpt|pt|bin|gguf)$/i, '');

// each LoRA goes right after the model loader (before any cache, sampling patch or sampler), chained in prompt order
export function addLoras(workflow: ComfyWorkflow, nodes: WorkflowNodes, loras: readonly { file: string; strength: number }[]): ComfyWorkflow {
  if (!loras.length) return structuredClone(workflow);
  const withLoras = structuredClone(workflow);
  let model: [string, number] = [nodes.loader, 0];
  loras.forEach((lora, index) => {
    const id = `lora${index}`;
    withLoras[id] = { class_type: 'LoraLoaderModelOnly', inputs: { lora_name: lora.file, strength_model: lora.strength, model } };
    model = [id, 0];
  });
  for (const [id, node] of Object.entries(withLoras)) {
    if (id === 'lora0') continue;
    const ref = node.inputs.model;
    if (Array.isArray(ref) && ref[0] === nodes.loader) node.inputs.model = model;
  }
  return withLoras;
}

// EasyCache goes right before the sampler, after any LoRAs, so it caches the model as the sampler runs it
export function addEasyCache(
  workflow: ComfyWorkflow,
  nodes: WorkflowNodes,
  cache: { reuseThreshold: number; startPercent: number; endPercent: number },
): ComfyWorkflow {
  const withCache = structuredClone(workflow);
  withCache.easyCache = {
    class_type: 'EasyCache',
    inputs: {
      model: withCache[nodes.sampler].inputs.model,
      reuse_threshold: cache.reuseThreshold,
      start_percent: cache.startPercent,
      end_percent: cache.endPercent,
      verbose: false,
    },
  };
  withCache[nodes.sampler].inputs.model = ['easyCache', 0];
  return withCache;
}
