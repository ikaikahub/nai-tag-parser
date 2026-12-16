import 'package:material_ui/material_ui.dart';

import '../../core/widgets/compact_widgets.dart';

Future<void> showHelpDialog(BuildContext context) {
  return showDialog<void>(
    context: context,
    builder: (_) => const _HelpDialog(),
  );
}

class _HelpDialog extends StatelessWidget {
  const _HelpDialog();

  static const String _example = '''tags anywhere go in the base prompt
/c starts a character, running to the end of its line

/u denotes base undesired content

/c character #2
/u undesired content for that character
/x extras: tags for whoever fills this character slot

// disables the rest of the line
/o Name ... /o wraps a reusable tags overlay
/t Name ... /t wraps a template''';

  static const List<(String, String)> _shortcuts = [
    ('Enter', 'Generate (newline on mobile)'),
    ('Shift + Enter', 'New line in prompt'),
    ('Arrow keys', 'Browse previous / next generation'),
    ('Ctrl + Scroll', 'Zoom image'),
    ('Right-click selection', 'Create overlay from selected text'),
  ];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return AppDialog(
      title: 'Prompt Syntax & Shortcuts',
      maxWidth: 520,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: theme.colorScheme.surfaceContainerLowest,
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: theme.colorScheme.outlineVariant),
            ),
            child: SelectableText(
              _example,
              style: theme.textTheme.bodySmall?.copyWith(fontFamily: 'monospace', height: 1.45),
            ),
          ),
          const SizedBox(height: 12),
          Text('Shortcuts', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          for (final (key, desc) in _shortcuts)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 3),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(4),
                      border: Border.all(color: theme.colorScheme.outlineVariant),
                    ),
                    child: Text(key, style: theme.textTheme.labelSmall),
                  ),
                  const SizedBox(width: 10),
                  Expanded(child: Text(desc, style: theme.textTheme.bodySmall)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
