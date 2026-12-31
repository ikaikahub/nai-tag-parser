import { describe, expect, test } from 'vitest';
import {
  addLoras,
  ANIMA_WORKFLOW,
  animaModel,
  applySettings,
  comfyModel,
  comfyModelChoices,
  findNodes,
  QWEN_IMAGE_21_WORKFLOW,
  resolveQwen21Components,
  withBaseImage,
  withQwenReferenceImage,
  withReferenceImage,
  workflowText,
} from '$lib/comfy';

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

describe('Qwen-Image 2.1 Omni', () => {
  const file = 'qwen-image-2.1-omni-v0.2-INT8-ConvRot-comfy.safetensors';

  test('recognizes Qwen-Image 2.1 Omni checkpoints with natural-language defaults and guide', () => {
    const model = comfyModel(file);
    expect(model).toMatchObject({
      architecture: 'qwen-image-2.1',
      family: 'qwen-image-2.1',
      label: 'Qwen-Image 2.1 Omni v0.2 (INT8-ConvRot)',
      steps: 35,
      cfg: 5,
      sampler: 'er_sde',
      scheduler: 'simple',
      quality: '',
      negative: '',
      asTyped: true,
    });
    expect(model?.guide?.link).toContain('Qwen-Image-2.1-Uncensored-Omni-Quantized');
  });

  test('lists both Anima and Qwen-Image 2.1 models in ComfyUI choices', () => {
    const choices = comfyModelChoices(['anima-base-v1.0.safetensors', file, 'unrelated-flux.safetensors']);
    expect(choices).toEqual([
      { value: 'anima-base', label: 'Anima Base v1.0' },
      { value: file, label: 'Qwen-Image 2.1 Omni v0.2 (INT8-ConvRot)' },
    ]);
  });

  test('applies settings, LoRAs, component resolution, and reference images to the Qwen-Image 2.1 workflow', () => {
    const nodes = findNodes(QWEN_IMAGE_21_WORKFLOW);
    const applied = applySettings(
      QWEN_IMAGE_21_WORKFLOW,
      nodes,
      {
        model: file,
        seed: 42,
        seedControl: 'fixed',
        steps: 8,
        cfg: 1,
        sampler: 'er_sde',
        scheduler: 'simple',
        denoise: 1,
        size: { width: 768, height: 1152 },
        batchSize: 1,
      },
      { positive: 'A portrait in soft morning light.', negative: '' },
    );
    expect(workflowText(applied, nodes)).toEqual({ positive: 'A portrait in soft morning light.', negative: '' });
    expect(applied['13'].inputs).toMatchObject({ width: 768, height: 1152 });
    expect(applied['9'].inputs).toMatchObject({ width: 768, height: 1152, batch_size: 1 });

    const withLora = addLoras(applied, nodes, [{ file: 'chatrlabs-omni-turbo-v0.2-8step-fp32.safetensors', strength: 1 }]);
    expect(withLora.lora0.inputs).toMatchObject({ model: ['10', 0], lora_name: 'chatrlabs-omni-turbo-v0.2-8step-fp32.safetensors' });
    expect(withLora['12'].inputs.model).toEqual(['lora0', 0]);
    expect(withLora['14'].inputs.model).toEqual(['13', 0]);

    const resolved = resolveQwen21Components(withLora, {
      textEncoders: ['qwen_3_06b_base.safetensors', 'qwen3vl_8b_int8_convrot.safetensors'],
      vaes: ['qwen_image_vae.safetensors', 'qwen_image_2.1_vae_bf16.safetensors'],
    });
    expect(resolved['3'].inputs.clip_name).toBe('qwen3vl_8b_int8_convrot.safetensors');
    expect(resolved['4'].inputs.vae_name).toBe('qwen_image_2.1_vae_bf16.safetensors');

    const withRef = withQwenReferenceImage(resolved, nodes, 'reference-edit.png');
    expect(withRef['5'].inputs).toMatchObject({ vae: ['4', 0], 'images.image_1': ['referenceAlpha', 0] });
    expect(withRef.referenceImage.inputs).toEqual({ image: 'reference-edit.png' });
    expect(findNodes(withRef)).toEqual(nodes);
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
