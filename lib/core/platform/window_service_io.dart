import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:window_manager/window_manager.dart';

Future<void> initDesktopWindowImpl() async {
  if (!(Platform.isWindows || Platform.isLinux || Platform.isMacOS)) return;
  await windowManager.ensureInitialized();
  const options = WindowOptions(
    title: 'Bocchi Tagger',
    size: Size(1280, 820),
    minimumSize: Size(680, 520),
    center: true,
  );
  await windowManager.waitUntilReadyToShow(options, () async {
    await windowManager.show();
    await windowManager.focus();
  });
}
