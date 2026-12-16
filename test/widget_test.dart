import 'package:bocchi_tagger/app_shell.dart';
import 'package:bocchi_tagger/core/theme/app_theme.dart';
import 'package:bocchi_tagger/data/storage/app_repository_web.dart';
import 'package:bocchi_tagger/features/generate/resolution_picker.dart';
import 'package:bocchi_tagger/features/shared/app_providers.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('AppShell renders Generate, Gallery, and Suggest tabs cleanly', (tester) async {
    final repo = WebMemoryAppRepository();
    final bootstrap = await repo.init();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          repositoryProvider.overrideWithValue(repo),
          bootstrapProvider.overrideWithValue(bootstrap),
        ],
        child: MaterialApp(
          theme: buildAppTheme(),
          home: const AppShell(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Generate'), findsOneWidget);
    expect(find.text('Gallery'), findsOneWidget);
    expect(find.text('Suggest'), findsOneWidget);
  });

  testWidgets('ResolutionPicker H V S updates aspect ratio text and pixel size', (tester) async {
    final repo = WebMemoryAppRepository();
    final bootstrap = await repo.init();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          repositoryProvider.overrideWithValue(repo),
          bootstrapProvider.overrideWithValue(bootstrap),
        ],
        child: MaterialApp(
          theme: buildAppTheme(),
          home: const Scaffold(
            body: Padding(
              padding: EdgeInsets.all(12),
              child: ResolutionPicker(),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Starts at 832x1216 (portrait 2:3)
    expect(tester.widget<TextField>(find.byType(TextField).first).controller?.text, '2:3');

    await tester.tap(find.text('S'));
    await tester.pumpAndSettle();
    expect(tester.widget<TextField>(find.byType(TextField).first).controller?.text, '1:1');
    expect(find.text('1024 × 1024'), findsOneWidget);

    await tester.tap(find.text('H'));
    await tester.pumpAndSettle();
    expect(find.text('1216 × 832'), findsOneWidget);
    expect(tester.widget<TextField>(find.byType(TextField).first).controller?.text, '3:2');

    await tester.tap(find.text('V'));
    await tester.pumpAndSettle();
    expect(find.text('832 × 1216'), findsOneWidget);
    expect(tester.widget<TextField>(find.byType(TextField).first).controller?.text, '2:3');
  });
}
