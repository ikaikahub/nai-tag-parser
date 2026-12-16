import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

void showAppSnackBar(BuildContext context, String message, {bool isError = false}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;
  final scheme = Theme.of(context).colorScheme;
  messenger.hideCurrentSnackBar();
  messenger.showSnackBar(
    SnackBar(
      content: Text(
        message,
        style: TextStyle(color: isError ? scheme.onErrorContainer : scheme.onSurface),
      ),
      backgroundColor: isError ? scheme.errorContainer : null,
      duration: Duration(seconds: isError ? 4 : 2),
    ),
  );
}

class FieldLabel extends StatelessWidget {
  final String text;
  final Widget? trailing;

  const FieldLabel(this.text, {super.key, this.trailing});

  @override
  Widget build(BuildContext context) {
    final style = Theme.of(context).textTheme.bodyMedium?.copyWith(
          fontSize: 13,
          fontWeight: FontWeight.w600,
        );
    if (trailing == null) return Text(text, style: style);
    return Row(
      children: [
        Expanded(child: Text(text, style: style, overflow: TextOverflow.ellipsis)),
        trailing!,
      ],
    );
  }
}

class SliderField extends StatefulWidget {
  final String label;
  final double value;
  final double min;
  final double max;
  final double step;
  final Widget? trailing;
  final ValueChanged<double> onChanged;

  const SliderField({
    super.key,
    required this.label,
    required this.value,
    required this.min,
    required this.max,
    this.step = 1,
    this.trailing,
    required this.onChanged,
  });

  @override
  State<SliderField> createState() => _SliderFieldState();
}

class _SliderFieldState extends State<SliderField> {
  late final TextEditingController _controller;

  String _format(double v) {
    final clamped = v.clamp(widget.min, widget.max);
    if (widget.step >= 1) return clamped.round().toString();
    final decimals = widget.step < 0.05 ? 2 : 1;
    final fixed = clamped.toStringAsFixed(decimals);
    return fixed.replaceFirst(RegExp(r'\.?0+$'), '');
  }

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: _format(widget.value));
  }

  @override
  void didUpdateWidget(covariant SliderField oldWidget) {
    super.didUpdateWidget(oldWidget);
    final nextText = _format(widget.value);
    if (double.tryParse(_controller.text.trim()) != double.tryParse(nextText)) {
      _controller.text = nextText;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _commitText() {
    final parsed = double.tryParse(_controller.text.trim());
    if (parsed == null) {
      _controller.text = _format(widget.value);
      return;
    }
    final clamped = parsed.clamp(widget.min, widget.max);
    widget.onChanged(clamped);
    _controller.text = _format(clamped);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final clamped = widget.value.clamp(widget.min, widget.max);
    final divisions = widget.step > 0 ? ((widget.max - widget.min) / widget.step).round().clamp(1, 500) : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        FieldLabel(widget.label, trailing: widget.trailing),
        SizedBox(height: tokens.spaceXs),
        Row(
          children: [
            SizedBox(
              width: 54,
              height: 30,
              child: TextField(
                controller: _controller,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
                decoration: const InputDecoration(
                  constraints: BoxConstraints(minHeight: 30, maxHeight: 30),
                  contentPadding: EdgeInsets.symmetric(horizontal: 6, vertical: 5),
                ),
                onSubmitted: (_) => _commitText(),
                onTapOutside: (_) => _commitText(),
              ),
            ),
            SizedBox(width: tokens.spaceSm),
            Expanded(
              child: SliderTheme(
                data: theme.sliderTheme.copyWith(
                  padding: EdgeInsets.zero,
                ),
                child: Slider(
                  value: clamped,
                  min: widget.min,
                  max: widget.max,
                  divisions: divisions,
                  onChanged: (next) {
                    if (widget.step > 0) {
                      final snapped = ((next - widget.min) / widget.step).round() * widget.step + widget.min;
                      widget.onChanged(double.parse(snapped.clamp(widget.min, widget.max).toStringAsFixed(4)));
                    } else {
                      widget.onChanged(next);
                    }
                  },
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class AppDialog extends StatelessWidget {
  final String title;
  final Widget child;
  final List<Widget>? actions;
  final double maxWidth;

  const AppDialog({
    super.key,
    required this.title,
    required this.child,
    this.actions,
    this.maxWidth = 480,
  });

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    final theme = Theme.of(context);
    return Dialog(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: maxWidth,
          maxHeight: MediaQuery.sizeOf(context).height * 0.88,
        ),
        child: Padding(
          padding: EdgeInsets.all(tokens.spaceLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close, size: 18),
                    tooltip: 'Close',
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
              SizedBox(height: tokens.spaceSm),
              Flexible(
                child: SingleChildScrollView(child: child),
              ),
              if (actions != null && actions!.isNotEmpty) ...[
                SizedBox(height: tokens.spaceMd),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    for (var i = 0; i < actions!.length; i++) ...[
                      if (i > 0) SizedBox(width: tokens.spaceSm),
                      actions![i],
                    ],
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class ContextActionItem {
  final IconData icon;
  final String label;
  final VoidCallback onSelected;
  final bool destructive;

  const ContextActionItem({
    required this.icon,
    required this.label,
    required this.onSelected,
    this.destructive = false,
  });
}

class ContextActionRegion extends StatelessWidget {
  final List<ContextActionItem> actions;
  final Widget child;
  final VoidCallback? onTap;

  const ContextActionRegion({
    super.key,
    required this.actions,
    required this.child,
    this.onTap,
  });

  Future<void> _showAt(BuildContext context, Offset globalPosition) async {
    if (actions.isEmpty) return;
    final overlay = Overlay.of(context).context.findRenderObject() as RenderBox;
    final position = RelativeRect.fromRect(
      Rect.fromLTWH(globalPosition.dx, globalPosition.dy, 1, 1),
      Offset.zero & overlay.size,
    );
    final theme = Theme.of(context);
    final chosen = await showMenu<int>(
      context: context,
      position: position,
      items: [
        for (var i = 0; i < actions.length; i++)
          PopupMenuItem<int>(
            value: i,
            height: 32,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  actions[i].icon,
                  size: 15,
                  color: actions[i].destructive ? theme.colorScheme.error : theme.colorScheme.onSurface,
                ),
                const SizedBox(width: 8),
                Text(
                  actions[i].label,
                  style: TextStyle(
                    fontSize: 13,
                    color: actions[i].destructive ? theme.colorScheme.error : null,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
    if (chosen != null) actions[chosen].onSelected();
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      onSecondaryTapDown: (details) => _showAt(context, details.globalPosition),
      onLongPressStart: (details) => _showAt(context, details.globalPosition),
      child: child,
    );
  }
}
