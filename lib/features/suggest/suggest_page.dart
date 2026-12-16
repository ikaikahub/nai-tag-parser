import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/adaptive_split_layout.dart';
import '../../core/widgets/app_select.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../data/api/danbooru_client.dart';
import '../../domain/presets.dart';
import '../../domain/tags.dart';
import '../generate/prompt_editor.dart';
import '../shared/app_providers.dart';

class SuggestPage extends ConsumerStatefulWidget {
  const SuggestPage({super.key});

  @override
  ConsumerState<SuggestPage> createState() => _SuggestPageState();
}

class _SuggestPageState extends ConsumerState<SuggestPage> {
  String _query = '';
  List<RelatedTagType> _types = [...RelatedTagType.values];
  List<RelatedTagItem> _results = const [];
  bool _hasMore = false;
  bool _loading = false;
  String? _error;
  Timer? _debounce;
  int _searchVersion = 0;

  static const Map<String, String> _scoreLabels = {
    'balance': 'Balance',
    'focus': 'Focus',
    'novelty': 'Novelty',
    'common': 'Shared',
    'coverage': 'Coverage',
    'overlap': 'Overlap',
    'affinity': 'Affinity',
    'conflict': 'Conflict',
    'utility': 'Utility',
  };

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  void _scheduleLoad() {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () => _load(replace: true));
  }

  Future<void> _load({required bool replace}) async {
    final version = replace ? ++_searchVersion : _searchVersion;
    if (_query.trim().isEmpty || _types.isEmpty) {
      setState(() {
        _results = const [];
        _hasMore = false;
        _error = null;
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    final sort = ref.read(settingsProvider).relatedTagSort;
    try {
      final page = await ref.read(danbooruClientProvider).suggestRelatedTags(
            tag: _query,
            types: _types,
            sort: sort,
            offset: replace ? 0 : _results.length,
          );
      if (!mounted || version != _searchVersion) return;
      setState(() {
        _results = replace ? page.items : [..._results, ...page.items];
        _hasMore = page.hasMore;
        _loading = false;
      });
    } catch (e) {
      if (!mounted || version != _searchVersion) return;
      setState(() {
        _loading = false;
        _error = "Couldn't load related tags: $e";
      });
    }
  }

  String _formatScore(String sort, double value) {
    if (sort == 'common') return value.round().toString();
    if (sort == 'affinity' || sort == 'novelty') return '×${value.toStringAsFixed(2)}';
    return '${(value * 100).round()}%';
  }

  Future<void> _copyTag(RelatedTagItem item) async {
    await Clipboard.setData(ClipboardData(text: item.suggestion.label));
    if (mounted) showAppSnackBar(context, 'Copied "${item.suggestion.label}"');
  }

  void _addToPrompt(RelatedTagItem item) {
    final current = ref.read(promptProvider);
    final next = joinTags([current, item.suggestion.label]);
    ref.read(promptProvider.notifier).setText(next);
    showAppSnackBar(context, 'Added "${item.suggestion.label}" to prompt');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final appSettings = ref.watch(settingsProvider);
    final sort = appSettings.relatedTagSort;

    final sidebar = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Tag', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
        SizedBox(height: tokens.spaceXs),
        PromptEditor(
          value: _query,
          placeholder: 'e.g. blue hair',
          singleTag: true,
          onChanged: (next) {
            setState(() => _query = next);
            _scheduleLoad();
          },
        ),
        SizedBox(height: tokens.spaceMd),
        Text('Categories', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
        SizedBox(height: tokens.spaceXs),
        Wrap(
          spacing: tokens.spaceXs,
          runSpacing: tokens.spaceXs,
          children: [
            for (final type in RelatedTagType.values)
              FilterChip(
                label: Text(type.name),
                selected: _types.contains(type),
                onSelected: (selected) {
                  setState(() {
                    if (selected) {
                      _types = [..._types, type];
                    } else {
                      _types = _types.where((t) => t != type).toList();
                    }
                  });
                  _scheduleLoad();
                },
              ),
          ],
        ),
        SizedBox(height: tokens.spaceMd),
        const FieldLabel('Sort by'),
        SizedBox(height: tokens.spaceXs),
        AppSelect<String>(
          value: sort,
          options: [
            for (final option in relatedTagSorts)
              AppSelectOption(value: option.value, label: option.label),
          ],
          onChanged: (next) {
            ref.read(settingsProvider.notifier).update((s) => s.copyWith(relatedTagSort: next));
            _load(replace: true);
          },
        ),
        if (_query.trim().isNotEmpty) ...[
          SizedBox(height: tokens.spaceMd),
          OutlinedButton.icon(
            onPressed: () {
              final encoded = Uri.encodeQueryComponent(_query.trim().replaceAll(RegExp(r'\s+'), '_'));
              launchUrl(
                Uri.parse('https://danbooru.donmai.us/posts?tags=$encoded'),
                mode: LaunchMode.externalApplication,
              );
            },
            icon: const Icon(Icons.open_in_new, size: 15),
            label: const Text('Browse on Danbooru'),
          ),
        ],
      ],
    );

    final body = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_error != null)
          Container(
            padding: EdgeInsets.all(tokens.spaceSm),
            color: theme.colorScheme.errorContainer,
            child: Text(_error!, style: TextStyle(color: theme.colorScheme.onErrorContainer)),
          ),
        Expanded(
          child: _results.isEmpty
              ? Center(
                  child: _loading
                      ? const CircularProgressIndicator()
                      : Text(
                          _query.trim().isEmpty
                              ? 'Type a tag to find related Danbooru tags'
                              : 'No related tags found',
                          style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                        ),
                )
              : ListView.separated(
                  padding: EdgeInsets.all(tokens.spaceSm),
                  itemCount: _results.length + (_hasMore ? 1 : 0),
                  separatorBuilder: (_, _) => const Divider(height: 1),
                  itemBuilder: (_, idx) {
                    if (idx >= _results.length) {
                      return Padding(
                        padding: EdgeInsets.symmetric(vertical: tokens.spaceSm),
                        child: Center(
                          child: OutlinedButton(
                            onPressed: _loading ? null : () => _load(replace: false),
                            child: Text(_loading ? 'Loading…' : 'Load more'),
                          ),
                        ),
                      );
                    }
                    final item = _results[idx];
                    final catColor = tokens.tagCategoryColors[item.suggestion.category];
                    final scoreVal = item.scores[sort] ?? 0.0;
                    return ListTile(
                      dense: true,
                      title: Text(
                        item.suggestion.label,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: catColor,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      subtitle: Text(
                        '${item.suggestion.category.name} · ${item.suggestion.postCount} posts · ${item.sharedPosts} shared',
                        style: theme.textTheme.labelSmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                      ),
                      trailing: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            '${_scoreLabels[sort] ?? sort}: ${_formatScore(sort, scoreVal)}',
                            style: theme.textTheme.labelSmall?.copyWith(
                              fontFeatures: const [FontFeature.tabularFigures()],
                              color: theme.colorScheme.onSurfaceVariant,
                            ),
                          ),
                          SizedBox(width: tokens.spaceXs),
                          IconButton(
                            tooltip: 'Copy tag',
                            icon: const Icon(Icons.copy, size: 15),
                            onPressed: () => _copyTag(item),
                          ),
                          IconButton(
                            tooltip: 'Add to prompt',
                            icon: const Icon(Icons.add_circle_outline, size: 16),
                            onPressed: () => _addToPrompt(item),
                          ),
                        ],
                      ),
                      onTap: () => _copyTag(item),
                    );
                  },
                ),
        ),
      ],
    );

    return AdaptiveSplitLayout(
      sidebar: sidebar,
      sidebarWidth: 320,
      drawerLabel: 'Search',
      body: body,
    );
  }
}
