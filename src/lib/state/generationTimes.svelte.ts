import { persisted } from './persisted.svelte';

// how many past generations the average follows, so it catches up when the hardware or NovelAI's speed changes
const AVERAGE_WINDOW = 20;

export type GenerationWork = {
  readonly steps: number;
  readonly width: number;
  readonly height: number;
  readonly samples: number;
  // ComfyUI runs the model twice per step with CFG and once at CFG 1, NovelAI counts as one
  readonly passes: number;
};

// seconds per step per megapixel per image per pass, learned for each model from every generation
const times = await persisted('generation-times.json', {
  byModel: {} as Record<string, { secondsPerWork: number; count: number }>,
});

const workOf = (work: GenerationWork) => work.steps * ((work.width * work.height) / 1e6) * work.samples * work.passes;

export function recordGenerationTime(model: string, work: GenerationWork, seconds: number) {
  const amount = workOf(work);
  if (amount <= 0) return;
  const measured = seconds / amount;
  const learned = times.byModel[model];
  const count = Math.min((learned?.count ?? 0) + 1, AVERAGE_WINDOW);
  const secondsPerWork = learned ? learned.secondsPerWork + (measured - learned.secondsPerWork) / count : measured;
  times.byModel[model] = { secondsPerWork, count };
}

// null until the model has been timed at least once
export function estimateGenerationSeconds(model: string, work: GenerationWork) {
  const learned = times.byModel[model];
  return learned ? learned.secondsPerWork * workOf(work) : null;
}
