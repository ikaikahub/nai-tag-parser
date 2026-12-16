import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:bonsoir/bonsoir.dart';
import 'package:http/http.dart' as http;

import 'lan_sync_service.dart';

const int _syncPort = 8199;
const String _serviceType = '_bocchitagger._tcp';

LanSyncService createPlatformLanSyncService() => IoLanSyncService();

class IoLanSyncService implements LanSyncService {
  final StreamController<List<SyncPeer>> _peersController = StreamController<List<SyncPeer>>.broadcast();
  final Map<String, SyncPeer> _peers = {};
  final http.Client _http = http.Client();

  HttpServer? _server;
  BonsoirBroadcast? _broadcast;
  BonsoirDiscovery? _discovery;
  StreamSubscription<BonsoirDiscoveryEvent>? _discoverySub;
  String? _deviceId;
  String? _error;

  @override
  Stream<List<SyncPeer>> get peersStream => _peersController.stream;

  @override
  List<SyncPeer> get currentPeers => _peers.values.toList();

  @override
  String? get error => _error;

  String _deviceName() {
    if (Platform.isWindows) {
      return Platform.environment['COMPUTERNAME'] ?? 'Bocchi Tagger';
    }
    return Platform.localHostname.isNotEmpty ? Platform.localHostname : 'Bocchi Tagger';
  }

  void _emitPeers() {
    if (!_peersController.isClosed) {
      _peersController.add(currentPeers);
    }
  }

  @override
  Future<void> start({
    required String deviceId,
    required SyncSharedPayload Function() readShared,
  }) async {
    await stop();
    _deviceId = deviceId;
    _error = null;
    try {
      final server = await HttpServer.bind(InternetAddress.anyIPv4, _syncPort, shared: true);
      _server = server;
      server.listen((req) async {
        if (req.uri.path == '/shared') {
          final payload = readShared().toJson();
          req.response.statusCode = HttpStatus.ok;
          req.response.headers.contentType = ContentType.json;
          req.response.write(jsonEncode(payload));
        } else {
          req.response.statusCode = HttpStatus.notFound;
        }
        await req.response.close();
      });

      final service = BonsoirService(
        name: '${_deviceName()}-$deviceId',
        type: _serviceType,
        port: _syncPort,
        attributes: {'id': deviceId, 'name': _deviceName()},
      );
      final broadcast = BonsoirBroadcast(service: service, printLogs: false);
      _broadcast = broadcast;
      await broadcast.initialize();
      await broadcast.start();

      final discovery = BonsoirDiscovery(type: _serviceType, printLogs: false);
      _discovery = discovery;
      await discovery.initialize();
      _discoverySub = discovery.eventStream?.listen((event) {
        if (event is BonsoirDiscoveryServiceFoundEvent) {
          discovery.serviceResolver.resolveService(event.service);
        } else if (event is BonsoirDiscoveryServiceResolvedEvent ||
            event is BonsoirDiscoveryServiceUpdatedEvent) {
          final svc = event.service!;
          final id = svc.attributes['id'];
          final host = svc.host;
          if (id == null || id.isEmpty || id == _deviceId || host == null || host.isEmpty) return;
          final name = svc.attributes['name'] ?? svc.name;
          _peers[id] = SyncPeer(id: id, name: name, host: host, port: svc.port);
          _emitPeers();
        } else if (event is BonsoirDiscoveryServiceLostEvent) {
          final id = event.service.attributes['id'];
          if (id != null && _peers.remove(id) != null) _emitPeers();
        }
      });
      await discovery.start();
    } catch (e) {
      _error = e.toString();
      await stop();
    }
  }

  @override
  Future<void> stop() async {
    await _discoverySub?.cancel();
    _discoverySub = null;
    await _discovery?.stop().catchError((_) {});
    _discovery = null;
    await _broadcast?.stop().catchError((_) {});
    _broadcast = null;
    await _server?.close(force: true).catchError((_) {});
    _server = null;
    if (_peers.isNotEmpty) {
      _peers.clear();
      _emitPeers();
    }
  }

  @override
  Future<SyncSharedPayload?> fetchFromPeer(String peerId) async {
    final peer = _peers[peerId];
    if (peer == null) return null;
    final res = await _http
        .get(Uri.http('${peer.host}:${peer.port}', '/shared'))
        .timeout(const Duration(seconds: 10));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw HttpException('Peer answered ${res.statusCode}');
    }
    final decoded = jsonDecode(res.body);
    if (decoded is! Map<String, dynamic>) return null;
    return SyncSharedPayload.fromJson(decoded);
  }
}
