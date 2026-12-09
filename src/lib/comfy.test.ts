import { describe, expect, test } from 'vitest';
import { addLoras, ANIMA_WORKFLOW, animaModel, findNodes, withBaseImage, withReferenceImage } from '$lib/comfy';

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

describe('reference images', () => {
  const nodes = findNodes(ANIMA_WORKFLOW);

  test('Image2Image starts the sampler from the image, and the size and batch are still found', () => {
    const workflow = withBaseImage(ANIMA_WORKFLOW, nodes, 'reference-a.png', 0.6);
    const sampler = workflow[nodes.sampler].inputs;
    expect(sampler.denoise).toBe(0.6);
    expect(sampler.latent_image).toEqual(['baseLatentBatch', 0]);
    expect(workflow.baseImageScaled.inputs).toMatchObject({ width: 1024, height: 1024 });
    expect(findNodes(workflow)).toEqual(nodes);
  });

  test('Precise Reference goes between the LoRAs and the sampler', () => {
    const withLora = addLoras(ANIMA_WORKFLOW, nodes, [{ file: 'style.safetensors', strength: 1 }]);
    const workflow = withReferenceImage(withLora, nodes, { image: 'reference-b.png', ipAdapter: 'ip_adapter.safetensors', strength: 0.8 });
    expect(workflow[nodes.sampler].inputs.model).toEqual(['referenceApply', 0]);
    expect(workflow.referenceApply.inputs).toMatchObject({ model: ['lora0', 0], strength: 0.8 });
  });
});
