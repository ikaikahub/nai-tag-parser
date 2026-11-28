import { BaseDirectory, mkdir, writeFile } from '@tauri-apps/plugin-fs';
import { buildRequest, generateImages, MEDIUM_PARAMS, MODES, resolveModel } from '$lib/napi';
import { addLoras, ANIMA_WORKFLOW, animaModel, applySettings, findNodes, generateComfyImages, type ComfyListeners } from '$lib/comfy';
import { isComfyRecord, saveGeneration, type GenerationRecord } from '$lib/db/generations';
import { qualityTags, UC_PRESETS, type Resolution } from '$lib/presets';
import { buildAnimaPrompt, buildPrompt } from '$lib/prompt';
import { joinTags, parseTags } from '$lib/tags';
import { generationSettings, modelSettingsFor, prompt } from '$lib/state/generate.svelte';
import { settings } from '$lib/state/settings.svelte';
import { recordGenerationTime, type GenerationWork } from '$lib/state/generationTimes.svelte';

const ANIMA_NODES = findNodes(ANIMA_WORKFLOW);

// times are kept per model as it actually ran, so NovelAI's medium effort is learned apart from high
export const timingModel = (model: string, effort: 'high' | 'medium') => (animaModel(model) ? model : resolveModel(model, effort));

// ComfyUI skips the negative prompt's pass when CFG is exactly 1
export const comfyPasses = (cfg: number) => (cfg === 1 ? 1 : 2);

function workOf(record: GenerationRecord): GenerationWork {
  if (isComfyRecord(record)) {
    const sampler = record.workflow[ANIMA_NODES.sampler].inputs;
    const latent = record.workflow[ANIMA_NODES.latent].inputs;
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

// the prompt generator's previews pass their own prompt, size and model, anything left out follows the main settings
export type GenerationOptions = {
  readonly promptText?: string;
  readonly size?: Resolution;
  readonly samples?: number;
  readonly model?: string;
  readonly effort?: 'high' | 'medium';
  readonly groupId?: number | null;
};

export function buildGeneration({
  promptText = prompt.text,
  size = generationSettings.size,
  samples = generationSettings.samples,
  model: baseModel = generationSettings.model,
  effort = generationSettings.effort,
}: GenerationOptions = {}): GenerationRecord {
  const { params, ucPreset: ucPresetId, lora, loraStrength } = modelSettingsFor(baseModel);
  const ucPreset = UC_PRESETS[baseModel]?.find((preset) => preset.id === ucPresetId);
  const quality = generationSettings.quality === 'standard' ? qualityTags(baseModel) : '';
  const seed = params.seed ?? Math.floor(Math.random() * 2 ** 32);

  const anima = animaModel(baseModel);
  if (anima) {
    const text = buildAnimaPrompt(promptText, quality, ucPreset?.tags ?? '');
    const loraFiles = lora ? [{ file: lora, strength: loraStrength }] : [];
    const comfySettings = {
      model: anima.file,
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
    return {
      backend: 'comfyui',
      prompt: text.positive,
      negative: text.negative,
      workflow: addLoras(applySettings(ANIMA_WORKFLOW, ANIMA_NODES, comfySettings, text), ANIMA_NODES, loraFiles),
    };
  }

  const built = buildPrompt(promptText);
  const model = resolveModel(baseModel, effort);
  return buildRequest({
    ...params,
    ...(model !== baseModel ? MEDIUM_PARAMS : {}),
    model,
    prompt: joinTags(MODES[generationSettings.mode].prefix, built.base, quality),
    undesired: joinTags(ucPreset?.tags ?? '', built.undesired),
    characters: built.characters,
    ...size,
    samples,
    seed,
  });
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

// progress comes from both backends, previews only when the caller asks for them, which turns NovelAI streaming on
export type GenerationListeners = ComfyListeners;

export async function runGeneration(listeners: GenerationListeners = {}, options: GenerationOptions = {}) {
  const promptText = options.promptText ?? prompt.text;
  const record = buildGeneration(options);
  const size = { ...(options.size ?? generationSettings.size) };
  const startedAt = performance.now();

  let images: { bytes: Uint8Array; extension: string; seed: number }[];
  if (isComfyRecord(record)) {
    // a ComfyUI batch shares one seed, each image gets its own noise from its place in the batch
    const seed = record.workflow[ANIMA_NODES.sampler].inputs.seed as number;
    images = (await generateComfyImages(settings.comfyAddress, record.workflow, listeners)).map((image) => ({ ...image, seed }));
  } else {
    if (!settings.apiKey) throw new Error('Add your API key in ⚙️ Settings');
    images = (await generateImages(settings.apiKey, record, listeners.onpreview, listeners.onprogress)).map((image) => {
      const bytes = Uint8Array.from(atob(image.image), (character) => character.charCodeAt(0));
      return { bytes, extension: imageExtension(bytes), seed: image.seed };
    });
  }

  recordGenerationTime(
    timingModel(options.model ?? generationSettings.model, options.effort ?? generationSettings.effort),
    workOf(record),
    (performance.now() - startedAt) / 1000,
  );

  const dir = `images/${new Date().toISOString().slice(0, 10)}`;
  await mkdir(dir, { baseDir: BaseDirectory.AppData, recursive: true });

  const saved = [];
  for (const image of images) {
    const path = `${dir}/${crypto.randomUUID()}.${image.extension}`;
    await writeFile(path, image.bytes, { baseDir: BaseDirectory.AppData });
    saved.push({ path, seed: image.seed });
  }

  const built = buildPrompt(promptText);
  const tags = parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
  const generationId = await saveGeneration(record, promptText, size, tags, saved, options.groupId ?? null);
  return { generationId, images: saved };
}
