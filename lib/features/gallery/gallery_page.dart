import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/platform/platform_media.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_select.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../data/models/app_models.dart';
import '../../domain/tags.dart';
import '../shared/app_providers.dart';
import 'image_viewer_page.dart';

class GalleryPage extends ConsumerStatefulWidget {
  const GalleryPage({super.key});

  @override
  ConsumerState<GalleryPage> createState() => _GalleryPageState();
}

class _GalleryPageState extends ConsumerState<GalleryPage> {
  final TextEditingController _includeController = TextEditingController();
  final TextEditingController _excludeController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  Timer? _debounce;
  bool _favouritesOnly = false;
  bool _initialized = false;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    Future.microtask(() {
      if (!_initialized) {
        _initialized = true;
        ref.read(galleryProvider.notifier).reload();
      }
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _includeController.dispose();
    _excludeController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >= _scrollController.position.maxScrollExtent - 320) {
      ref.read(galleryProvider.notifier).loadMore();
    }
  }

  void _scheduleFilterUpdate() {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 200), _applyFilterNow);
  }

  void _applyFilterNow() {
    final include = parseTags(_includeController.text).map(tagKey).where((s) => s.isNotEmpty).toList();
    final exclude = parseTags(_excludeController.text).map(tagKey).where((s) => s.isNotEmpty).toList();
    ref.read(galleryProvider.notifier).setFilter(
          ImageFilter(favourites: _favouritesOnly, include: include, exclude: exclude),
        );
  }

  Future<void> _generateMoreSelected() async {
    final gallery = ref.read(galleryProvider);
    final selected = gallery.items.where((i) => gallery.selectedIds.contains(i.id)).toList();
    if (selected.isEmpty) return;

    final repo = ref.read(repositoryProvider);
    final jobs = ref.read(generationJobsProvider.notifier);
    showAppSnackBar(context, 'Queued ${selected.length} variation${selected.length == 1 ? '' : 's'}');
    ref.read(galleryProvider.notifier).clearSelection();

    for (final item in selected) {
      final details = await repo.getGenerationDetails(item.generationId);
      if (details == null) continue;
      await jobs.generate(
        promptOverride: details.promptText,
        sizeOverride: details.size,
        samplesOverride: 1,
        groupId: item.entryId,
      );
    }
  }

  Future<void> _deleteSelected() async {
    final ids = ref.read(galleryProvider).selectedIds.toList();
    if (ids.isEmpty) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AppDialog(
        title: 'Delete ${ids.length} image${ids.length == 1 ? '' : 's'}',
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
        child: const Text('Selected images will be permanently removed from disk and history.'),
      ),
    );
    if (confirmed == true) {
      await ref.read(galleryProvider.notifier).deleteImages(ids);
    }
  }

  void _openViewer(List<GalleryImageItem> items, int index) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ImageViewerPage(initialItems: items, initialIndex: index),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final gallery = ref.watch(galleryProvider);
    final notifier = ref.read(galleryProvider.notifier);
    final repo = ref.watch(repositoryProvider);
    final tabIdx = ref.watch(activeTabIndexProvider);

    if (tabIdx == 1 && gallery.dirty && !gallery.loading) {
      Future.microtask(notifier.reload);
    }

    final selecting = gallery.selectedIds.isNotEmpty;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Filter & Sort toolbar
        Container(
          padding: EdgeInsets.all(tokens.spaceSm),
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerLow,
            border: Border(bottom: BorderSide(color: theme.colorScheme.outlineVariant)),
          ),
          child: Wrap(
            spacing: tokens.spaceSm,
            runSpacing: tokens.spaceSm,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              SizedBox(
                width: 200,
                child: TextField(
                  controller: _includeController,
                  decoration: const InputDecoration(
                    hintText: 'Include tags…',
                    prefixIcon: Icon(Icons.search, size: 16),
                  ),
                  onChanged: (_) => _scheduleFilterUpdate(),
                ),
              ),
              SizedBox(
                width: 180,
                child: TextField(
                  controller: _excludeController,
                  decoration: const InputDecoration(
                    hintText: 'Exclude tags…',
                    prefixIcon: Icon(Icons.block, size: 15),
                  ),
                  onChanged: (_) => _scheduleFilterUpdate(),
                ),
              ),
              FilterChip(
                label: const Text('Favourites'),
                avatar: Icon(
                  _favouritesOnly ? Icons.favorite : Icons.favorite_border,
                  size: 15,
                  color: _favouritesOnly ? theme.colorScheme.primary : null,
                ),
                selected: _favouritesOnly,
                onSelected: (val) {
                  setState(() => _favouritesOnly = val);
                  _applyFilterNow();
                },
              ),
              AppSelect<GallerySort>(
                expand: false,
                value: gallery.sort,
                selectedLabelOverride: 'Sort: ${gallery.sort.label}',
                options: [
                  for (final s in GallerySort.values) AppSelectOption(value: s, label: s.label),
                ],
                onChanged: notifier.setSort,
              ),
              IconButton.outlined(
                tooltip: gallery.descending ? 'Descending' : 'Ascending',
                icon: Icon(gallery.descending ? Icons.arrow_downward : Icons.arrow_upward, size: 16),
                onPressed: () => notifier.setSort(gallery.sort),
              ),
              IconButton.outlined(
                tooltip: gallery.tableView ? 'Grid view' : 'Table view',
                icon: Icon(gallery.tableView ? Icons.grid_view : Icons.table_rows_outlined, size: 16),
                onPressed: notifier.toggleTableView,
              ),
              if (selecting) ...[
                Chip(label: Text('${gallery.selectedIds.length} selected')),
                OutlinedButton(
                  onPressed: notifier.selectAllLoaded,
                  child: const Text('Select loaded'),
                ),
                FilledButton.tonalIcon(
                  onPressed: _generateMoreSelected,
                  icon: const Icon(Icons.auto_awesome, size: 15),
                  label: const Text('Generate more'),
                ),
                OutlinedButton.icon(
                  onPressed: _deleteSelected,
                  icon: Icon(Icons.delete_outline, size: 15, color: theme.colorScheme.error),
                  label: Text('Delete', style: TextStyle(color: theme.colorScheme.error)),
                ),
                TextButton(
                  onPressed: notifier.clearSelection,
                  child: const Text('Clear'),
                ),
              ],
            ],
          ),
        ),

        Expanded(
          child: gallery.items.isEmpty
              ? Center(
                  child: gallery.loading
                      ? const CircularProgressIndicator()
                      : Text(
                          'No matching images',
                          style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                        ),
                )
              : gallery.tableView
                  ? ListView.separated(
                      controller: _scrollController,
                      padding: EdgeInsets.all(tokens.spaceSm),
                      itemCount: gallery.items.length,
                      separatorBuilder: (_, _) => const Divider(height: 1),
                      itemBuilder: (_, idx) {
                        final item = gallery.items[idx];
                        final selected = gallery.selectedIds.contains(item.id);
                        final provider = imageProviderForPath(repo, item.relativePath, cacheWidth: 160);
                        return ListTile(
                          dense: true,
                          selected: selected,
                          leading: SizedBox(
                            width: 44,
                            height: 44,
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(tokens.radiusSm),
                              child: provider != null
                                  ? Image(image: provider, fit: BoxFit.cover)
                                  : const Icon(Icons.image_outlined),
                            ),
                          ),
                          title: Text(
                            item.promptText.replaceAll('\n', ' '),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.bodySmall,
                          ),
                          subtitle: Text(
                            '${item.width}×${item.height} · seed ${item.seed} · ${item.tagCount} tags',
                            style: theme.textTheme.labelSmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                          ),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                icon: Icon(
                                  item.favourite ? Icons.favorite : Icons.favorite_border,
                                  size: 16,
                                  color: item.favourite ? theme.colorScheme.primary : null,
                                ),
                                onPressed: () => notifier.toggleFavourite(item),
                              ),
                              Checkbox(
                                value: selected,
                                onChanged: (_) => notifier.toggleSelect(item.id),
                              ),
                            ],
                          ),
                          onTap: () => selecting ? notifier.toggleSelect(item.id) : _openViewer(gallery.items, idx),
                          onLongPress: () => notifier.toggleSelect(item.id),
                        );
                      },
                    )
                  : LayoutBuilder(
                      builder: (context, constraints) {
                        final columns = (constraints.maxWidth / 190).floor().clamp(2, 8);
                        return GridView.builder(
                          controller: _scrollController,
                          padding: EdgeInsets.all(tokens.spaceSm),
                          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: columns,
                            crossAxisSpacing: tokens.spaceSm,
                            mainAxisSpacing: tokens.spaceSm,
                            childAspectRatio: 0.78,
                          ),
                          itemCount: gallery.items.length,
                          itemBuilder: (_, idx) {
                            final item = gallery.items[idx];
                            final selected = gallery.selectedIds.contains(item.id);
                            final provider = imageProviderForPath(repo, item.relativePath, cacheWidth: 420);

                            return GestureDetector(
                              onTap: () => selecting ? notifier.toggleSelect(item.id) : _openViewer(gallery.items, idx),
                              onLongPress: () => notifier.toggleSelect(item.id),
                              child: Container(
                                decoration: BoxDecoration(
                                  color: theme.colorScheme.surfaceContainer,
                                  borderRadius: BorderRadius.circular(tokens.radiusMd),
                                  border: Border.all(
                                    color: selected
                                        ? theme.colorScheme.primary
                                        : theme.colorScheme.outlineVariant,
                                    width: selected ? 2 : 1,
                                  ),
                                ),
                                clipBehavior: Clip.antiAlias,
                                child: Stack(
                                  fit: StackFit.expand,
                                  children: [
                                    if (provider != null)
                                      Image(image: provider, fit: BoxFit.cover)
                                    else
                                      const Center(child: Icon(Icons.broken_image_outlined)),
                                    Positioned(
                                      top: 4,
                                      left: 4,
                                      child: GestureDetector(
                                        onTap: () => notifier.toggleSelect(item.id),
                                        child: Container(
                                          width: 22,
                                          height: 22,
                                          decoration: BoxDecoration(
                                            color: selected ? theme.colorScheme.primary : Colors.black54,
                                            borderRadius: BorderRadius.circular(tokens.radiusSm),
                                            border: Border.all(color: Colors.white54),
                                          ),
                                          child: selected
                                              ? Icon(Icons.check, size: 15, color: theme.colorScheme.onPrimary)
                                              : null,
                                        ),
                                      ),
                                    ),
                                    Positioned(
                                      top: 4,
                                      right: 4,
                                      child: InkWell(
                                        onTap: () => notifier.toggleFavourite(item),
                                        child: Container(
                                          padding: const EdgeInsets.all(4),
                                          decoration: BoxDecoration(
                                            color: Colors.black54,
                                            borderRadius: BorderRadius.circular(tokens.radiusSm),
                                          ),
                                          child: Icon(
                                            item.favourite ? Icons.favorite : Icons.favorite_border,
                                            size: 15,
                                            color: item.favourite ? theme.colorScheme.primary : Colors.white,
                                          ),
                                        ),
                                      ),
                                    ),
                                    Positioned(
                                      left: 0,
                                      right: 0,
                                      bottom: 0,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                                        color: Colors.black.withValues(alpha: 0.65),
                                        child: Text(
                                          item.promptText.replaceAll('\n', ' '),
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(fontSize: 11, color: Colors.white),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        );
                      },
                    ),
        ),
      ],
    );
  }
}
