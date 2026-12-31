import { describe, expect, test, vi } from 'vitest';

// the stores live in memory, so nothing touches the app's saved data
vi.mock('$lib/state/persisted.svelte', () => ({ persisted: async (_file: string, defaults: object) => structuredClone(defaults) }));

const { generationSettings, modelDefaults, setupFor, switchLoras, switchModel } = await import('$lib/state/generate.svelte');

const TURBO_LORA = { file: 'anima-turbo-lora.safetensors', strength: 1 };
const FINETUNES = ['Anima_UltraReal_finetune_v3.safetensors', 'RealCosplay&Anima01.safetensors'];

describe('the Turbo LoRA on a finetune', () => {
  test.each(FINETUNES)('%s starts with the same defaults as Anima Base', (finetune) => {
    expect(modelDefaults(finetune, [TURBO_LORA])).toEqual(modelDefaults('anima-base', [TURBO_LORA]));
  });

  test.each(FINETUNES)('picking it on %s swaps in the Turbo steps and CFG', (finetune) => {
    switchModel('anima-base');
    switchLoras([TURBO_LORA]);
    const onBase = { steps: generationSettings.params.steps, scale: generationSettings.params.scale };
    switchLoras([]);
    switchModel(finetune);
    switchLoras([TURBO_LORA]);
    expect({ steps: generationSettings.params.steps, scale: generationSettings.params.scale }).toEqual(onBase);
    expect(onBase).toEqual({ steps: 8, scale: 1 });
  });
});

test('switching between Anima models keeps the requested ID in generation and previews', () => {
    switchModel('anima-base');
    expect(setupFor('anima-turbo').model).toBe('anima-turbo');
    switchModel('anima-turbo');
    expect(generationSettings.model).toBe('anima-turbo');
    expect(setupFor(generationSettings.model).params.steps).toBe(8);
});

describe('Qwen-Image 2.1 Omni settings and Turbo LoRAs', () => {
  const OMNI = 'qwen-image-2.1-omni-v0.2-INT8-ConvRot-comfy.safetensors';
  const OMNI_8STEP = { file: 'chatrlabs-omni-turbo-v0.2-8step-fp32.safetensors', strength: 1 };
  const OMNI_4STEP = { file: 'chatrlabs-omni-turbo-v0.2-4step-fp32.safetensors', strength: 1 };

  test('uses Qwen-Image 2.1 defaults apart from Anima and swaps steps for 8-step and 4-step Turbo LoRAs', () => {
    switchModel('anima-base');
    switchLoras([TURBO_LORA]);
    switchModel(OMNI);
    expect(generationSettings.loras).toEqual([]);
    expect(generationSettings.params).toMatchObject({ steps: 35, scale: 5, sampler: 'er_sde', scheduler: 'simple' });
    expect(generationSettings.quality).toBe('none');
    expect(generationSettings.ucPreset).toBe('none');

    switchLoras([OMNI_8STEP]);
    expect(generationSettings.params).toMatchObject({ steps: 8, scale: 1, sampler: 'er_sde' });

    switchLoras([OMNI_4STEP]);
    expect(generationSettings.params).toMatchObject({ steps: 4, scale: 1, sampler: 'er_sde' });

    switchLoras([]);
    expect(generationSettings.params).toMatchObject({ steps: 35, scale: 5 });

    // switching back to Anima restores Anima's LoRA and settings
    switchModel('anima-base');
    expect(generationSettings.loras).toEqual([TURBO_LORA]);
    expect(generationSettings.params).toMatchObject({ steps: 8, scale: 1 });
  });
});
