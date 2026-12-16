import 'window_service_stub.dart'
    if (dart.library.io) 'window_service_io.dart'
    if (dart.library.js_interop) 'window_service_web.dart' as impl;

Future<void> initDesktopWindow() => impl.initDesktopWindowImpl();
