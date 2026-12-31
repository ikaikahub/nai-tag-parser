import { BaseDirectory, mkdir, readFile, writeFile } from '@tauri-apps/plugin-fs';
import { toast } from 'svelte-sonner';
import { buildRequest, generateImages, MEDIUM_PARAMS, MODELS, MODES, resolveModel, SAMPLERS, type GenerateRequest } from '$lib/napi';
import {
  addEasyCache,
  addLoras,
  ANIMA_WORKFLOW,
  applySettings,
  comfyModel,
  ComfyError,
  ComfyUnreachableError,
  fileBaseName,
  findNodes,
  generateComfyImages,
  loraName,
  matchLora,
  modelFile,
  QWEN_IMAGE_21_WORKFLOW,
  resolveQwen21Components,
  serverLabel,
  uploadComfyImage,
  withBaseImage,
  withQwenReferenceImage,
  withReferenceImage,
  workflowModel,
  type ComfyListeners,
  type ComfyOptions,
  type ComfyWorkflow,
} from '$lib/comfy';
import { comfyOptions, comfyServerStatus, ensureComfyServer, reconcileComfySetup } from '$lib/state/comfy.svelte';
import { isComfyRecord, saveGeneration, type ComfyRecord, type GenerationRecord } from '$lib/db/generations';
import { findPreset, qualityPresets, ucPresets, type Resolution } from '$lib/presets';
import { animaLookupTags, buildAnimaPrompt, buildPrompt, buildTypedPrompt, shuffleLookupTags, shuffleTags } from '$lib/prompt';
import { tagCategories, type TagCategory } from '$lib/tagSuggestions';
import { joinTags, parseTags } from '$lib/tags';
import {
  generationSettings,
  loraLastUsed,
  prompt,
  setupFor,
  switchLoras,
  switchModel,
  type GenerationSetup,
  type LoraChoice,
} from '$lib/state/generate.svelte';
import { settings } from '$lib/state/settings.svelte';
import { expandOverlays } from '$lib/state/overlays.svelte';
import type { ImageReference, ReferenceImages } from '$lib/state/references.svelte';
import { estimateGenerationSeconds, recordGenerationTime, type GenerationWork } from '$lib/state/generationTimes.svelte';

const WORKFLOWS = {
  anima: { workflow: ANIMA_WORKFLOW, nodes: findNodes(ANIMA_WORKFLOW) },
  'qwen-image-2.1': { workflow: QWEN_IMAGE_21_WORKFLOW, nodes: findNodes(QWEN_IMAGE_21_WORKFLOW) },
};

// times are kept per server and model as it actually ran, so NovelAI's medium effort and different GPUs are learned apart
export const timingModel = (model: string, effort: 'high' | 'medium', server?: string | null) => {
  if (!comfyModel(model)) return resolveModel(model, effort);
  return server ? `${serverLabel(server)}|${model}` : model;
};

// ComfyUI skips the negative prompt's pass when CFG is exactly 1
export const comfyPasses = (cfg: number) => (cfg === 1 ? 1 : 2);

// how long a generation with this setup should take, null until its model has been timed. medium effort always runs
// with its own steps
export function estimateSetupSeconds(setup: GenerationSetup, size: Resolution, samples: number, server = comfyOptions.server) {
  const comfy = !!comfyModel(setup.model);
  const medium = !comfy && resolveModel(setup.model, setup.effort) !== setup.model;
  return estimateGenerationSeconds(
    timingModel(setup.model, setup.effort, server),
    {
      steps: medium ? MEDIUM_PARAMS.steps : setup.params.steps,
      ...size,
      samples,
      passes: comfy ? comfyPasses(setup.params.scale) : 1,
    },
    comfy ? setup.model : undefined,
  );
}

export function workOf(record: GenerationRecord): GenerationWork {
  if (isComfyRecord(record)) {
    const nodes = findNodes(record.workflow);
    const sampler = record.workflow[nodes.sampler].inputs;
    const latent = record.workflow[nodes.latent].inputs;
    return {
      steps: sampler.steps as number,
      width: latent.width as number,
      height: latent.height as number,
      samples: latent.batch_size as number,
      passes: comfyPasses(sampler.cfg as number),
    };
  }
  const { steps, width, height, n_samples } = record.parameters;
  return { steps, width, height, samples: n_samples, passes: 1 };
}

// one line like "V5 Full · 832×1216 · 28 steps · CFG 5 · Euler", for showing what a generation ran with
function formatSettings(model: string, size: Resolution, steps: number, scale: number, sampler: string, seed: number | null) {
  const samplerLabel = SAMPLERS.find((option) => option.value === sampler)?.label ?? sampler;
  const parts = [model, `${size.width}×${size.height}`, `${steps} steps`, `CFG ${scale}`, samplerLabel, seed !== null && `seed ${seed}`];
  return parts.filter(Boolean).join(' · ');
}

const novelAiLabel = (id: string) => {
  const model = MODELS.find((novelai) => novelai.id === id || novelai.mediumId === id);
  return model ? `${model.label}${id === model.mediumId ? ' Medium' : ''}` : id;
};

export function recordSettings(record: GenerationRecord, seed: number) {
  if (isComfyRecord(record)) {
    const { workflow } = record;
    const nodes = findNodes(workflow);
    const sampler = workflow[nodes.sampler].inputs;
    const latent = workflow[nodes.latent].inputs;
    const id = workflowModel(workflow, comfyOptions.models);
    const model = (id && comfyModel(id)?.label) ?? 'ComfyUI';
    const size = { width: latent.width as number, height: latent.height as number };
    return formatSettings(model, size, sampler.steps as number, sampler.cfg as number, sampler.sampler_name as string, seed);
  }
  const { parameters } = record;
  const size = { width: parameters.width, height: parameters.height };
  return formatSettings(novelAiLabel(record.model), size, parameters.steps, parameters.scale, parameters.sampler, seed);
}

// medium effort runs with its own steps and sampler, whatever the setup has
export function setupSettings(setup: GenerationSetup, size: Resolution, seed: number | null) {
  const comfy = comfyModel(setup.model);
  const model = comfy ? comfy.label : novelAiLabel(resolveModel(setup.model, setup.effort));
  const medium = !comfy && resolveModel(setup.model, setup.effort) !== setup.model;
  const { steps, sampler } = medium ? MEDIUM_PARAMS : setup.params;
  return formatSettings(model, size, steps, setup.params.scale, sampler, seed);
}

// the prompt generator's previews pass their own prompt, size and setup, anything left out follows the sidebar
export type GenerationOptions = {
  readonly promptText?: string;
  readonly size?: Resolution;
  readonly samples?: number;
  readonly setup?: GenerationSetup;
  // Danbooru's categories for the prompt's tags, which an Anima prompt is ordered by
  readonly categories?: ReadonlyMap<string, TagCategory>;
  // a promise for generations queued together before the first one has a history entry
  readonly groupId?: number | null | Promise<number | null>;
  // a saved request sent again as it is, in place of one built from the setup
  readonly record?: GenerationRecord;
  // the Generate page's images to start from or keep a character from, on ComfyUI
  readonly references?: ReferenceImages;
  // the general tags go in a random order, which is what gets sent and saved while the prompt box keeps its own
  readonly shuffle?: boolean;
  // the names ComfyUI has those images under once they're uploaded
  readonly uploadedReferences?: { readonly base?: string; readonly character?: string; readonly ipAdapter?: string };
};

// a saved request with another seed, for making more of the same image. it makes one image
export function withSeed(record: GenerationRecord, seed: number): GenerationRecord {
  // through JSON, a record held in $state is a proxy that structuredClone refuses
  const copy: GenerationRecord = JSON.parse(JSON.stringify(record));
  if (isComfyRecord(copy)) {
    const nodes = findNodes(copy.workflow);
    copy.workflow[nodes.sampler].inputs.seed = seed;
    copy.workflow[nodes.latent].inputs.batch_size = 1;
    // one starting from an image repeats it to make the batch
    for (const node of Object.values(copy.workflow)) if (node.class_type === 'RepeatLatentBatch') node.inputs.amount = 1;
  } else {
    copy.parameters.seed = seed;
    copy.parameters.n_samples = 1;
  }
  return copy;
}

// the model a saved request ran on, as the timings and the model picker know it
function recordModel(record: GenerationRecord) {
  return isComfyRecord(record) ? workflowModel(record.workflow, comfyOptions.models) : record.model;
}

export function estimateRecordSeconds(record: GenerationRecord, server = comfyOptions.server) {
  const model = recordModel(record);
  if (model === null) return null;
  const key = isComfyRecord(record) && server ? `${serverLabel(server)}|${model}` : model;
  return estimateGenerationSeconds(key, workOf(record), isComfyRecord(record) ? model : undefined);
}

// a saved request's model, sampling and size as a setup, for making new prompts with it. its quality tags and UC
// preset were merged into the prompt it sent, so those and furry mode come from the fallback
export function setupFromRecord(record: GenerationRecord, fallback: GenerationSetup): { setup: GenerationSetup; size: Resolution } {
  const work = workOf(record);
  const size = { width: work.width, height: work.height };
  const { quality, ucPreset, mode } = fallback;
  if (isComfyRecord(record)) {
    const { workflow } = record;
    const nodes = findNodes(workflow);
    const sampler = workflow[nodes.sampler].inputs;
    const workflowNodes = Object.values(workflow);
    const easyCacheNode = workflowNodes.find((node) => node.class_type === 'EasyCache');
    const params = {
      ...fallback.params,
      steps: sampler.steps as number,
      scale: sampler.cfg as number,
      sampler: sampler.sampler_name as string,
      scheduler: sampler.scheduler as string,
      seed: null,
      easyCache: easyCacheNode
        ? {
            enabled: true,
            reuseThreshold: easyCacheNode.inputs.reuse_threshold as number,
            startPercent: easyCacheNode.inputs.start_percent as number,
            endPercent: easyCacheNode.inputs.end_percent as number,
          }
        : { ...fallback.params.easyCache, enabled: false },
    };
    const loras = workflowLoras(workflow);
    return { setup: { model: recordModel(record) ?? fallback.model, effort: 'high', mode, quality, ucPreset, params, loras }, size };
  }
  const model = MODELS.find((novelai) => novelai.id === record.model || novelai.mediumId === record.model);
  const { parameters } = record;
  const params = { ...fallback.params, steps: parameters.steps, scale: parameters.scale, sampler: parameters.sampler, cfg_rescale: parameters.cfg_rescale, seed: null };
  const effort = model && record.model === model.mediumId ? 'medium' : 'high';
  return { setup: { model: model?.id ?? fallback.model, effort, mode, quality, ucPreset, params, loras: [] }, size };
}

// the LoRAs a saved workflow ran with, in the order they were chained
function workflowLoras(workflow: ComfyWorkflow): LoraChoice[] {
  return Object.values(workflow)
    .filter((node) => node.class_type === 'LoraLoaderModelOnly')
    .map((node) => ({ file: node.inputs.lora_name as string, strength: (node.inputs.strength_model as number | undefined) ?? 1 }));
}

// NovelAI reads artists as artist:name, the prompts here write them the Anima way as @name. a tag only counts
// when a letter or digit follows the @, so emoticon tags like @_@ stay as they are
const novelAiArtists = (text: string) => text.replace(/(^|,\s*|\n\s*)@(?=[\p{L}\p{N}])/gu, '$1artist:');

export function buildGeneration({
  promptText: typedText = prompt.text,
  size = generationSettings.size,
  samples = generationSettings.samples,
  setup = setupFor(generationSettings.model),
  categories,
  references,
  uploadedReferences = {},
}: GenerationOptions = {}): GenerationRecord {
  const { model: baseModel, effort, mode, params, loras } = setup;
  const promptText = expandOverlays(typedText);
  const ucPreset = findPreset(ucPresets(baseModel), setup.ucPreset);
  const quality = findPreset(qualityPresets(baseModel), setup.quality)?.tags ?? '';
  const seed = params.seed ?? Math.floor(Math.random() * 2 ** 32);

  const comfy = comfyModel(baseModel);
  if (comfy) {
    const build = comfy.asTyped ? buildTypedPrompt : buildAnimaPrompt;
    const text = build(promptText, quality, ucPreset?.tags ?? '', categories);
    const { workflow: baseWorkflow, nodes } = WORKFLOWS[comfy.architecture];
    const comfySettings = {
      model: modelFile(baseModel, comfyOptions) ?? baseModel,
      seed,
      seedControl: 'fixed' as const,
      steps: params.steps,
      cfg: params.scale,
      sampler: params.sampler,
      scheduler: params.scheduler,
      denoise: 1,
      size,
      batchSize: samples,
    };
    let workflow = addLoras(applySettings(baseWorkflow, nodes, comfySettings, text), nodes, loras);
    if (comfy.architecture === 'qwen-image-2.1') workflow = resolveQwen21Components(workflow, comfyOptions);
    const { base: baseImage, character: characterImage, ipAdapter } = uploadedReferences;
    if (references?.character && characterImage) {
      if (comfy.architecture === 'qwen-image-2.1') {
        workflow = withQwenReferenceImage(workflow, nodes, characterImage);
      } else if (ipAdapter) {
        workflow = withReferenceImage(workflow, nodes, { image: characterImage, ipAdapter, strength: references.character.strength });
      }
    }
    if (params.easyCache.enabled) workflow = addEasyCache(workflow, nodes, params.easyCache);
    if (references?.base && baseImage) workflow = withBaseImage(workflow, nodes, baseImage, references.base.strength);
    return { backend: 'comfyui', prompt: text.positive, negative: text.negative, workflow };
  }

  const built = buildPrompt(novelAiArtists(promptText));
  const model = resolveModel(baseModel, effort);
  return buildRequest({
    ...params,
    ...(model !== baseModel ? MEDIUM_PARAMS : {}),
    model,
    prompt: joinTags(MODES[mode].prefix, built.base, quality),
    undesired: joinTags(ucPreset?.tags ?? '', built.undesired),
    characters: built.characters,
    ...size,
    samples,
    seed,
  });
}

// puts back the settings a past generation ran with, for using its prompt again. its quality tags, UC preset and
// furry mode were merged into the prompt it sent, so those stay as they are now. a single image of a NovelAI
// batch has its own seed, which it passes in place of the batch's
export function restoreGenerationSettings(record: GenerationRecord, withSeed: boolean, imageSeed?: number) {
  if (isComfyRecord(record)) {
    const { workflow } = record;
    const nodes = findNodes(workflow);
    const workflowNodes = Object.values(workflow);
    const model = recordModel(record);
    if (!model) return;
    const easyCacheNode = workflowNodes.find((node) => node.class_type === 'EasyCache');
    const sampler = workflow[nodes.sampler].inputs;
    const latent = workflow[nodes.latent].inputs;

    switchModel(model);
    switchLoras(workflowLoras(workflow));
    generationSettings.size = { width: latent.width as number, height: latent.height as number };
    generationSettings.samples = latent.batch_size as number;
    const { params } = generationSettings;
    generationSettings.params = {
      ...params,
      steps: sampler.steps as number,
      scale: sampler.cfg as number,
      sampler: sampler.sampler_name as string,
      scheduler: sampler.scheduler as string,
      seed: withSeed ? (imageSeed ?? (sampler.seed as number)) : params.seed,
      easyCache: easyCacheNode
        ? {
            enabled: true,
            reuseThreshold: easyCacheNode.inputs.reuse_threshold as number,
            startPercent: easyCacheNode.inputs.start_percent as number,
            endPercent: easyCacheNode.inputs.end_percent as number,
          }
        : { ...params.easyCache, enabled: false },
    };
    return;
  }

  // a model that's no longer offered leaves the model and its settings as they are
  const model = MODELS.find((novelai) => novelai.id === record.model || novelai.mediumId === record.model);
  if (!model) return;
  const medium = record.model === model.mediumId;
  switchModel(model.id);
  generationSettings.effort = medium ? 'medium' : 'high';
  const { parameters } = record;
  generationSettings.size = { width: parameters.width, height: parameters.height };
  generationSettings.samples = parameters.n_samples;
  const { params } = generationSettings;
  generationSettings.params = {
    ...params,
    scale: parameters.scale,
    // medium effort always runs with its own steps and sampler, so the high effort ones are kept
    ...(medium ? {} : { steps: parameters.steps, sampler: parameters.sampler, cfg_rescale: parameters.cfg_rescale }),
    seed: withSeed ? (imageSeed ?? parameters.seed) : params.seed,
  };
}

export function recordTexts(record: GenerationRecord) {
  if (isComfyRecord(record)) {
    return [
      { label: 'Prompt', text: record.prompt },
      { label: 'Negative prompt', text: record.negative },
    ];
  }
  return [
    { label: 'Prompt', text: record.input },
    { label: 'Negative prompt', text: record.parameters.negative_prompt },
    ...record.parameters.characterPrompts.flatMap((character, index) => [
      { label: `Character ${index + 1} prompt`, text: character.prompt },
      { label: `Character ${index + 1} negative prompt`, text: character.uc },
    ]),
  ];
}

function imageExtension(bytes: Uint8Array) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpg';
  return 'webp';
}

function decodeBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

// adapts a saved ComfyUI workflow to the target server's installed models, LoRAs, samplers, and schedulers
function adaptRecordForServer(record: ComfyRecord, options: ComfyOptions, server: string): ComfyRecord {
  const copy: ComfyRecord = JSON.parse(JSON.stringify(record));
  const nodes = findNodes(copy.workflow);
  const loaderInputs = copy.workflow[nodes.loader].inputs;
  const named = String(loaderInputs[nodes.modelInput]);
  const file = options.models.length ? modelFile(named, options) : undefined;
  if (file) loaderInputs[nodes.modelInput] = file;
  if (comfyModel(file ?? named)?.architecture === 'qwen-image-2.1') {
    copy.workflow = resolveQwen21Components(copy.workflow, options);
  }

  for (const [id, node] of Object.entries(copy.workflow)) {
    if (node.class_type !== 'LoraLoaderModelOnly' || typeof node.inputs.lora_name !== 'string') continue;
    const matched = matchLora(node.inputs.lora_name, options.loras);
    if (matched !== undefined) {
      node.inputs.lora_name = matched;
      continue;
    }
    const missingName = loraName(fileBaseName(node.inputs.lora_name));
    for (const downstream of Object.values(copy.workflow)) {
      const ref = downstream.inputs.model;
      if (Array.isArray(ref) && ref[0] === id) downstream.inputs.model = node.inputs.model;
    }
    delete copy.workflow[id];
    toast.warning(`LoRA "${missingName}" isn't on ${serverLabel(server)}, running without it`);
  }

  const samplerInputs = copy.workflow[nodes.sampler].inputs;
  const samplerName = String(samplerInputs.sampler_name);
  if (options.samplers.length && !options.samplers.includes(samplerName)) {
    const fallback = options.samplers.includes('euler') ? 'euler' : options.samplers[0];
    samplerInputs.sampler_name = fallback;
    toast.warning(`Sampler "${samplerName}" isn't on ${serverLabel(server)}, switched to ${fallback}`);
  }
  const schedulerName = String(samplerInputs.scheduler);
  if (options.schedulers.length && !options.schedulers.includes(schedulerName)) {
    const fallback = options.schedulers.includes('simple') ? 'simple' : options.schedulers[0];
    samplerInputs.scheduler = fallback;
    toast.warning(`Scheduler "${schedulerName}" isn't on ${serverLabel(server)}, switched to ${fallback}`);
  }
  return copy;
}

type ReferenceFile = { name: string; bytes: Uint8Array<ArrayBuffer> };

// the picked images' files, read once for however many servers get tried
async function readReferences(references: ReferenceImages) {
  const read = async (reference: ImageReference | null, label: string): Promise<ReferenceFile | null> => {
    if (!reference) return null;
    try {
      // named after its own file, so a newly picked image never reuses an old upload
      return { name: `reference-${fileBaseName(reference.path)}`, bytes: await readFile(reference.path, { baseDir: BaseDirectory.AppData }) };
    } catch {
      throw new Error(`The ${label} image is gone, pick it again`);
    }
  };
  return { base: await read(references.base, 'Image2Image'), character: await read(references.character, 'Precise Reference') };
}

// the images go up to the server each run, since another server or a restart may not have them
async function uploadReferences(
  server: string,
  references: { base: ReferenceFile | null; character: ReferenceFile | null } | null,
  ipAdapters: readonly string[],
  needsIpAdapter: boolean,
): Promise<GenerationOptions['uploadedReferences']> {
  if (!references) return {};
  const upload = (file: ReferenceFile | null) => (file ? uploadComfyImage(server, file.name, file.bytes) : undefined);
  if (references.character && needsIpAdapter && !ipAdapters.length) {
    throw new ComfyError(`Precise Reference needs the Anima IP-Adapter nodes and weights on ${serverLabel(server)}`);
  }
  return {
    base: await upload(references.base),
    character: await upload(references.character),
    ipAdapter: ipAdapters.find((file) => /anima/i.test(file)) ?? ipAdapters[0],
  };
}

// progress comes from both backends, previews only when the caller asks for them, which turns NovelAI streaming on
export type GenerationListeners = ComfyListeners;

export async function runGeneration(listeners: GenerationListeners = {}, options: GenerationOptions = {}) {
  // the history keeps the prompt as it was sent, with its characters' tags written out
  const typedText = expandOverlays(options.promptText ?? prompt.text);
  const promptText =
    options.shuffle && !options.record ? shuffleTags(typedText, await tagCategories(shuffleLookupTags(typedText))) : typedText;
  const setup = options.setup ?? setupFor(generationSettings.model);
  const isComfy = options.record ? isComfyRecord(options.record) : !!comfyModel(setup.model);
  // cached for a month, so a prompt's tags are usually only looked up the first time
  const reordered = !options.record && isComfy && !comfyModel(setup.model)?.asTyped;
  const categories = reordered ? await tagCategories(animaLookupTags(promptText)) : undefined;
  const size = { ...(options.size ?? generationSettings.size) };
  const startedAt = performance.now();

  const dir = `images/${new Date().toISOString().slice(0, 10)}`;
  let record: GenerationRecord;
  let images: { path?: string; bytes?: Uint8Array; extension: string; seed: number }[];
  let activeServer: string | null = null;
  // the estimate is the time of a run with everything loaded, so ComfyUI's loading is taken out of the timing,
  // and so is the wait behind other jobs in its queue, it starts once the first node runs
  let runningSince: number | null = null;
  let loadingMs = 0;
  let loadingSince: number | null = null;
  let samplingSince = 0;
  let firstStepAt: number | null = null;
  let lastStepAt = 0;
  let lastStep = 0;

  if (isComfy) {
    const tried = new Set<string>();
    // a server that stopped answering hands the job to the next one
    const movesOn = (error: unknown) => error instanceof ComfyUnreachableError && !listeners.signal?.aborted;
    const references = !options.record && options.references ? await readReferences(options.references) : null;
    for (;;) {
      const server = await ensureComfyServer(tried);
      if (!server) throw new ComfyUnreachableError('No reachable ComfyUI server');

      const serverOptions: ComfyOptions = {
        models: [...comfyOptions.models],
        samplers: [...comfyOptions.samplers],
        schedulers: [...comfyOptions.schedulers],
        loras: [...comfyOptions.loras],
        ipAdapters: [...comfyOptions.ipAdapters],
        textEncoders: [...comfyOptions.textEncoders],
        vaes: [...comfyOptions.vaes],
      };

      let candidateRecord: ComfyRecord;
      if (options.record) {
        candidateRecord = adaptRecordForServer(options.record as ComfyRecord, serverOptions, server);
      } else {
        // through JSON, since a setup held in $state is a proxy that structuredClone refuses
        const serverSetup: typeof setup = JSON.parse(JSON.stringify(setup));
        reconcileComfySetup(serverSetup, serverOptions, server, { notify: true });
        let uploadedReferences;
        try {
          const needsIpAdapter = comfyModel(serverSetup.model)?.architecture === 'anima';
          uploadedReferences = await uploadReferences(server, references, serverOptions.ipAdapters, needsIpAdapter);
        } catch (error) {
          if (!movesOn(error)) throw error;
          comfyServerStatus[server] = 'offline';
          tried.add(server);
          continue;
        }
        candidateRecord = buildGeneration({ ...options, promptText, setup: serverSetup, categories, uploadedReferences }) as ComfyRecord;
      }

      runningSince = null;
      loadingMs = 0;
      loadingSince = null;
      samplingSince = 0;
      firstStepAt = null;
      lastStepAt = 0;
      lastStep = 0;

      // a ComfyUI batch shares one seed, each image gets its own noise from its place in the batch
      const seed = candidateRecord.workflow[findNodes(candidateRecord.workflow).sampler].inputs.seed as number;
      const onstage = (stage: string) => {
        const now = performance.now();
        if (stage !== 'Waiting in queue') runningSince ??= now;
        if (loadingSince !== null) loadingMs += now - loadingSince;
        loadingSince = stage.startsWith('Loading') ? now : null;
        if (stage === 'Sampling') samplingSince = now;
        listeners.onstage?.(stage);
      };
      const onprogress = (step: number, steps: number) => {
        firstStepAt ??= performance.now();
        lastStepAt = performance.now();
        lastStep = step;
        listeners.onprogress?.(step, steps);
      };

      try {
        images = (await generateComfyImages(server, candidateRecord.workflow, { ...listeners, onstage, onprogress }, dir)).map(
          (image) => ({ ...image, seed }),
        );
        record = candidateRecord;
        activeServer = server;
        break;
      } catch (error) {
        if (!movesOn(error)) throw error;
        comfyServerStatus[server] = 'offline';
        tried.add(server);
        continue;
      }
    }
  } else {
    if (!settings.apiKey) throw new Error('Add your API key in ⚙️ Settings');
    const novelAiRecord = (options.record ?? buildGeneration({ ...options, promptText, setup })) as GenerateRequest;
    record = novelAiRecord;
    images = (await generateImages(settings.apiKey, novelAiRecord, listeners.onpreview, listeners.onprogress)).map((image) => {
      const bytes = decodeBase64(image.image);
      return { bytes, extension: imageExtension(bytes), seed: image.seed };
    });
  }

  const finishedAt = performance.now();
  if (isComfyRecord(record)) for (const lora of workflowLoras(record.workflow)) loraLastUsed[fileBaseName(lora.file)] = Date.now();
  // a ComfyUI run that never sampled came straight from its cache, the same settings as last time
  if (!isComfyRecord(record) || firstStepAt !== null) {
    // a model whose loader is cached can still have to move back onto the GPU, which shows as a first step
    // much slower than the rest. anything past two steps' time is taken as loading, the same as the bar does
    const stepMs = firstStepAt !== null && lastStep > 1 ? (lastStepAt - firstStepAt) / (lastStep - 1) : 0;
    const firstStepLoadingMs = firstStepAt !== null && stepMs > 0 ? Math.max(firstStepAt - samplingSince - 2 * stepMs, 0) : 0;
    const ranModel = (isComfyRecord(record) ? recordModel(record) : null) ?? setup.model;
    recordGenerationTime(
      timingModel(ranModel, setup.effort, activeServer),
      workOf(record),
      (performance.now() - (runningSince ?? startedAt) - loadingMs - firstStepLoadingMs) / 1000,
    );
  }

  const needsWrite = images.some((image) => !image.path);
  if (needsWrite) await mkdir(dir, { baseDir: BaseDirectory.AppData, recursive: true });

  const saved = [];
  for (const image of images) {
    if (image.path) {
      saved.push({ path: image.path, seed: image.seed });
    } else {
      const path = `${dir}/${crypto.randomUUID()}.${image.extension}`;
      await writeFile(path, image.bytes!, { baseDir: BaseDirectory.AppData });
      saved.push({ path, seed: image.seed });
    }
  }

  const built = buildPrompt(promptText);
  const tags = parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
  const seconds = (finishedAt - (runningSince ?? startedAt)) / 1000;
  const { generationId, imageIds } = await saveGeneration(record, promptText, size, tags, saved, (await options.groupId) ?? null, seconds);
  return { generationId, images: saved.map((image, index) => ({ ...image, id: imageIds[index] })) };
}
