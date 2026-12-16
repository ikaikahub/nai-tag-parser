import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../domain/comfy_models.dart';
import '../../domain/resolution.dart';
import '../shared/app_providers.dart';

class ResolutionPicker extends ConsumerStatefulWidget {
  const ResolutionPicker({super.key});

  @override
  ConsumerState<ResolutionPicker> createState() => _ResolutionPickerState();
}

class _ResolutionPickerState extends ConsumerState<ResolutionPicker> {
  late AspectRatioSpec _ratio;
  late AspectRatioSpec _nonSquareRatio;
  late OrientationMode _orientation;
  late double _megapixels;
  late final TextEditingController _ratioController;
  final FocusNode _ratioFocusNode = FocusNode();
  ImageSize? _lastSyncedSize;

  @override
  void initState() {
    super.initState();
    final initial = ref.read(generationSettingsProvider).size;
    _nonSquareRatio = const AspectRatioSpec(2, 3);
    _syncFromSize(initial, initController: true);
  }

  void _syncFromSize(ImageSize size, {bool initController = false}) {
    _lastSyncedSize = size;
    _orientation = orientationOf(size);
    _ratio = AspectRatioSpec.fromSize(size);
    if (_ratio.width != _ratio.height) _nonSquareRatio = _ratio;
    _megapixels = size.megapixels.clamp(minResolutionMegapixels, maxResolutionMegapixels);
    final ratioText = _ratio.format();
    if (initController) {
      _ratioController = TextEditingController(text: ratioText);
    } else if (_ratioController.text != ratioText) {
      _ratioController.text = ratioText;
    }
  }

  @override
  void dispose() {
    _ratioFocusNode.dispose();
    _ratioController.dispose();
    super.dispose();
  }

  void _apply({
    double? megapixels,
    AspectRatioSpec? ratio,
    OrientationMode? orientation,
  }) {
    final nextMp = megapixels ?? _megapixels;
    final nextOrientation = orientation ?? _orientation;

    late final AspectRatioSpec nextRatio;
    if (ratio != null) {
      if (ratio.width != ratio.height) _nonSquareRatio = ratio;
      nextRatio = ratio.oriented(nextOrientation);
    } else if (orientation != null) {
      nextRatio = resolveAspectForOrientation(
        nonSquareRatio: _nonSquareRatio,
        orientation: nextOrientation,
      );
    } else {
      nextRatio = _ratio;
    }

    final nextSize = sizeFromSlider(
      megapixels: nextMp,
      ratio: nextRatio,
      orientation: nextOrientation,
    );

    setState(() {
      _megapixels = nextMp;
      _orientation = nextOrientation;
      _ratio = nextRatio;
      _lastSyncedSize = nextSize;
      final formatted = nextRatio.format();
      if (_ratioController.text != formatted) {
        _ratioController.text = formatted;
      }
    });
    ref.read(generationSettingsProvider.notifier).setSize(nextSize);
  }

  void _commitRatioText() {
    final parsed = AspectRatioSpec.parse(_ratioController.text);
    if (parsed == null) {
      _ratioController.text = _ratio.format();
      return;
    }
    final inferred = parsed.width == parsed.height
        ? OrientationMode.square
        : parsed.width > parsed.height
            ? OrientationMode.landscape
            : OrientationMode.portrait;
    _apply(ratio: parsed, orientation: inferred);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final gen = ref.watch(generationSettingsProvider);
    final genNotifier = ref.read(generationSettingsProvider.notifier);

    if (_lastSyncedSize != gen.size) {
      _syncFromSize(gen.size);
    }

    final isComfy = comfyModel(gen.model) != null;
    final sampleMax = maxSamples(gen.size.width, gen.size.height, isComfy: isComfy);

    const orientations = [
      (mode: OrientationMode.landscape, label: 'H'),
      (mode: OrientationMode.portrait, label: 'V'),
      (mode: OrientationMode.square, label: 'S'),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Top row: Resolution label + pixel readout on left; clean inline aspect ratio directly above H V S on right.
        Row(
          children: [
            const FieldLabel('Resolution'),
            SizedBox(width: tokens.spaceSm),
            Expanded(
              child: Text(
                '${gen.size.width} × ${gen.size.height}',
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 13,
                  color: theme.colorScheme.onSurfaceVariant,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ),
            SizedBox(width: tokens.spaceXs),
            SizedBox(
              width: 64,
              height: 26,
              child: TextField(
                controller: _ratioController,
                focusNode: _ratioFocusNode,
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontSize: 13,
                  color: theme.colorScheme.onSurfaceVariant,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
                decoration: const InputDecoration(
                  filled: false,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  constraints: BoxConstraints(minHeight: 26, maxHeight: 26),
                  contentPadding: EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                  hintText: '2:3',
                ),
                onSubmitted: (_) => _commitRatioText(),
                onTapOutside: (_) {
                  if (_ratioFocusNode.hasFocus) {
                    _ratioFocusNode.unfocus();
                    _commitRatioText();
                  }
                },
              ),
            ),
          ],
        ),
        SizedBox(height: tokens.spaceXs),
        // Bottom row: smooth megapixel slider on left, compact H V S buttons on right.
        Row(
          children: [
            Expanded(
              child: SliderTheme(
                data: theme.sliderTheme.copyWith(padding: EdgeInsets.zero),
                child: Slider(
                  value: _megapixels.clamp(minResolutionMegapixels, maxResolutionMegapixels),
                  min: minResolutionMegapixels,
                  max: maxResolutionMegapixels,
                  divisions: 40,
                  onChanged: (mp) => _apply(megapixels: mp),
                ),
              ),
            ),
            SizedBox(width: tokens.spaceSm),
            for (var i = 0; i < orientations.length; i++) ...[
              if (i > 0) SizedBox(width: tokens.spaceXs),
              _OrientationButton(
                label: orientations[i].label,
                selected: _orientation == orientations[i].mode,
                onTap: () => _apply(orientation: orientations[i].mode),
              ),
            ],
          ],
        ),
        SizedBox(height: tokens.spaceSm),
        SliderField(
          label: 'Number of images',
          value: gen.samples.toDouble().clamp(1, sampleMax.toDouble()),
          min: 1,
          max: sampleMax.toDouble(),
          step: 1,
          onChanged: (val) => genNotifier.update((s) => s.copyWith(samples: val.round())),
        ),
      ],
    );
  }
}

class _OrientationButton extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _OrientationButton({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(tokens.radiusMd),
      child: Container(
        width: tokens.controlHeight,
        height: tokens.controlHeight,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? theme.colorScheme.primary : theme.colorScheme.surfaceContainerLowest,
          borderRadius: BorderRadius.circular(tokens.radiusMd),
          border: Border.all(
            color: selected ? theme.colorScheme.primary : theme.colorScheme.outlineVariant,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: selected ? theme.colorScheme.onPrimary : theme.colorScheme.onSurface,
          ),
        ),
      ),
    );
  }
}
