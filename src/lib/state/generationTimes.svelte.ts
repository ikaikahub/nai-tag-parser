import { persisted } from './persisted.svelte';

// runs are very consistent, so the estimate only follows the latest few and catches up right away when the
// hardware, ComfyUI's flags or NovelAI's speed change
const AVERAGE_WINDOW = 2;

export type GenerationWork = {
  readonly steps: number;
  readonly width: number;
  readonly height: number;
  readonly samples: number;
  // ComfyUI runs the model twice per step with CFG and once at CFG 1, NovelAI counts as one
  readonly passes: number;
};

// seconds per unit of work of each timed thing's latest runs, newest last. an image model's unit is a step of one
// megapixel image in one pass, TIPO's is one candidate
const times = await persisted('generation-times.json', {
  recentByModel: {} as Record<string, number[]>,
});

const workOf = (work: GenerationWork) => work.steps * ((work.width * work.height) / 1e6) * work.samples * work.passes;

export function recordTime(key: string, amount: number, seconds: number) {
  if (amount <= 0) return;
  const recent = times.recentByModel[key] ?? [];
  times.recentByModel[key] = [...recent, seconds / amount].slice(-AVERAGE_WINDOW);
}

// null until it has been timed at least once
export function estimateTime(key: string, amount: number) {
  const recent = times.recentByModel[key];
  if (!recent?.length) return null;
  return (recent.reduce((sum, secondsPerWork) => sum + secondsPerWork, 0) / recent.length) * amount;
}

export const recordGenerationTime = (model: string, work: GenerationWork, seconds: number) => recordTime(model, workOf(work), seconds);

export const estimateGenerationSeconds = (model: string, work: GenerationWork) => estimateTime(model, workOf(work));
