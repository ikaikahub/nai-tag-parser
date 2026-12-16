import 'package:material_ui/material_ui.dart';

import '../../domain/prompt_parser.dart';

@immutable
class AppTokens extends ThemeExtension<AppTokens> {
  final double spaceXs;
  final double spaceSm;
  final double spaceMd;
  final double spaceLg;
  final double radiusSm;
  final double radiusMd;
  final double radiusLg;
  final double controlHeight;

  final Color markerColor;
  final Color emphasisColor;
  final Color disabledTextColor;
  final List<Color> characterColors;
  final Map<TagCategory, Color?> tagCategoryColors;

  const AppTokens({
    this.spaceXs = 4,
    this.spaceSm = 8,
    this.spaceMd = 12,
    this.spaceLg = 16,
    this.radiusSm = 4,
    this.radiusMd = 6,
    this.radiusLg = 8,
    this.controlHeight = 34,
    required this.markerColor,
    required this.emphasisColor,
    required this.disabledTextColor,
    required this.characterColors,
    required this.tagCategoryColors,
  });

  static const AppTokens dark = AppTokens(
    markerColor: Color(0xFF7DD3FC),
    emphasisColor: Color(0xFFFBBF24),
    disabledTextColor: Color(0xFF6B7280),
    characterColors: [
      Color(0xFF34D399),
      Color(0xFF60A5FA),
      Color(0xFFF472B6),
      Color(0xFFA78BFA),
      Color(0xFFFB923C),
      Color(0xFF2DD4BF),
    ],
    tagCategoryColors: {
      TagCategory.tag: Color(0xFF009BE6),
      TagCategory.artist: Color(0xFFFF8A8B),
      TagCategory.copyright: Color(0xFFC797FF),
      TagCategory.character: Color(0xFF35C64A),
      TagCategory.meta: Color(0xFFEAD084),
      TagCategory.rating: null,
    },
  );

  Color characterColor(int number) => characterColors[number % characterColors.length];

  @override
  AppTokens copyWith({
    Color? markerColor,
    Color? emphasisColor,
    Color? disabledTextColor,
    List<Color>? characterColors,
    Map<TagCategory, Color?>? tagCategoryColors,
  }) =>
      AppTokens(
        spaceXs: spaceXs,
        spaceSm: spaceSm,
        spaceMd: spaceMd,
        spaceLg: spaceLg,
        radiusSm: radiusSm,
        radiusMd: radiusMd,
        radiusLg: radiusLg,
        controlHeight: controlHeight,
        markerColor: markerColor ?? this.markerColor,
        emphasisColor: emphasisColor ?? this.emphasisColor,
        disabledTextColor: disabledTextColor ?? this.disabledTextColor,
        characterColors: characterColors ?? this.characterColors,
        tagCategoryColors: tagCategoryColors ?? this.tagCategoryColors,
      );

  @override
  AppTokens lerp(ThemeExtension<AppTokens>? other, double t) {
    if (other is! AppTokens) return this;
    return AppTokens(
      markerColor: Color.lerp(markerColor, other.markerColor, t)!,
      emphasisColor: Color.lerp(emphasisColor, other.emphasisColor, t)!,
      disabledTextColor: Color.lerp(disabledTextColor, other.disabledTextColor, t)!,
      characterColors: characterColors,
      tagCategoryColors: tagCategoryColors,
    );
  }
}

extension AppTokensContext on BuildContext {
  AppTokens get tokens => Theme.of(this).extension<AppTokens>() ?? AppTokens.dark;
}

ThemeData buildAppTheme() {
  const tokens = AppTokens.dark;
  const scheme = ColorScheme(
    brightness: Brightness.dark,
    primary: Color(0xFFEC7FA9),
    onPrimary: Color(0xFF1F0A14),
    primaryContainer: Color(0xFF562038),
    onPrimaryContainer: Color(0xFFFFD8E6),
    secondary: Color(0xFF93C5FD),
    onSecondary: Color(0xFF0A1B2E),
    secondaryContainer: Color(0xFF21344A),
    onSecondaryContainer: Color(0xFFD6E9FF),
    tertiary: Color(0xFFFBBF24),
    onTertiary: Color(0xFF281B00),
    error: Color(0xFFF87171),
    onError: Color(0xFF2B0808),
    surface: Color(0xFF121418),
    onSurface: Color(0xFFE5E7EB),
    surfaceContainerLowest: Color(0xFF0D0F12),
    surfaceContainerLow: Color(0xFF161920),
    surfaceContainer: Color(0xFF1C2028),
    surfaceContainerHigh: Color(0xFF232833),
    surfaceContainerHighest: Color(0xFF2B313E),
    onSurfaceVariant: Color(0xFF9CA3AF),
    outline: Color(0xFF374151),
    outlineVariant: Color(0xFF262B35),
  );

  final shapeMd = RoundedRectangleBorder(borderRadius: BorderRadius.circular(tokens.radiusMd));

  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    colorScheme: scheme,
    scaffoldBackgroundColor: scheme.surface,
    visualDensity: VisualDensity.compact,
    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
    extensions: const [tokens],
    dividerTheme: DividerThemeData(color: scheme.outlineVariant, thickness: 1, space: 1),
    cardTheme: CardThemeData(
      color: scheme.surfaceContainerLow,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(tokens.radiusLg),
        side: BorderSide(color: scheme.outlineVariant),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: scheme.surfaceContainerLow,
      elevation: 4,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(tokens.radiusLg),
        side: BorderSide(color: scheme.outlineVariant),
      ),
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      titleTextStyle: TextStyle(
        color: scheme.onSurface,
        fontSize: 15,
        fontWeight: FontWeight.w600,
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      isDense: true,
      filled: true,
      fillColor: scheme.surfaceContainerLowest,
      constraints: BoxConstraints(minHeight: tokens.controlHeight),
      contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(tokens.radiusMd),
        borderSide: BorderSide(color: scheme.outlineVariant),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(tokens.radiusMd),
        borderSide: BorderSide(color: scheme.outlineVariant),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(tokens.radiusMd),
        borderSide: BorderSide(color: scheme.primary, width: 1.5),
      ),
      hintStyle: TextStyle(color: scheme.onSurfaceVariant.withValues(alpha: 0.65), fontSize: 13),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        shape: shapeMd,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 0),
        minimumSize: Size(0, tokens.controlHeight),
        maximumSize: Size(double.infinity, tokens.controlHeight),
        textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        shape: shapeMd,
        side: BorderSide(color: scheme.outlineVariant),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 0),
        minimumSize: Size(0, tokens.controlHeight),
        maximumSize: Size(double.infinity, tokens.controlHeight),
        textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        shape: shapeMd,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 0),
        minimumSize: const Size(0, 26),
        textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
      ),
    ),
    iconButtonTheme: IconButtonThemeData(
      style: IconButton.styleFrom(
        shape: shapeMd,
        padding: const EdgeInsets.all(6),
        minimumSize: const Size(30, 30),
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        shape: WidgetStatePropertyAll(shapeMd),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 8, vertical: 0)),
        minimumSize: WidgetStatePropertyAll(Size(0, tokens.controlHeight)),
        maximumSize: WidgetStatePropertyAll(Size(double.infinity, tokens.controlHeight)),
        textStyle: const WidgetStatePropertyAll(TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
        visualDensity: VisualDensity.compact,
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        side: WidgetStatePropertyAll(BorderSide(color: scheme.outlineVariant)),
      ),
    ),
    chipTheme: ChipThemeData(
      shape: shapeMd,
      side: BorderSide(color: scheme.outlineVariant),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      labelPadding: const EdgeInsets.symmetric(horizontal: 4),
    ),
    sliderTheme: SliderThemeData(
      trackHeight: 4,
      thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 7),
      overlayShape: const RoundSliderOverlayShape(overlayRadius: 12),
      tickMarkShape: SliderTickMarkShape.noTickMark,
      activeTrackColor: scheme.primary,
      inactiveTrackColor: scheme.surfaceContainerHighest,
    ),
    switchTheme: const SwitchThemeData(
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
    ),
    checkboxTheme: CheckboxThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(tokens.radiusSm)),
      visualDensity: VisualDensity.compact,
    ),
    popupMenuTheme: PopupMenuThemeData(
      color: scheme.surfaceContainerHigh,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(tokens.radiusMd),
        side: BorderSide(color: scheme.outlineVariant),
      ),
      elevation: 4,
    ),
    menuTheme: MenuThemeData(
      style: MenuStyle(
        backgroundColor: WidgetStatePropertyAll(scheme.surfaceContainerHigh),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(tokens.radiusMd),
            side: BorderSide(color: scheme.outlineVariant),
          ),
        ),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(vertical: 4)),
        elevation: const WidgetStatePropertyAll(6),
      ),
    ),
    menuButtonTheme: MenuButtonThemeData(
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, 30)),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 10, vertical: 4)),
        textStyle: const WidgetStatePropertyAll(TextStyle(fontSize: 13, fontWeight: FontWeight.w400)),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      shape: shapeMd,
      backgroundColor: scheme.surfaceContainerHigh,
      contentTextStyle: TextStyle(color: scheme.onSurface, fontSize: 13),
    ),
    navigationBarTheme: NavigationBarThemeData(
      height: 54,
      backgroundColor: scheme.surfaceContainerLow,
      indicatorShape: shapeMd,
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
    ),
    tooltipTheme: TooltipThemeData(
      decoration: BoxDecoration(
        color: scheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(tokens.radiusSm),
        border: Border.all(color: scheme.outlineVariant),
      ),
      textStyle: TextStyle(color: scheme.onSurface, fontSize: 12),
    ),
  );
}
