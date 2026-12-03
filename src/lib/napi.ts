import { fetch } from '@tauri-apps/plugin-http';

const BASE_URL = "https://image.novelai.net"

export type usageRemaining = {
    account_tier: number, 
    active: boolean,
    fixed_anlas: number,
    purchased_anlas: number,
    opus_percentage: number
}


// a connection that drops mid-request never errors on its own, so requests give up once they hear nothing for a while
const CONNECT_TIMEOUT_MS = 10_000;
const ACCOUNT_TIMEOUT_MS = 15_000;
// the plain endpoint is silent until the images are done, the streamed one sends a step every second or so
const SILENT_GENERATION_MS = 180_000;
const STREAM_STALL_MS = 30_000;
const LOST_CONNECTION = 'Lost the connection to NovelAI, check your network';

// fails what it watches once nothing has arrived for too long, each watched step that finishes resets the clock.
// left running after the request is done it does nothing, its failure is caught and the abort has nothing to stop
function stallGuard(timeoutMs: number) {
  const controller = new AbortController();
  let fail: (error: Error) => void = () => {};
  const stalled = new Promise<never>((_, reject) => (fail = reject));
  stalled.catch(() => {});
  let timer: ReturnType<typeof setTimeout> | undefined;
  const reset = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      fail(new Error(LOST_CONNECTION));
      controller.abort();
    }, timeoutMs);
  };
  reset();
  return {
    signal: controller.signal,
    watch: async <T>(step: Promise<T>) => {
      const result = await Promise.race([step, stalled]);
      reset();
      return result;
    },
  };
}

export async function getAnlas(apiKey: string) {
  const res = await fetch(`${BASE_URL}/user/subscription`, {
    connectTimeout: CONNECT_TIMEOUT_MS,
    signal: AbortSignal.timeout(ACCOUNT_TIMEOUT_MS),
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  if (res.status === 401) throw new Error('Invalid API key');
  if (!res.ok) throw new Error(`NovelAI error ${res.status}`);

  const sub = await res.json();
  return {
    account_tier: sub.tier as number,
    active: sub.active as boolean,
    fixed_anlas: sub.trainingStepsLeft.fixedTrainingStepsLeft as number,
    purchased_anlas: sub.trainingStepsLeft.purchasedTrainingSteps as number,
    opus_percentage: sub.usage.percent as number
  };
}

export const SAMPLERS = [
  { value: 'k_euler', label: 'Euler' },
  { value: 'k_euler_ancestral', label: 'Euler Ancestral' },
  { value: 'k_dpmpp_2s_ancestral', label: 'DPM++ 2S Ancestral' },
  { value: 'k_dpmpp_2m_sde', label: 'DPM++ 2M SDE' },
  { value: 'k_dpmpp_2m', label: 'DPM++ 2M' },
  { value: 'k_dpmpp_sde', label: 'DPM++ SDE' },
];

export const MODELS = [
  { id: 'nai-diffusion-5-full', label: 'V5 Full', mediumId: 'nai-diffusion-5-full-medium' },
  { id: 'nai-diffusion-5-curated', label: 'V5 Curated' },
  { id: 'nai-diffusion-4-5-full', label: 'V4.5 Full' },
  { id: 'nai-diffusion-4-5-curated', label: 'V4.5 Curated' },
];

export function resolveModel(id: string, effort: 'high' | 'medium') {
  const model = MODELS.find((m) => m.id === id);
  return effort === 'medium' && model?.mediumId ? model.mediumId : id;
}

export const MEDIUM_PARAMS = { steps: 14, sampler: 'k_euler_ancestral', cfg_rescale: 0 };

export const MODES = {
  anime: { label: '🌸 Anime', prefix: '' },
  furry: { label: '🐾 Furry', prefix: 'fur dataset' },
};

export type GenerateInput = {
  model: string;
  prompt: string;
  undesired: string;
  characters: readonly { prompt: string; undesired: string }[];
  width: number;
  height: number;
  samples: number;
  steps: number;
  scale: number;
  seed: number;
  sampler: string;
  cfg_rescale: number;
};

export function buildRequest(g: GenerateInput) {
  const centers = [{ x: 0.5, y: 0.5 }];
  return {
    input: g.prompt,
    model: g.model,
    action: 'generate',
    parameters: {
      params_version: 4,
      width: g.width,
      height: g.height,
      scale: g.scale,
      sampler: g.sampler,
      steps: g.steps,
      n_samples: g.samples,
      seed: g.seed,
      cfg_rescale: g.cfg_rescale,
      noise_schedule: 'karras',
      dynamic_thresholding: false,
      controlnet_strength: 1,
      legacy: false,
      legacy_v3_extend: false,
      add_original_image: true,
      normalize_reference_strength_multiple: true,
      use_coords: false,
      legacy_uc: false,
      deliberate_euler_ancestral_bug: false,
      prefer_brownian: true,
      image_format: 'webp',
      characterPrompts: g.characters.map((c) => ({ prompt: c.prompt, uc: c.undesired, center: centers[0], enabled: true })),
      v4_prompt: {
        caption: { base_caption: g.prompt, char_captions: g.characters.map((c) => ({ char_caption: c.prompt, centers })) },
        use_coords: false,
        use_order: true,
      },
      v4_negative_prompt: {
        caption: { base_caption: g.undesired, char_captions: g.characters.map((c) => ({ char_caption: c.undesired, centers })) },
        legacy_uc: false,
      },
      negative_prompt: g.undesired,
    },
  };
}

export type GenerateRequest = ReturnType<typeof buildRequest>;

export type GeneratedImage = { image: string; index: number; seed: number };

type StreamEvent = {
  event_type: 'intermediate' | 'final' | 'error';
  samp_ix: number;
  // which step an intermediate image is from, counting from 0
  step_ix?: number;
  image?: string;
  seed?: number;
  message?: string;
};

async function postGenerate(apiKey: string, path: string, accept: string, body: unknown, guard: ReturnType<typeof stallGuard>) {
  const res = await guard.watch(fetch(`${BASE_URL}${path}`, {
    connectTimeout: CONNECT_TIMEOUT_MS,
    signal: guard.signal,
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: accept,
    },
    body: JSON.stringify(body),
  }));

  if (res.status === 401) throw new Error('Invalid API key');
  if (!res.ok) {
    const error = await guard.watch(res.json()).catch(() => null);
    throw new Error(error?.message ?? `NovelAI error ${res.status}`);
  }
  return res;
}

export async function generateImages(
  apiKey: string,
  request: GenerateRequest,
  onpreview?: (image: string, index: number) => void,
  onprogress?: (step: number, steps: number) => void,
): Promise<GeneratedImage[]> {
  if (!onpreview) {
    const guard = stallGuard(SILENT_GENERATION_MS);
    const res = await postGenerate(apiKey, '/ai/generate-image', 'application/json', request, guard);
    const data: { images: GeneratedImage[] } = await guard.watch(res.json());
    return data.images;
  }

  const guard = stallGuard(STREAM_STALL_MS);
  const res = await postGenerate(apiKey, '/ai/generate-image-stream', 'text/event-stream', {
    ...request,
    parameters: { ...request.parameters, stream: 'sse' },
  }, guard);
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  const images: GeneratedImage[] = [];
  let buffer = '';
  let scanFrom = 0;

  for (let chunk = await guard.watch(reader.read()); !chunk.done; chunk = await guard.watch(reader.read())) {
    buffer += chunk.value;
    for (;;) {
      const match = /\r?\n\r?\n/.exec(buffer.slice(scanFrom));
      if (!match) {
        scanFrom = Math.max(0, buffer.length - 3);
        break;
      }
      const end = scanFrom + match.index;
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + match[0].length);
      scanFrom = 0;

      const data = block
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart())
        .join('\n');
      if (!data) continue;
      const event: StreamEvent = JSON.parse(data);
      if (event.event_type === 'error') throw new Error(event.message ?? 'Generation failed');
      if (!event.image) continue;
      if (event.event_type === 'intermediate') {
        onpreview(event.image, event.samp_ix);
        if (event.step_ix !== undefined) onprogress?.(event.step_ix + 1, request.parameters.steps);
      }
      else images.push({ image: event.image, index: event.samp_ix, seed: event.seed ?? request.parameters.seed + event.samp_ix });
    }
  }
  return images;
}

export function anlasCost(o: {
  model: string;
  width: number;
  height: number;
  steps: number;
  samples: number;
  account: usageRemaining | null;
}) {
  const pixels = o.width * o.height;
  const isV5 = o.model.startsWith('nai-diffusion-5');
  const stepFactor = o.model === 'nai-diffusion-5-full-medium' ? 1 / 1.06521739 : 1;

  let perImage = Math.ceil(2.951823174884865e-6 * pixels + 5.753298233447344e-7 * pixels * o.steps * stepFactor);
  if (isV5) perImage *= 1.5;
  perImage = Math.max(Math.ceil(perImage), 2);
  if (perImage > 140) return null;

  const opusFree =
    pixels <= 1048576 &&
    o.steps <= 28 &&
    !!o.account &&
    o.account.account_tier >= 3 &&
    o.account.active &&
    !(isV5 && o.account.opus_percentage <= 0);

  return perImage * (o.samples - (opusFree ? 1 : 0));
}
