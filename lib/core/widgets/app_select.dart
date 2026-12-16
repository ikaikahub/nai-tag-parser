import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

class AppSelectOption<T> {
  final T value;
  final String label;
  final String? hint;

  const AppSelectOption({
    required this.value,
    required this.label,
    this.hint,
  });
}

/// Compact, consistent replacement for bloated Material DropdownButton menus.
class AppSelect<T> extends StatelessWidget {
  final T? value;
  final List<AppSelectOption<T>> options;
  final ValueChanged<T>? onChanged;
  final String? placeholder;
  final String? selectedLabelOverride;
  final bool minimal;
  final String? tooltip;
  final bool expand;

  const AppSelect({
    super.key,
    required this.value,
    required this.options,
    required this.onChanged,
    this.placeholder,
    this.selectedLabelOverride,
    this.minimal = false,
    this.tooltip,
    this.expand = true,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;

    AppSelectOption<T>? current;
    for (final opt in options) {
      if (opt.value == value) {
        current = opt;
        break;
      }
    }

    final displayLabel = selectedLabelOverride ?? current?.label ?? placeholder ?? '';
    final isPlaceholder = selectedLabelOverride == null && current == null;

    Widget triggerContent(bool isOpen, VoidCallback? toggle) {
      if (minimal) {
        return InkWell(
          onTap: toggle,
          borderRadius: BorderRadius.circular(tokens.radiusSm),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: Text(
                    displayLabel,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodySmall?.copyWith(
                      fontSize: 12,
                      color: onChanged == null
                          ? theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.5)
                          : theme.colorScheme.onSurface,
                    ),
                  ),
                ),
                const SizedBox(width: 2),
                Icon(
                  Icons.keyboard_arrow_down,
                  size: 14,
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ],
            ),
          ),
        );
      }

      return InkWell(
        onTap: toggle,
        borderRadius: BorderRadius.circular(tokens.radiusMd),
        child: Container(
          height: tokens.controlHeight,
          padding: const EdgeInsets.symmetric(horizontal: 10),
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerLowest,
            borderRadius: BorderRadius.circular(tokens.radiusMd),
            border: Border.all(
              color: isOpen ? theme.colorScheme.primary : theme.colorScheme.outlineVariant,
            ),
          ),
          child: Row(
            mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
            children: [
              if (expand)
                Expanded(
                  child: Text(
                    displayLabel,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      color: isPlaceholder || onChanged == null
                          ? theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.7)
                          : theme.colorScheme.onSurface,
                    ),
                  ),
                )
              else
                Flexible(
                  child: Text(
                    displayLabel,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      color: isPlaceholder || onChanged == null
                          ? theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.7)
                          : theme.colorScheme.onSurface,
                    ),
                  ),
                ),
              const SizedBox(width: 6),
              Icon(
                Icons.keyboard_arrow_down,
                size: 16,
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ],
          ),
        ),
      );
    }

    final anchor = MenuAnchor(
      alignmentOffset: const Offset(0, 4),
      style: MenuStyle(
        backgroundColor: WidgetStatePropertyAll(theme.colorScheme.surfaceContainerHigh),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(tokens.radiusMd),
            side: BorderSide(color: theme.colorScheme.outlineVariant),
          ),
        ),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(vertical: 4)),
        maximumSize: WidgetStatePropertyAll(
          Size(360, MediaQuery.sizeOf(context).height * 0.45),
        ),
      ),
      menuChildren: [
        for (final opt in options)
          MenuItemButton(
            onPressed: onChanged == null ? null : () => onChanged!(opt.value),
            style: ButtonStyle(
              minimumSize: const WidgetStatePropertyAll(Size(140, 30)),
              padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 10, vertical: 4)),
              backgroundColor: opt.value == value
                  ? WidgetStatePropertyAll(theme.colorScheme.primary.withValues(alpha: 0.14))
                  : null,
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 220),
                  child: Text(
                    opt.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      color: theme.colorScheme.onSurface,
                      fontWeight: opt.value == value ? FontWeight.w600 : FontWeight.w400,
                    ),
                  ),
                ),
                if (opt.hint != null && opt.hint!.isNotEmpty) ...[
                  const SizedBox(width: 10),
                  Text(
                    opt.hint!,
                    style: TextStyle(
                      fontSize: 11,
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
                if (opt.value == value) ...[
                  const SizedBox(width: 10),
                  Icon(Icons.check, size: 14, color: theme.colorScheme.primary),
                ],
              ],
            ),
          ),
      ],
      builder: (context, controller, child) {
        final enabled = onChanged != null && options.isNotEmpty;
        return triggerContent(
          controller.isOpen,
          enabled ? () => controller.isOpen ? controller.close() : controller.open() : null,
        );
      },
    );

    if (tooltip != null && tooltip!.isNotEmpty) {
      return Tooltip(message: tooltip!, child: anchor);
    }
    return anchor;
  }
}
