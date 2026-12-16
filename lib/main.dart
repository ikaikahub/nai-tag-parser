import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app_shell.dart';
import 'core/platform/window_service.dart';
import 'core/theme/app_theme.dart';
import 'data/storage/app_repository.dart';
import 'features/shared/app_providers.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initDesktopWindow();

  final repo = createAppRepository();
  final bootstrap = await repo.init();

  runApp(
    ProviderScope(
      overrides: [
        repositoryProvider.overrideWithValue(repo),
        bootstrapProvider.overrideWithValue(bootstrap),
      ],
      child: const BocchiTaggerApp(),
    ),
  );
}

class BocchiTaggerApp extends StatelessWidget {
  const BocchiTaggerApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Bocchi Tagger',
      debugShowCheckedModeBanner: false,
      themeMode: ThemeMode.dark,
      darkTheme: buildAppTheme(),
      theme: buildAppTheme(),
      home: const AppShell(),
    );
  }
}
