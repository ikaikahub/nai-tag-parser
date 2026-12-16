import 'package:material_ui/material_ui.dart';

class AdaptiveSplitLayout extends StatefulWidget {
  final Widget sidebar;
  final Widget? sidebarFooter;
  final Widget body;
  final double sidebarWidth;
  final ValueChanged<double>? onSidebarWidthChanged;
  final bool collapsed;
  final ValueChanged<bool>? onCollapsedChanged;
  final String drawerLabel;

  const AdaptiveSplitLayout({
    super.key,
    required this.sidebar,
    this.sidebarFooter,
    required this.body,
    this.sidebarWidth = 384,
    this.onSidebarWidthChanged,
    this.collapsed = false,
    this.onCollapsedChanged,
    this.drawerLabel = 'Controls',
  });

  @override
  State<AdaptiveSplitLayout> createState() => _AdaptiveSplitLayoutState();
}

class _AdaptiveSplitLayoutState extends State<AdaptiveSplitLayout> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  double? _draggingWidth;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDesktop = MediaQuery.sizeOf(context).width >= 768;

    Widget buildSidebarContent() {
      return Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(10),
              child: widget.sidebar,
            ),
          ),
          if (widget.sidebarFooter != null)
            Container(
              decoration: BoxDecoration(
                border: Border(top: BorderSide(color: theme.colorScheme.outlineVariant)),
                color: theme.colorScheme.surfaceContainerLow,
              ),
              padding: const EdgeInsets.all(10),
              child: widget.sidebarFooter,
            ),
        ],
      );
    }

    if (!isDesktop) {
      return Scaffold(
        key: _scaffoldKey,
        drawer: Drawer(
          width: 340,
          child: SafeArea(child: buildSidebarContent()),
        ),
        body: Stack(
          children: [
            widget.body,
            Positioned(
              left: 8,
              top: 8,
              child: FilledButton.tonalIcon(
                onPressed: () => _scaffoldKey.currentState?.openDrawer(),
                icon: const Icon(Icons.tune, size: 16),
                label: Text(widget.drawerLabel),
              ),
            ),
          ],
        ),
      );
    }

    final width = (_draggingWidth ?? widget.sidebarWidth).clamp(280.0, 620.0);

    return Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!widget.collapsed)
          SizedBox(
            width: width,
            child: Container(
              color: theme.colorScheme.surfaceContainerLow,
              child: buildSidebarContent(),
            ),
          ),
        // Resize / collapse handle
        MouseRegion(
          cursor: widget.collapsed ? SystemMouseCursors.click : SystemMouseCursors.resizeLeftRight,
          child: GestureDetector(
            onHorizontalDragUpdate: widget.collapsed
                ? null
                : (details) {
                    setState(() {
                      _draggingWidth = ((_draggingWidth ?? widget.sidebarWidth) + details.delta.dx)
                          .clamp(280.0, 620.0);
                    });
                  },
            onHorizontalDragEnd: (_) {
              if (_draggingWidth != null) {
                widget.onSidebarWidthChanged?.call(_draggingWidth!);
                setState(() => _draggingWidth = null);
              }
            },
            child: Container(
              width: 14,
              decoration: BoxDecoration(
                border: Border(
                  left: BorderSide(color: theme.colorScheme.outlineVariant),
                  right: BorderSide(color: theme.colorScheme.outlineVariant),
                ),
                color: theme.colorScheme.surface,
              ),
              child: Center(
                child: IconButton(
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(minWidth: 14, minHeight: 48),
                  tooltip: widget.collapsed ? 'Show sidebar' : 'Hide sidebar',
                  icon: Icon(
                    widget.collapsed ? Icons.chevron_right : Icons.chevron_left,
                    size: 14,
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                  onPressed: () => widget.onCollapsedChanged?.call(!widget.collapsed),
                ),
              ),
            ),
          ),
        ),
        Expanded(child: widget.body),
      ],
    );
  }
}
