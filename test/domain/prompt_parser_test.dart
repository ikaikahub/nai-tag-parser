import 'dart:math';

import 'package:bocchi_tagger/domain/prompt_parser.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('parsePrompt & buildPrompt', () {
    test('parses base, undesired, disabled, and character blocks', () {
      const source = '''
1girl, solo
/u lowres, //ignored
/c blue hair, girl
/u bad hands
/x sitting
''';
      final doc = parsePrompt(source);
      final built = buildPrompt(source);
      expect(built.base, '1girl, solo');
      expect(built.undesired, 'lowres,');
      expect(built.characters.length, 1);
      expect(built.characters.first.prompt, 'blue hair, girl\nsitting');
      expect(built.characters.first.undesired, 'bad hands');
      expect(doc.blocks.where((b) => b.character).length, 1);
    });

    test('preserves empty /c slots for character overlays', () {
      const source = 'scenery\n\n/c\n/x sitting';
      final doc = parsePrompt(source);
      final charBlocks = doc.blocks.where((b) => b.character).toList();
      expect(charBlocks.length, 1);
      expect(charBlocks.first.isEmptyCharacterSlot, isTrue);
      expect(charBlocks.first.startLine, 2);

      // Empty /c must not produce empty character entries when sent to NovelAI.
      const onlyEmptyChar = 'scenery\n\n/c';
      final built = buildPrompt(onlyEmptyChar);
      expect(built.characters, isEmpty);
    });

    test('distinguishes empty /c from filled /c', () {
      const source = '/c girl, red eyes\n/c\n/c boy, blue eyes';
      final doc = parsePrompt(source);
      final chars = doc.blocks.where((b) => b.character).toList();
      expect(chars.length, 3);
      expect(chars[0].isEmptyCharacterSlot, isFalse);
      expect(chars[1].isEmptyCharacterSlot, isTrue);
      expect(chars[2].isEmptyCharacterSlot, isFalse);
    });

    test('converts NovelAI emphasis and builds Anima prompt', () {
      final result = buildAnimaPrompt(
        '1girl, {smile}\n1.2::artist:foo::, rating:sensitive, dark bg\n\n/c bocchi, pink hair',
        'masterpiece, best quality',
        'worst quality',
        categories: {
          'bocchi': TagCategory.character,
          'pink hair': TagCategory.tag,
        },
      );
      expect(result.positive, contains('masterpiece, best quality'));
      expect(result.positive, contains('(smile:1.05)'));
      expect(result.positive, contains('(@foo:1.2)'));
      expect(result.positive, contains('sensitive'));
      expect(result.positive, contains('bocchi: pink hair'));
      expect(result.negative, 'worst quality');
    });

    test('getTagQuery finds active tag around cursor', () {
      const text = '1girl, {blue_h';
      final q = getTagQuery(text, text.length);
      expect(q, isNotNull);
      expect(q!.query, 'blue_h');
      expect(q.start, 8);
      expect(q.end, text.length);
    });

    test('stripLegacyLoraTags extracts loras and cleans commas', () {
      const text = '1girl, <lora:detail:0.65>, blue hair, <lora:style>';
      final res = stripLegacyLoraTags(text);
      expect(res.text, '1girl, blue hair');
      expect(res.loras.length, 2);
      expect(res.loras[0].name, 'detail');
      expect(res.loras[0].strength, 0.65);
      expect(res.loras[1].name, 'style');
      expect(res.loras[1].strength, 1.0);
    });

    test('shuffleTags shuffles only general Danbooru tags within same weight', () {
      const text = '1girl, tag_a, tag_b, tag_c';
      final shuffled = shuffleTags(
        text,
        {
          '1girl': TagCategory.tag,
          'tag a': TagCategory.tag,
          'tag b': TagCategory.tag,
          'tag c': TagCategory.tag,
        },
        random: Random(42),
      );
      expect(shuffled.startsWith('1girl, '), isTrue);
      expect(shuffled.split(', ')..sort(), equals(['1girl', 'tag_a', 'tag_b', 'tag_c']));
    });
  });
}
