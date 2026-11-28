import { animaModel } from '$lib/comfy';
import { persisted } from './persisted.svelte';

export type GenerationParams = {
    steps: number;
    scale: number;
    seed: number | null;
    sampler: string;
    // NovelAI only
    cfg_rescale: number;
    // ComfyUI only
    scheduler: string;
};

type ModelSettings = { params: GenerationParams; ucPreset: string };

// what a model starts with the first time it's picked
function modelDefaults(model: string): ModelSettings {
    const anima = animaModel(model);
    if (anima) {
        return {
            params: { steps: anima.steps, scale: anima.cfg, seed: null, sampler: 'er_sde', cfg_rescale: 0, scheduler: 'simple' },
            ucPreset: 'recommended',
        };
    }
    return {
        params: { steps: 23, scale: 7, seed: null, sampler: 'k_euler_ancestral', cfg_rescale: 0, scheduler: 'simple' },
        ucPreset: 'heavy',
    };
}

export const generationSettings = await persisted('generation.json', {
    model: 'nai-diffusion-5-full',
    effort: 'high' as 'high' | 'medium',
    mode: 'anime' as 'anime' | 'furry',
    quality: 'standard' as 'standard' | 'none',
    ucPreset: 'heavy',
    size: { width: 832, height: 1216 },
    samples: 1,
    params: modelDefaults('nai-diffusion-5-full').params,
});

// settings saved before the scheduler existed get the missing fields filled in
generationSettings.params = { ...modelDefaults(generationSettings.model).params, ...generationSettings.params };

// each model keeps the settings it was last used with while another model is picked
const savedModelSettings = await persisted('model-settings.json', { byModel: {} as Record<string, ModelSettings> });

export function switchModel(model: string) {
    if (model === generationSettings.model) return;
    savedModelSettings.byModel[generationSettings.model] = {
        params: $state.snapshot(generationSettings.params),
        ucPreset: generationSettings.ucPreset,
    };
    const next = savedModelSettings.byModel[model] ?? modelDefaults(model);
    Object.assign(generationSettings, { model, params: { ...modelDefaults(model).params, ...next.params }, ucPreset: next.ucPreset });
}

// the settings another model would generate with, for the prompt generator's previews
export function modelSettingsFor(model: string): ModelSettings {
    if (model === generationSettings.model) return { params: generationSettings.params, ucPreset: generationSettings.ucPreset };
    return savedModelSettings.byModel[model] ?? modelDefaults(model);
}

export const prompt = await persisted('prompt.json', { text: '' });
