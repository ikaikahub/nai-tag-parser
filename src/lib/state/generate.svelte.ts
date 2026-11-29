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
    easyCache: EasyCacheSettings;
};

// ComfyUI's EasyCache reuses a step's result when the model's output barely changed, which only happens with
// enough steps, so it's off by default and kept per model like the rest
export type EasyCacheSettings = { enabled: boolean; reuseThreshold: number; startPercent: number; endPercent: number };

const EASY_CACHE_DEFAULTS: EasyCacheSettings = { enabled: false, reuseThreshold: 0.2, startPercent: 0.15, endPercent: 0.95 };

type ModelSettings = { params: GenerationParams; ucPreset: string };

// the LoRA file picked for an Anima model, '' for none
type LoraChoice = { lora: string; loraStrength: number };

const NO_LORA: LoraChoice = { lora: '', loraStrength: 1 };

// what a model starts with the first time it's picked, a Turbo LoRA makes any Anima model run like Turbo
function modelDefaults(model: string, lora = ''): ModelSettings {
    const anima = animaModel(model);
    if (anima) {
        const turbo = /turbo/i.test(lora);
        return {
            params: {
                steps: turbo ? 8 : anima.steps,
                scale: turbo ? 1 : anima.cfg,
                seed: null,
                // the Turbo LoRA's creator finds er_sde too noisy with it and suggests plain euler
                sampler: turbo ? 'euler' : 'er_sde',
                cfg_rescale: 0,
                scheduler: 'simple',
                easyCache: { ...EASY_CACHE_DEFAULTS },
            },
            ucPreset: 'recommended',
        };
    }
    return {
        params: {
            steps: 23,
            scale: 7,
            seed: null,
            sampler: 'k_euler_ancestral',
            cfg_rescale: 0,
            scheduler: 'simple',
            easyCache: { ...EASY_CACHE_DEFAULTS },
        },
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
    ...NO_LORA,
});

// settings saved before a field existed, like the scheduler or EasyCache, get it filled in from the defaults
export const withDefaultParams = (model: string, params: Partial<GenerationParams>): GenerationParams => ({
    ...modelDefaults(model).params,
    ...params,
});

generationSettings.params = withDefaultParams(generationSettings.model, generationSettings.params);

// settings are kept per model and LoRA together, so the Turbo LoRA on Aesthetic remembers its own steps and CFG.
// each model also remembers which LoRA it had
const savedModelSettings = await persisted('model-settings.json', {
    byModel: {} as Record<string, ModelSettings>,
    loraByModel: {} as Record<string, LoraChoice>,
});

const settingsKey = (model: string, lora: string) => (lora ? `${model}|${lora}` : model);

function saveCurrent() {
    savedModelSettings.byModel[settingsKey(generationSettings.model, generationSettings.lora)] = {
        params: $state.snapshot(generationSettings.params),
        ucPreset: generationSettings.ucPreset,
    };
    savedModelSettings.loraByModel[generationSettings.model] = { lora: generationSettings.lora, loraStrength: generationSettings.loraStrength };
}

function load(model: string, lora: LoraChoice) {
    const defaults = modelDefaults(model, lora.lora);
    const saved = savedModelSettings.byModel[settingsKey(model, lora.lora)] ?? defaults;
    Object.assign(generationSettings, { model, ...lora, params: { ...defaults.params, ...saved.params }, ucPreset: saved.ucPreset });
}

export function switchModel(model: string) {
    if (model === generationSettings.model) return;
    saveCurrent();
    // NovelAI models have no LoRAs
    load(model, animaModel(model) ? (savedModelSettings.loraByModel[model] ?? NO_LORA) : NO_LORA);
}

export function switchLora(lora: string) {
    if (lora === generationSettings.lora) return;
    saveCurrent();
    load(generationSettings.model, { lora, loraStrength: generationSettings.loraStrength });
}

// back to what the model and LoRA start with, the seed is kept since it's picked per image rather than per model
export function resetParams() {
    const { params } = modelDefaults(generationSettings.model, generationSettings.lora);
    generationSettings.params = { ...params, seed: generationSettings.params.seed };
}

// the settings another model would generate with, for the prompt generator's previews
export function modelSettingsFor(model: string): ModelSettings & LoraChoice {
    if (model === generationSettings.model) {
        const { params, ucPreset, lora, loraStrength } = generationSettings;
        return { params, ucPreset, lora, loraStrength };
    }
    const lora = animaModel(model) ? (savedModelSettings.loraByModel[model] ?? NO_LORA) : NO_LORA;
    const defaults = modelDefaults(model, lora.lora);
    const saved = savedModelSettings.byModel[settingsKey(model, lora.lora)] ?? defaults;
    return { ...saved, params: { ...defaults.params, ...saved.params }, ...lora };
}

export const prompt = await persisted('prompt.json', { text: '' });
