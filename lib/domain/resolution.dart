import 'dart:math';

enum OrientationMode { landscape, portrait, square }

class ImageSize {
  final int width;
  final int height;

  const ImageSize({required this.width, required this.height});

  int get pixels => width * height;
  double get megapixels => pixels / 1000000.0;

  factory ImageSize.fromJson(Map<String, dynamic> json) => ImageSize(
        width: (json['width'] as num?)?.toInt() ?? 832,
        height: (json['height'] as num?)?.toInt() ?? 1216,
      );

  Map<String, dynamic> toJson() => {'width': width, 'height': height};

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is ImageSize && other.width == width && other.height == height;

  @override
  int get hashCode => Object.hash(width, height);

  @override
  String toString() => '$width×$height';
}

class AspectRatioSpec {
  final int width;
  final int height;

  const AspectRatioSpec(this.width, this.height)
      : assert(width > 0),
        assert(height > 0);

  double get value => width / height;

  String format() => '$width:$height';

  AspectRatioSpec simplified() {
    final d = _gcd(width, height);
    return AspectRatioSpec(width ~/ d, height ~/ d);
  }

  AspectRatioSpec oriented(OrientationMode orientation) {
    switch (orientation) {
      case OrientationMode.square:
        return const AspectRatioSpec(1, 1);
      case OrientationMode.landscape:
        return width >= height ? this : AspectRatioSpec(height, width);
      case OrientationMode.portrait:
        return height >= width ? this : AspectRatioSpec(height, width);
    }
  }

  static AspectRatioSpec? parse(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return null;

    final colonMatch = RegExp(r'^(\d+)\s*[:/xX×]\s*(\d+)$').firstMatch(trimmed);
    if (colonMatch != null) {
      final w = int.tryParse(colonMatch.group(1)!);
      final h = int.tryParse(colonMatch.group(2)!);
      if (w != null && h != null && w > 0 && h > 0) {
        return AspectRatioSpec(w, h).simplified();
      }
      return null;
    }

    final decimal = double.tryParse(trimmed);
    if (decimal != null && decimal > 0.05 && decimal < 20) {
      final w = max(1, (decimal * 100).round());
      return AspectRatioSpec(w, 100).simplified();
    }
    return null;
  }

  /// Finds a clean human-friendly ratio for standard pixel dimensions when possible.
  static AspectRatioSpec fromSize(ImageSize size) {
    final exact = AspectRatioSpec(size.width, size.height).simplified();
    if (exact.width <= 9 && exact.height <= 9) return exact;

    const common = [
      AspectRatioSpec(1, 1),
      AspectRatioSpec(2, 3),
      AspectRatioSpec(3, 2),
      AspectRatioSpec(3, 4),
      AspectRatioSpec(4, 3),
      AspectRatioSpec(4, 5),
      AspectRatioSpec(5, 4),
      AspectRatioSpec(9, 16),
      AspectRatioSpec(16, 9),
      AspectRatioSpec(9, 21),
      AspectRatioSpec(21, 9),
    ];
    final target = size.width / size.height;
    AspectRatioSpec? best;
    var bestError = double.infinity;
    for (final candidate in common) {
      final err = (candidate.value - target).abs() / target;
      if (err < 0.04 && err < bestError) {
        bestError = err;
        best = candidate;
      }
    }
    return best ?? exact;
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is AspectRatioSpec && other.width == width && other.height == height;

  @override
  int get hashCode => Object.hash(width, height);
}

int _gcd(int a, int b) {
  var x = a.abs();
  var y = b.abs();
  while (y != 0) {
    final t = x % y;
    x = y;
    y = t;
  }
  return x == 0 ? 1 : x;
}

const double minResolutionMegapixels = 0.25;
const double maxResolutionMegapixels = 2.25;

int snapDimension64(double raw) => max(64, (raw / 64).round() * 64);

OrientationMode orientationOf(ImageSize size) {
  if (size.width == size.height) return OrientationMode.square;
  return size.width > size.height ? OrientationMode.landscape : OrientationMode.portrait;
}

AspectRatioSpec resolveAspectForOrientation({
  required AspectRatioSpec nonSquareRatio,
  required OrientationMode orientation,
}) {
  if (orientation == OrientationMode.square) return const AspectRatioSpec(1, 1);
  final base = nonSquareRatio.width == nonSquareRatio.height
      ? const AspectRatioSpec(2, 3)
      : nonSquareRatio;
  return base.oriented(orientation);
}

ImageSize sizeFromSlider({
  required double megapixels,
  required AspectRatioSpec ratio,
  required OrientationMode orientation,
}) {
  final effective = ratio.oriented(orientation);
  final clampedMp = megapixels.clamp(minResolutionMegapixels, maxResolutionMegapixels);
  final pixels = clampedMp * 1000000.0;
  final rawWidth = sqrt(pixels * (effective.width / effective.height));
  final rawHeight = sqrt(pixels * (effective.height / effective.width));
  return ImageSize(
    width: snapDimension64(rawWidth),
    height: snapDimension64(rawHeight),
  );
}

int maxSamples(int width, int height, {required bool isComfy}) {
  if (isComfy) return 8;
  return width * height <= 409600 ? 6 : 4;
}

class AccountUsage {
  final int accountTier;
  final bool active;
  final int fixedAnlas;
  final int purchasedAnlas;
  final double opusPercentage;

  const AccountUsage({
    required this.accountTier,
    required this.active,
    required this.fixedAnlas,
    required this.purchasedAnlas,
    required this.opusPercentage,
  });

  int get totalAnlas => fixedAnlas + purchasedAnlas;

  factory AccountUsage.fromNovelAiJson(Map<String, dynamic> sub) {
    final steps = sub['trainingStepsLeft'] as Map<String, dynamic>? ?? const {};
    final usage = sub['usage'] as Map<String, dynamic>? ?? const {};
    return AccountUsage(
      accountTier: (sub['tier'] as num?)?.toInt() ?? 0,
      active: sub['active'] as bool? ?? false,
      fixedAnlas: (steps['fixedTrainingStepsLeft'] as num?)?.toInt() ?? 0,
      purchasedAnlas: (steps['purchasedTrainingSteps'] as num?)?.toInt() ?? 0,
      opusPercentage: (usage['percent'] as num?)?.toDouble() ?? 0,
    );
  }
}

/// NovelAI Anlas cost per generation; returns `null` when dimensions/steps exceed the 140 Anlas cap.
int? anlasCost({
  required String model,
  required int width,
  required int height,
  required int steps,
  required int samples,
  required AccountUsage? account,
}) {
  final pixels = width * height;
  final isV5 = model.startsWith('nai-diffusion-5');
  final stepFactor = model == 'nai-diffusion-5-full-medium' ? 1 / 1.06521739 : 1.0;

  var perImage =
      (2.951823174884865e-6 * pixels + 5.753298233447344e-7 * pixels * steps * stepFactor).ceil().toDouble();
  if (isV5) perImage *= 1.5;
  final rounded = max(perImage.ceil(), 2);
  if (rounded > 140) return null;

  final opusFree = pixels <= 1048576 &&
      steps <= 28 &&
      account != null &&
      account.accountTier >= 3 &&
      account.active &&
      !(isV5 && account.opusPercentage <= 0);

  return rounded * (samples - (opusFree ? 1 : 0));
}
