import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_select.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../domain/comfy_models.dart';
import '../../domain/overlay_engine.dart';
import '../../domain/prompt_markers.dart';
import '../../domain/prompt_parser.dart';
import '../../domain/tags.dart';
import '../shared/app_providers.dart';
import 'prompt_editor.dart';

/// Unified dialog for creating a new overlay or editing an existing one, including optional LoRA binding.
Future<void> showOverlayFormDialog(
  BuildContext context, {
  OverlayItem? editing,
  String? selectedText,
}) {
  return showDialog<void>(
    context: context,
    builder: (_) => _OverlayFormDialog(editing: editing, selectedText: selectedText),
  );
}

class _OverlayFormDialog extends ConsumerStatefulWidget {
  final OverlayItem? editing;
  final String? selectedText;

  const _OverlayFormDialog({this.editing, this.selectedText});

  @override
  ConsumerState<_OverlayFormDialog> createState() => _OverlayFormDialogState();
}

class _OverlayFormDialogState extends ConsumerState<_OverlayFormDialog> {
  late final TextEditingController _nameController;
  late final TextEditingController _strengthController;
  late String _tagsText;
  late OverlayType _type;
  late bool _loraEnabled;
  String? _selectedLoraFile;
  bool _typePickedByUser = false;

  OverlaySuggestion? _pickedSuggestion;
  List<OverlaySuggestion> _suggestions = const [];

  bool get _isEditing => widget.editing != null;

  static const List<({OverlayType type, String label})> _typeOptions = [
    (type: OverlayType.template, label: 'Template'),
    (type: OverlayType.female, label: 'Girl'),
    (type: OverlayType.male, label: 'Boy'),
    (type: OverlayType.other, label: 'Other'),
    (type: OverlayType.tags, label: 'Tags'),
  ];

  @override
  void initState() {
    super.initState();
    final editing = widget.editing;
    final overlays = ref.read(overlaysProvider).overlays;

    if (editing != null) {
      _nameController = TextEditingController(text: editing.name);
      _tagsText = fromStoredOverlayRefs(editing.text, overlays);
      _type = overlayTypeFromItem(editing);
      _loraEnabled = editing.lora != null;
      _selectedLoraFile = editing.lora?.file;
      _strengthController = TextEditingController(
        text: (editing.lora?.strength ?? 1.0).toString(),
      );
    } else {
      final raw = widget.selectedText ?? '';
      final parsedTags = parsePrompt(raw).blocks.expand((b) => parseTags(b.positive)).toList();
      final named = parsedTags.where((t) => !isGenderWord(t)).toList();
      final gender = genderOf(parsedTags);

      _nameController = TextEditingController(
        text: named.isNotEmpty ? PromptMarkers.bareTag(named.first) : '',
      );
      _tagsText = gender != null ? characterTags(raw) : raw.trim();
      _type = switch (gender) {
        Gender.female => OverlayType.female,
        Gender.male => OverlayType.male,
        Gender.other => OverlayType.other,
        null => OverlayType.tags,
      };
      _loraEnabled = false;
      _selectedLoraFile = null;
      _strengthController = TextEditingController(text: '1.0');
      _loadPromptSuggestions();
    }
  }

  Future<void> _loadPromptSuggestions() async {
    final overlays = ref.read(overlaysProvider).overlays;
    final source = widget.selectedText == null ? ref.read(promptProvider) : '';
    final lookup = widget.selectedText == null
        ? parsePrompt(source).blocks.expand((b) => parseTags(b.positive)).map(PromptMarkers.bareTag).toList()
        : parsePrompt(widget.selectedText!)
            .blocks
            .expand((b) => parseTags(b.positive))
            .where((t) => !isGenderWord(t))
            .map(PromptMarkers.bareTag)
            .toList();

    final categories = await ref.read(danbooruClientProvider).tagCategories(lookup);
    if (!mounted) return;
    setState(() {
      if (widget.selectedText == null) {
        _suggestions = overlaySuggestions(source, categories, overlays);
      } else if (!_typePickedByUser &&
          _type == OverlayType.tags &&
          categories.values.contains(TagCategory.character)) {
        _type = OverlayType.other;
      }
    });
  }

  @override
  void dispose() {
    _nameController.dispose();
    _strengthController.dispose();
    super.dispose();
  }

  void _pickSuggestion(OverlaySuggestion suggestion) {
    setState(() {
      _pickedSuggestion = suggestion;
      _nameController.text = suggestion.name;
      _tagsText = suggestion.tags;
      _type = suggestion.type;
      _typePickedByUser = true;
    });
  }

  void _save() {
    final name = _nameController.text.trim();
    if (name.isEmpty || _tagsText.trim().isEmpty) return;

    LoraChoice? lora;
    if (_loraEnabled && _selectedLoraFile != null && _selectedLoraFile!.isNotEmpty) {
      final strength = double.tryParse(_strengthController.text.trim()) ?? 1.0;
      lora = LoraChoice(file: _selectedLoraFile!, strength: strength);
    }

    final notifier = ref.read(overlaysProvider.notifier);
    if (_isEditing) {
      notifier.editOverlay(
        id: widget.editing!.id,
        name: name,
        rawTags: _tagsText,
        type: _type,
        lora: lora,
      );
    } else {
      final saved = notifier.addOverlay(
        name: name,
        rawTags: _tagsText,
        type: _type,
        lora: lora,
      );
      if (_pickedSuggestion != null) {
        final sameKind = _pickedSuggestion!.type == _type ||
            (isCharacterOverlayType(_pickedSuggestion!.type) && isCharacterOverlayType(_type));
        if (sameKind) {
          final currentPrompt = ref.read(promptProvider);
          ref.read(promptProvider.notifier).setText(_pickedSuggestion!.convert(currentPrompt, saved.name));
        }
      }
    }
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final overlays = ref.watch(overlaysProvider).overlays;
    final comfyLoras = ref.watch(comfyOptionsProvider.select((s) => s.loras));
    final genNotifier = ref.read(generationSettingsProvider.notifier);

    final trimmedName = _nameController.text.trim();
    final nameTaken = trimmedName.isNotEmpty &&
        overlays.any((o) => o.id != widget.editing?.id && o.name == trimmedName);

    final allLoraFiles = <String>{
      ...comfyLoras,
      if (_selectedLoraFile != null && _selectedLoraFile!.isNotEmpty) _selectedLoraFile!,
    }.toList();

    final canSave = trimmedName.isNotEmpty && _tagsText.trim().isNotEmpty;

    return AppDialog(
      title: _isEditing ? 'Edit overlay' : 'Add overlay',
      maxWidth: 520,
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: canSave ? _save : null,
          child: Text(_isEditing ? 'Save' : 'Create'),
        ),
      ],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!_isEditing && _suggestions.isNotEmpty) ...[
            Text(
              'From the prompt',
              style: theme.textTheme.labelSmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
            SizedBox(height: tokens.spaceXs),
            Wrap(
              spacing: tokens.spaceXs,
              runSpacing: tokens.spaceXs,
              children: [
                for (final s in _suggestions)
                  ActionChip(
                    avatar: const Icon(Icons.add, size: 14),
                    label: Text(s.name, style: theme.textTheme.labelMedium),
                    onPressed: () => _pickSuggestion(s),
                  ),
              ],
            ),
            SizedBox(height: tokens.spaceMd),
          ],
          TextField(
            controller: _nameController,
            autofocus: true,
            decoration: const InputDecoration(labelText: 'Name'),
            onChanged: (_) => setState(() {}),
          ),
          if (nameTaken)
            Padding(
              padding: EdgeInsets.only(top: tokens.spaceXs),
              child: Text(
                'Another overlay already has this name; this one will get a number.',
                style: theme.textTheme.labelSmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
            ),
          SizedBox(height: tokens.spaceMd),
          Wrap(
            spacing: tokens.spaceXs,
            runSpacing: tokens.spaceXs,
            children: [
              for (final option in _typeOptions)
                ChoiceChip(
                  label: Text(option.label),
                  selected: _type == option.type,
                  onSelected: (_) => setState(() {
                    _type = option.type;
                    _typePickedByUser = true;
                  }),
                ),
            ],
          ),
          SizedBox(height: tokens.spaceMd),
          PromptEditor(
            value: _tagsText,
            placeholder: 'Tags',
            minLines: 4,
            maxLines: 8,
            onChanged: (next) => setState(() => _tagsText = next),
            onSubmitShortcut: canSave ? _save : null,
          ),
          SizedBox(height: tokens.spaceMd),
          Container(
            padding: EdgeInsets.all(tokens.spaceSm),
            decoration: BoxDecoration(
              color: theme.colorScheme.surfaceContainer,
              borderRadius: BorderRadius.circular(tokens.radiusMd),
              border: Border.all(color: theme.colorScheme.outlineVariant),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Toggle LoRA when overlay is active',
                        style: theme.textTheme.labelLarge,
                      ),
                    ),
                    Switch(
                      value: _loraEnabled,
                      onChanged: (on) {
                        setState(() {
                          _loraEnabled = on;
                          if (on && _selectedLoraFile == null && allLoraFiles.isNotEmpty) {
                            _selectedLoraFile = allLoraFiles.first;
                            _strengthController.text =
                                genNotifier.savedStrengthFor(_selectedLoraFile!).toString();
                          }
                        });
                      },
                    ),
                  ],
                ),
                if (_loraEnabled) ...[
                  SizedBox(height: tokens.spaceSm),
                  Row(
                    children: [
                      Expanded(
                        child: AppSelect<String>(
                          value: _selectedLoraFile,
                          placeholder: allLoraFiles.isEmpty ? 'No ComfyUI LoRAs loaded' : 'Pick a LoRA',
                          options: [
                            for (final file in allLoraFiles)
                              AppSelectOption(
                                value: file,
                                label: genNotifier.loraAliasFor(file) ?? loraName(fileBaseName(file)),
                              ),
                          ],
                          onChanged: (file) {
                            setState(() {
                              _selectedLoraFile = file;
                              _strengthController.text = genNotifier.savedStrengthFor(file).toString();
                            });
                          },
                        ),
                      ),
                      SizedBox(width: tokens.spaceSm),
                      SizedBox(
                        width: 76,
                        height: tokens.controlHeight,
                        child: TextField(
                          controller: _strengthController,
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 13),
                          keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                          decoration: const InputDecoration(hintText: '1.0'),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
