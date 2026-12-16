import 'package:bocchi_tagger/domain/overlay_engine.dart';
import 'package:bocchi_tagger/domain/prompt_parser.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const bocchi = OverlayItem(
    id: 'id-bocchi',
    name: 'Bocchi',
    text: 'hitori gotou, pink hair, blue eyes',
    kind: OverlayKind.character,
    gender: Gender.female,
    lora: LoraChoice(file: 'bocchi.safetensors', strength: 0.8),
  );

  const ryo = OverlayItem(
    id: 'id-ryo',
    name: 'Ryo',
    text: 'ryo yamada, blue hair',
    kind: OverlayKind.character,
    gender: Gender.female,
  );

  const lighting = OverlayItem(
    id: 'id-lighting',
    name: 'Dramatic',
    text: 'dramatic lighting, rim light',
    kind: OverlayKind.tags,
    lora: LoraChoice(file: 'lighting.safetensors', strength: 0.5),
  );

  group('character overlay slot filling', () {
    test('fills an existing empty /c slot in-place', () {
      const prompt = 'scenery\n\n/c\n/x playing guitar';
      final updated = toggleCharacterOverlay(prompt, bocchi, [bocchi, ryo], true);
      expect(
        updated,
        'scenery\n\n/co Bocchi\n/c hitori gotou, pink hair, blue eyes\n/x playing guitar',
      );
    });

    test('fills the first empty /c when earlier /c already has tags', () {
      const prompt = '/c nijika, blonde hair\n\n/c\n\n/c';
      final updated = toggleCharacterOverlay(prompt, bocchi, [bocchi, ryo], true);
      expect(
        updated,
        '/c nijika, blonde hair\n\n/co Bocchi\n/c hitori gotou, pink hair, blue eyes\n\n/c',
      );

      final second = toggleCharacterOverlay(updated, ryo, [bocchi, ryo], true);
      expect(
        second,
        '/c nijika, blonde hair\n\n/co Bocchi\n/c hitori gotou, pink hair, blue eyes\n\n/co Ryo\n/c ryo yamada, blue hair',
      );
    });

    test('falls back to free /x slot in a template when no empty /c exists', () {
      const prompt = '/t Duo\n/x sitting\n/x standing /t';
      final updated = toggleCharacterOverlay(prompt, bocchi, [bocchi], true);
      expect(
        updated,
        '/t Duo\n/co Bocchi\n/c hitori gotou, pink hair, blue eyes\n/x sitting\n/x standing /t',
      );
    });

    test('appends new character block with /x when no empty /c or free /x exists', () {
      const prompt = '1girl, outdoors';
      final updated = toggleCharacterOverlay(prompt, bocchi, [bocchi], true);
      expect(
        updated,
        'outdoors\n\n/co Bocchi\n/c hitori gotou, pink hair, blue eyes\n/x ',
      );
    });

    test('expands character overlays with gender word and count tags', () {
      const prompt = 'outdoors\n\n/co Bocchi\n/c hitori gotou, pink hair\n/x sitting';
      final expanded = expandOverlays(prompt, [bocchi]);
      expect(
        expanded,
        '1girl, outdoors\n\n/c girl, hitori gotou, pink hair\n/x sitting',
      );
    });

    test('disabling character overlay keeps /x if it has tags or is in a template', () {
      const withTaggedExtras = 'outdoors\n\n/co Bocchi\n/c hitori gotou\n/x sitting';
      expect(toggleCharacterOverlay(withTaggedExtras, bocchi, [bocchi], false), 'outdoors\n\n/x sitting');

      const withEmptyExtras = 'outdoors\n\n/co Bocchi\n/c hitori gotou\n/x ';
      expect(toggleCharacterOverlay(withEmptyExtras, bocchi, [bocchi], false), 'outdoors');
    });
  });

  group('overlay LoRA resolution', () {
    test('combines manual LoRAs and active overlay LoRAs without mutating manual list', () {
      const manual = [LoraChoice(file: 'style.safetensors', strength: 0.7)];
      final effective = resolveEffectiveLoras(manual, [bocchi, lighting]);
      expect(effective, [
        const LoraChoice(file: 'style.safetensors', strength: 0.7),
        const LoraChoice(file: 'bocchi.safetensors', strength: 0.8),
        const LoraChoice(file: 'lighting.safetensors', strength: 0.5),
      ]);

      // Overlay strength overrides manual strength for the same file while active.
      const manualOverlap = [LoraChoice(file: 'bocchi.safetensors', strength: 1.0)];
      final overridden = resolveEffectiveLoras(manualOverlap, [bocchi]);
      expect(overridden, [const LoraChoice(file: 'bocchi.safetensors', strength: 0.8)]);
    });
  });
}
