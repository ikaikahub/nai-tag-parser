import { describe, expect, test } from 'vitest';
import { animaModel } from '$lib/comfy';

describe('Anima finetunes', () => {
  test('a known finetune gets its own defaults over Base', () => {
    expect(animaModel('RealCosplay&Anima01.safetensors')).toMatchObject({ family: 'anima-base', steps: 30, cfg: 4.5, asTyped: false });
    expect(animaModel('Anima_UltraReal_finetune_v3.safetensors')).toMatchObject({ steps: 30, cfg: 4, quality: '', asTyped: true });
  });

  test('any other file keeps its family defaults and has no notes', () => {
    const merge = animaModel('my-anima-merge.safetensors');
    expect(merge).toMatchObject({ family: 'anima-base', sampler: 'er_sde', asTyped: false });
    expect(merge?.guide).toBeUndefined();
  });
});
