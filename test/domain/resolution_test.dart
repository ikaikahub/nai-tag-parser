import 'package:bocchi_tagger/domain/resolution.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Resolution & AspectRatioSpec', () {
    test('parses aspect ratios cleanly', () {
      expect(AspectRatioSpec.parse('2:3'), const AspectRatioSpec(2, 3));
      expect(AspectRatioSpec.parse('16/9'), const AspectRatioSpec(16, 9));
      expect(AspectRatioSpec.parse('4:4'), const AspectRatioSpec(1, 1));
      expect(AspectRatioSpec.parse('1.5'), const AspectRatioSpec(3, 2));
      expect(AspectRatioSpec.parse('abc'), isNull);
    });

    test('computes 64-snapped sizes across orientations', () {
      const ratio = AspectRatioSpec(2, 3);
      expect(
        sizeFromSlider(megapixels: 1.01, ratio: ratio, orientation: OrientationMode.portrait),
        const ImageSize(width: 832, height: 1216),
      );
      expect(
        sizeFromSlider(megapixels: 1.01, ratio: ratio, orientation: OrientationMode.landscape),
        const ImageSize(width: 1216, height: 832),
      );
      expect(
        sizeFromSlider(megapixels: 1.05, ratio: ratio, orientation: OrientationMode.square),
        const ImageSize(width: 1024, height: 1024),
      );
    });

    test('resolveAspectForOrientation transitions cleanly across 1:1, V, H, S', () {
      const remembered = AspectRatioSpec(9, 16);
      expect(
        resolveAspectForOrientation(nonSquareRatio: remembered, orientation: OrientationMode.square),
        const AspectRatioSpec(1, 1),
      );
      expect(
        resolveAspectForOrientation(nonSquareRatio: remembered, orientation: OrientationMode.portrait),
        const AspectRatioSpec(9, 16),
      );
      expect(
        resolveAspectForOrientation(nonSquareRatio: remembered, orientation: OrientationMode.landscape),
        const AspectRatioSpec(16, 9),
      );
      expect(
        resolveAspectForOrientation(
          nonSquareRatio: const AspectRatioSpec(1, 1),
          orientation: OrientationMode.portrait,
        ),
        const AspectRatioSpec(2, 3),
      );
    });

    test('computes Anlas cost accurately including Opus free tier', () {
      const opus = AccountUsage(
        accountTier: 3,
        active: true,
        fixedAnlas: 10000,
        purchasedAnlas: 0,
        opusPercentage: 100,
      );
      expect(
        anlasCost(
          model: 'nai-diffusion-5-full',
          width: 832,
          height: 1216,
          steps: 28,
          samples: 1,
          account: opus,
        ),
        0,
      );
      expect(
        anlasCost(
          model: 'nai-diffusion-5-full',
          width: 832,
          height: 1216,
          steps: 28,
          samples: 2,
          account: opus,
        ),
        greaterThan(0),
      );
    });
  });
}
