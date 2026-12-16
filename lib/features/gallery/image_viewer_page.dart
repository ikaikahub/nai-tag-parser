import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/platform/platform_media.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../data/models/app_models.dart';
import '../shared/app_providers.dart';

class ImageViewerPage extends ConsumerStatefulWidget {
  final List<GalleryImageItem> initialItems;
  final int initialIndex;

  const ImageViewerPage({
    super.key,
    required this.initialItems,
    required this.initialIndex,
  });

  @override
  ConsumerState<ImageViewerPage> createState() => _ImageViewerPageState();
}

class _ImageViewerPageState extends ConsumerState<ImageViewerPage> {
  late final PageController _pageController;
  late int _currentIndex;
  bool _isZoomed = false;

  @override
  void initState() {
    super.initState();
    _currentIndex = widget.initialIndex.clamp(0, widget.initialItems.length - 1);
    _pageController = PageController(initialPage: _currentIndex);
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  GalleryImageItem? _currentItem(List<GalleryImageItem> liveItems) {
    final source = liveItems.isNotEmpty ? liveItems : widget.initialItems;
    if (source.isEmpty) return null;
    return source[_currentIndex.clamp(0, source.length - 1)];
  }

  Future<void> _restore(GalleryImageItem item, {required bool withSettings, required bool withSeed}) async {
    ref.read(promptProvider.notifier).setText(item.promptText);
    if (withSettings) {
      final details = await ref.read(repositoryProvider).getGenerationDetails(item.generationId);
      if (details != null) {
        ref.read(generationSettingsProvider.notifier).restoreFromRecord(
              details.record,
              withSeed: withSeed,
              imageSeed: item.seed,
            );
      }
    }
    if (!mounted) return;
    ref.read(activeTabIndexProvider.notifier).setTab(0);
    Navigator.of(context).pop();
    showAppSnackBar(
      context,
      withSeed ? 'Restored prompt, settings, and seed' : (withSettings ? 'Restored prompt & settings' : 'Restored prompt'),
    );
  }

  Future<void> _copy(GalleryImageItem item) async {
    final bytes = await ref.read(repositoryProvider).readImageBytes(item.relativePath);
    if (bytes == null || !mounted) return;
    final ok = await copyImageBytesToClipboard(bytes, item.relativePath.split('.').last);
    if (mounted) {
      showAppSnackBar(context, ok ? 'Copied image to clipboard' : 'Clipboard copy not supported here');
    }
  }

  Future<void> _save(GalleryImageItem item) async {
    final bytes = await ref.read(repositoryProvider).readImageBytes(item.relativePath);
    if (bytes == null || !mounted) return;
    final name = item.relativePath.split('/').last;
    final ok = await saveImageBytesToUserLocation(bytes, name);
    if (mounted && ok) showAppSnackBar(context, 'Saved $name');
  }

  Future<void> _delete(GalleryImageItem item) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AppDialog(
        title: 'Delete image',
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(ctx).colorScheme.error,
              foregroundColor: Theme.of(ctx).colorScheme.onError,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Delete'),
          ),
        ],
        child: const Text('Delete this image from disk and history?'),
      ),
    );
    if (confirm != true || !mounted) return;
    await ref.read(galleryProvider.notifier).deleteImages([item.id]);
    if (!mounted) return;
    final remaining = ref.read(galleryProvider).items;
    if (remaining.isEmpty) {
      Navigator.of(context).pop();
    } else if (_currentIndex >= remaining.length) {
      setState(() => _currentIndex = remaining.length - 1);
      _pageController.jumpToPage(_currentIndex);
    }
  }

  void _stepPage(int delta, int count) {
    final next = (_currentIndex + delta).clamp(0, count - 1);
    if (next == _currentIndex) return;
    _pageController.animateToPage(
      next,
      duration: const Duration(milliseconds: 180),
      curve: Curves.easeOut,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final repo = ref.watch(repositoryProvider);
    final liveItems = ref.watch(galleryProvider.select((s) => s.items));
    final items = liveItems.isNotEmpty ? liveItems : widget.initialItems;
    final current = _currentItem(liveItems);

    if (current == null) {
      return const Scaffold(body: Center(child: Text('No image')));
    }

    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.escape): () => Navigator.of(context).pop(),
        const SingleActivator(LogicalKeyboardKey.arrowLeft): () => _stepPage(-1, items.length),
        const SingleActivator(LogicalKeyboardKey.arrowRight): () => _stepPage(1, items.length),
      },
      child: Focus(
        autofocus: true,
        child: Scaffold(
          backgroundColor: Colors.black,
          appBar: AppBar(
            backgroundColor: Colors.black87,
            foregroundColor: Colors.white,
            title: Text(
              '${_currentIndex + 1} / ${items.length} · ${current.width}×${current.height} · seed ${current.seed}',
              style: theme.textTheme.bodyMedium?.copyWith(color: Colors.white),
            ),
            actions: [
              IconButton(
                tooltip: current.favourite ? 'Unfavourite' : 'Favourite',
                icon: Icon(
                  current.favourite ? Icons.favorite : Icons.favorite_border,
                  color: current.favourite ? theme.colorScheme.primary : Colors.white,
                ),
                onPressed: () => ref.read(galleryProvider.notifier).toggleFavourite(current),
              ),
              PopupMenuButton<String>(
                tooltip: 'Use prompt / settings',
                icon: const Icon(Icons.auto_fix_high, color: Colors.white),
                onSelected: (choice) {
                  if (choice == 'text') _restore(current, withSettings: false, withSeed: false);
                  if (choice == 'settings') _restore(current, withSettings: true, withSeed: false);
                  if (choice == 'seed') _restore(current, withSettings: true, withSeed: true);
                },
                itemBuilder: (_) => const [
                  PopupMenuItem(value: 'text', child: Text('Use prompt only')),
                  PopupMenuItem(value: 'settings', child: Text('Use prompt + settings')),
                  PopupMenuItem(value: 'seed', child: Text('Use prompt + settings + seed')),
                ],
              ),
              IconButton(
                tooltip: 'Copy image',
                icon: const Icon(Icons.copy),
                onPressed: () => _copy(current),
              ),
              IconButton(
                tooltip: 'Save image',
                icon: const Icon(Icons.save_alt),
                onPressed: () => _save(current),
              ),
              IconButton(
                tooltip: 'Delete image',
                icon: Icon(Icons.delete_outline, color: theme.colorScheme.error),
                onPressed: () => _delete(current),
              ),
            ],
          ),
          body: Stack(
            children: [
              PageView.builder(
                controller: _pageController,
                physics: _isZoomed ? const NeverScrollableScrollPhysics() : const PageScrollPhysics(),
                itemCount: items.length,
                onPageChanged: (idx) {
                  setState(() {
                    _currentIndex = idx;
                    _isZoomed = false;
                  });
                  if (idx >= items.length - 6) {
                    ref.read(galleryProvider.notifier).loadMore();
                  }
                },
                itemBuilder: (_, idx) {
                  final item = items[idx];
                  final provider = imageProviderForPath(repo, item.relativePath);
                  return _ZoomableSlide(
                    provider: provider,
                    onZoomChanged: (zoomed) {
                      if (zoomed != _isZoomed) setState(() => _isZoomed = zoomed);
                    },
                  );
                },
              ),
              Positioned(
                left: 12,
                right: 12,
                bottom: 12,
                child: IgnorePointer(
                  child: Center(
                    child: Container(
                      constraints: const BoxConstraints(maxWidth: 760),
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.72),
                        borderRadius: BorderRadius.circular(tokens.radiusMd),
                      ),
                      child: Text(
                        current.promptText.replaceAll('\n', ' '),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall?.copyWith(color: Colors.white70),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ZoomableSlide extends StatefulWidget {
  final ImageProvider? provider;
  final ValueChanged<bool> onZoomChanged;

  const _ZoomableSlide({required this.provider, required this.onZoomChanged});

  @override
  State<_ZoomableSlide> createState() => _ZoomableSlideState();
}

class _ZoomableSlideState extends State<_ZoomableSlide> {
  final TransformationController _controller = TransformationController();
  Offset? _doubleTapPos;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _handleDoubleTap() {
    final zoomed = _controller.value.getMaxScaleOnAxis() > 1.05;
    if (zoomed) {
      _controller.value = Matrix4.identity();
      widget.onZoomChanged(false);
    } else {
      final pos = _doubleTapPos ?? Offset.zero;
      const scale = 2.5;
      _controller.value = Matrix4.identity()
        ..translateByDouble(-pos.dx * (scale - 1), -pos.dy * (scale - 1), 0, 1)
        ..scaleByDouble(scale, scale, 1, 1);
      widget.onZoomChanged(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onDoubleTapDown: (d) => _doubleTapPos = d.localPosition,
      onDoubleTap: _handleDoubleTap,
      child: InteractiveViewer(
        transformationController: _controller,
        minScale: 1,
        maxScale: 10,
        onInteractionEnd: (_) {
          widget.onZoomChanged(_controller.value.getMaxScaleOnAxis() > 1.05);
        },
        child: Center(
          child: widget.provider != null
              ? Image(image: widget.provider!, fit: BoxFit.contain)
              : const Icon(Icons.broken_image_outlined, color: Colors.white54, size: 48),
        ),
      ),
    );
  }
}
