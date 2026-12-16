import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_theme.dart';
import '../../data/api/danbooru_client.dart';
import '../../domain/comfy_models.dart';
import '../../domain/overlay_engine.dart';
import '../../domain/prompt_markers.dart';
import '../../domain/prompt_parser.dart';
import '../shared/app_providers.dart';

class PromptTextEditingController extends TextEditingController {
  AppTokens tokens;
  Map<String, Set<String>> savedOverlayTags;

  PromptTextEditingController({
    super.text,
    this.tokens = AppTokens.dark,
    this.savedOverlayTags = const {},
  });

  @override
  TextSpan buildTextSpan({
    required BuildContext context,
    TextStyle? style,
    required bool withComposing,
  }) {
    final baseStyle = style ?? const TextStyle();
    final source = text;
    if (source.isEmpty) return TextSpan(style: baseStyle, text: '');

    final doc = parsePrompt(source);
    final lines = highlightLines(source, doc, savedOverlayTags);
    final ends = blockEnds(source, doc);
    final rawLines = source.split('\n');
    final children = <InlineSpan>[];

    for (var lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      if (lineIndex > 0) children.add(const TextSpan(text: '\n'));
      final segments = lines[lineIndex];
      if (segments.isEmpty) {
        if (lineIndex < rawLines.length && rawLines[lineIndex].isNotEmpty) {
          children.add(TextSpan(text: rawLines[lineIndex], style: baseStyle));
        }
        continue;
      }

      for (final seg in segments) {
        final s = seg.segment;
        final charColor = s.characterNumber != null ? tokens.characterColor(s.characterNumber!) : null;

        for (final part in seg.parts) {
          var partStyle = baseStyle;
          if (s.disabled) {
            partStyle = partStyle.copyWith(
              color: tokens.disabledTextColor,
              decoration: TextDecoration.lineThrough,
            );
          } else if (s.kind == SegmentKind.marker) {
            partStyle = partStyle.copyWith(
              color: charColor ?? tokens.markerColor,
              fontWeight: FontWeight.w700,
            );
          } else if (s.kind == SegmentKind.emphasis) {
            partStyle = partStyle.copyWith(
              color: tokens.emphasisColor,
              fontWeight: FontWeight.w600,
            );
          } else {
            Color? textColor = charColor ?? baseStyle.color;
            if (part.ghost && textColor != null) {
              textColor = textColor.withValues(alpha: 0.45);
            }
            partStyle = partStyle.copyWith(
              color: textColor,
              fontWeight: s.emphasised ? FontWeight.w600 : null,
            );
          }
          children.add(TextSpan(text: part.piece, style: partStyle));
        }
      }

      if (lineIndex < ends.length && ends[lineIndex].isNotEmpty) {
        // Subtle end-of-block visual indicator using WidgetSpan would shift cursor; keep pure TextSpan-safe!
      }
    }

    return TextSpan(style: baseStyle, children: children);
  }
}

class PromptEditor extends ConsumerStatefulWidget {
  final String value;
  final ValueChanged<String> onChanged;
  final String placeholder;
  final bool completes;
  final bool singleTag;
  final String countTags;
  final VoidCallback? onSubmitShortcut;
  final ValueChanged<String>? onCreateOverlayFromSelection;
  final int minLines;
  final int maxLines;

  const PromptEditor({
    super.key,
    required this.value,
    required this.onChanged,
    required this.placeholder,
    this.completes = true,
    this.singleTag = false,
    this.countTags = '',
    this.onSubmitShortcut,
    this.onCreateOverlayFromSelection,
    this.minLines = 5,
    this.maxLines = 16,
  });

  @override
  ConsumerState<PromptEditor> createState() => _PromptEditorState();
}

class _PromptEditorState extends ConsumerState<PromptEditor> {
  late final PromptTextEditingController _controller;
  final FocusNode _focusNode = FocusNode();
  final LayerLink _layerLink = LayerLink();
  final OverlayPortalController _portalController = OverlayPortalController();

  bool _copied = false;
  Timer? _copiedTimer;
  Timer? _lookupTimer;
  int _requestId = 0;

  List<TagSuggestionItem> _suggestions = const [];
  String _activeQuery = '';
  int _highlightedIndex = 0;
  String _lastText = '';

  @override
  void initState() {
    super.initState();
    _lastText = widget.value;
    _controller = PromptTextEditingController(text: widget.value);
    _focusNode.addListener(_onFocusChange);
  }

  @override
  void didUpdateWidget(covariant PromptEditor oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.value != _controller.text) {
      final oldSel = _controller.selection;
      _lastText = widget.value;
      _controller.value = TextEditingValue(
        text: widget.value,
        selection: oldSel.isValid
            ? TextSelection.collapsed(offset: oldSel.baseOffset.clamp(0, widget.value.length))
            : TextSelection.collapsed(offset: widget.value.length),
      );
    }
  }

  @override
  void dispose() {
    _copiedTimer?.cancel();
    _lookupTimer?.cancel();
    _focusNode.removeListener(_onFocusChange);
    _focusNode.dispose();
    _controller.dispose();
    super.dispose();
  }

  void _onFocusChange() {
    if (!_focusNode.hasFocus) {
      _closePopup();
    }
  }

  void _closePopup() {
    _lookupTimer?.cancel();
    _requestId++;
    if (_portalController.isShowing) _portalController.hide();
    if (_suggestions.isNotEmpty) {
      setState(() {
        _suggestions = const [];
        _activeQuery = '';
        _highlightedIndex = 0;
      });
    }
  }

  void _handleChanged(String nextText) {
    var text = nextText;
    var selection = _controller.selection;

    // Auto-expand `/co Name`, `/o Name`, `/t Name` when Enter is typed at end of header line.
    if (text.length == _lastText.length + 1 && selection.isCollapsed && selection.baseOffset > 0) {
      final cursor = selection.baseOffset;
      final inserted = overlayLinesAt(text, cursor, ref.read(overlaysProvider).overlays);
      if (inserted != null) {
        text = text.substring(0, cursor) + inserted.insert + text.substring(cursor);
        _controller.value = TextEditingValue(
          text: text,
          selection: TextSelection.collapsed(offset: inserted.caret),
        );
      }
    }

    _lastText = text;
    widget.onChanged(text);
    _scheduleAutocomplete();
  }

  void _scheduleAutocomplete() {
    if (!widget.completes || !_focusNode.hasFocus) {
      _closePopup();
      return;
    }
    final cursor = _controller.selection.isCollapsed ? _controller.selection.baseOffset : -1;
    if (cursor < 0) {
      _closePopup();
      return;
    }

    final query = getTagQuery(_controller.text, cursor);
    if (query == null) {
      _closePopup();
      return;
    }

    if (query.query == _activeQuery && _suggestions.isNotEmpty) return;

    _lookupTimer?.cancel();
    final id = ++_requestId;
    _lookupTimer = Timer(const Duration(milliseconds: 180), () async {
      final model = ref.read(generationSettingsProvider).model;
      final modelTags = comfyModel(model)?.promptTags ?? const <String>[];
      try {
        final items = await ref.read(danbooruClientProvider).suggestTags(
              query.query,
              modelTags: modelTags,
            );
        if (!mounted || id != _requestId || items.isEmpty) {
          if (mounted && id == _requestId) _closePopup();
          return;
        }
        setState(() {
          _activeQuery = query.query;
          _suggestions = items;
          _highlightedIndex = 0;
        });
        if (!_portalController.isShowing) _portalController.show();
      } catch (_) {
        if (mounted && id == _requestId) _closePopup();
      }
    });
  }

  void _acceptSuggestion(TagSuggestionItem item) {
    final text = _controller.text;
    final cursor = _controller.selection.isCollapsed ? _controller.selection.baseOffset : text.length;
    final query = getTagQuery(text, cursor);
    if (query == null) {
      _closePopup();
      return;
    }

    final insert = item.fromModel ? item.value : item.value.replaceAll('_', ' ');
    final trailing = query.beforeRest ? ', ' : (widget.singleTag ? '' : ', ');
    final replacement = '$insert$trailing';
    final nextText = text.substring(0, query.start) + replacement + text.substring(query.end);
    final nextCaret = query.start + replacement.length;

    _lastText = nextText;
    _controller.value = TextEditingValue(
      text: nextText,
      selection: TextSelection.collapsed(offset: nextCaret),
    );
    widget.onChanged(nextText);
    _closePopup();
    _focusNode.requestFocus();
  }

  Future<void> _copy() async {
    await Clipboard.setData(ClipboardData(text: _controller.text));
    if (!mounted) return;
    setState(() => _copied = true);
    _copiedTimer?.cancel();
    _copiedTimer = Timer(const Duration(milliseconds: 1400), () {
      if (mounted) setState(() => _copied = false);
    });
  }

  Future<void> _paste() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text;
    if (text == null || text.isEmpty) return;
    final cleaned = widget.singleTag ? text.trim() : text;
    _overwrite(cleaned);
  }

  void _overwrite(String nextText) {
    _lastText = nextText;
    _controller.value = TextEditingValue(
      text: nextText,
      selection: TextSelection.collapsed(offset: nextText.length),
    );
    widget.onChanged(nextText);
    _closePopup();
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent) return KeyEventResult.ignored;
    final key = event.logicalKey;

    if (_suggestions.isNotEmpty) {
      if (key == LogicalKeyboardKey.arrowDown) {
        setState(() => _highlightedIndex = (_highlightedIndex + 1) % _suggestions.length);
        return KeyEventResult.handled;
      }
      if (key == LogicalKeyboardKey.arrowUp) {
        setState(() => _highlightedIndex = (_highlightedIndex - 1 + _suggestions.length) % _suggestions.length);
        return KeyEventResult.handled;
      }
      if (key == LogicalKeyboardKey.tab ||
          (key == LogicalKeyboardKey.enter && !HardwareKeyboard.instance.isShiftPressed)) {
        _acceptSuggestion(_suggestions[_highlightedIndex]);
        return KeyEventResult.handled;
      }
      if (key == LogicalKeyboardKey.escape) {
        _closePopup();
        return KeyEventResult.handled;
      }
    }

    final isDesktop = defaultTargetPlatform == TargetPlatform.windows ||
        defaultTargetPlatform == TargetPlatform.linux ||
        defaultTargetPlatform == TargetPlatform.macOS;

    if (key == LogicalKeyboardKey.enter &&
        !HardwareKeyboard.instance.isShiftPressed &&
        (widget.singleTag || (isDesktop && widget.onSubmitShortcut != null))) {
      widget.onSubmitShortcut?.call();
      return KeyEventResult.handled;
    }

    return KeyEventResult.ignored;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final overlays = ref.watch(overlaysProvider).overlays;

    _controller.tokens = tokens;
    _controller.savedOverlayTags = {
      for (final o in overlays) o.name: extractTagKeys(fromStoredOverlayRefs(o.text, overlays)).toSet(),
    };

    return OverlayPortal(
      controller: _portalController,
      overlayChildBuilder: (overlayCtx) {
        return Positioned(
          width: 300,
          child: CompositedTransformFollower(
            link: _layerLink,
            showWhenUnlinked: false,
            targetAnchor: Alignment.bottomLeft,
            followerAnchor: Alignment.topLeft,
            offset: const Offset(0, 4),
            child: Material(
              elevation: 6,
              color: theme.colorScheme.surfaceContainerHigh,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(tokens.radiusMd),
                side: BorderSide(color: theme.colorScheme.outlineVariant),
              ),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 240),
                child: ListView.builder(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  shrinkWrap: true,
                  itemCount: _suggestions.length,
                  itemBuilder: (_, index) {
                    final item = _suggestions[index];
                    final active = index == _highlightedIndex;
                    final catColor = tokens.tagCategoryColors[item.category];
                    return InkWell(
                      onTap: () => _acceptSuggestion(item),
                      child: Container(
                        color: active ? theme.colorScheme.primary.withValues(alpha: 0.16) : null,
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                item.label,
                                style: theme.textTheme.bodySmall?.copyWith(color: catColor),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            if (item.antecedent != null)
                              Padding(
                                padding: const EdgeInsets.only(left: 6),
                                child: Text(
                                  '← ${item.antecedent!.replaceAll('_', ' ')}',
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    color: theme.colorScheme.onSurfaceVariant,
                                  ),
                                ),
                              ),
                            const SizedBox(width: 8),
                            Text(
                              item.fromModel
                                  ? 'model'
                                  : item.category == TagCategory.rating
                                      ? 'rating'
                                      : '${item.category.name} · ${item.postCount}',
                              style: theme.textTheme.labelSmall?.copyWith(
                                color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.75),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        );
      },
      child: CompositedTransformTarget(
        link: _layerLink,
        child: Container(
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerLowest,
            borderRadius: BorderRadius.circular(tokens.radiusMd),
            border: Border.all(
              color: _focusNode.hasFocus ? theme.colorScheme.primary : theme.colorScheme.outlineVariant,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (widget.countTags.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    border: Border(bottom: BorderSide(color: theme.colorScheme.outlineVariant)),
                    color: theme.colorScheme.surfaceContainerLow,
                  ),
                  child: Text(
                    'Count: ${widget.countTags}',
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Focus(
                      onKeyEvent: _handleKeyEvent,
                      child: TextField(
                        controller: _controller,
                        focusNode: _focusNode,
                        minLines: widget.singleTag ? 1 : widget.minLines,
                        maxLines: widget.singleTag ? 1 : widget.maxLines,
                        autocorrect: false,
                        enableSuggestions: false,
                        style: theme.textTheme.bodyMedium?.copyWith(height: 1.45),
                        decoration: InputDecoration(
                          hintText: widget.placeholder,
                          filled: false,
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          contentPadding: const EdgeInsets.fromLTRB(10, 8, 6, 8),
                        ),
                        onChanged: _handleChanged,
                        onTap: _closePopup,
                        contextMenuBuilder: (ctx, editableState) {
                          final items = List<ContextMenuButtonItem>.from(
                            editableState.contextMenuButtonItems,
                          );
                          final sel = _controller.selection;
                          if (widget.onCreateOverlayFromSelection != null &&
                              sel.isValid &&
                              !sel.isCollapsed) {
                            final selectedText = sel.textInside(_controller.text).trim();
                            if (selectedText.isNotEmpty) {
                              items.insert(
                                0,
                                ContextMenuButtonItem(
                                  label: 'Create overlay',
                                  onPressed: () {
                                    ContextMenuController.removeAny();
                                    widget.onCreateOverlayFromSelection!(selectedText);
                                  },
                                ),
                              );
                            }
                          }
                          return AdaptiveTextSelectionToolbar.buttonItems(
                            anchors: editableState.contextMenuAnchors,
                            buttonItems: items,
                          );
                        },
                      ),
                    ),
                  ),
                  // Single vertical column of action buttons on the right.
                  Padding(
                    padding: const EdgeInsets.all(4),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _EditorActionButton(
                          icon: _copied ? Icons.check : Icons.content_copy,
                          tooltip: 'Copy field',
                          onPressed: _copy,
                        ),
                        const SizedBox(height: 2),
                        _EditorActionButton(
                          icon: Icons.content_paste,
                          tooltip: 'Replace with clipboard',
                          onPressed: _paste,
                        ),
                        if (!widget.singleTag) ...[
                          const SizedBox(height: 2),
                          _EditorActionButton(
                            icon: Icons.cleaning_services_outlined,
                            tooltip: 'Clear prompt',
                            onPressed: widget.value.isEmpty ? null : () => _overwrite(''),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _EditorActionButton extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;

  const _EditorActionButton({
    required this.icon,
    required this.tooltip,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return IconButton(
      onPressed: onPressed,
      tooltip: tooltip,
      icon: Icon(icon, size: 15),
      padding: const EdgeInsets.all(4),
      constraints: const BoxConstraints(minWidth: 26, minHeight: 26),
      style: IconButton.styleFrom(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
      ),
    );
  }
}
