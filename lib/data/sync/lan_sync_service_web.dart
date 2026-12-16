import 'lan_sync_service.dart';

LanSyncService createPlatformLanSyncService() => WebLanSyncService();

class WebLanSyncService implements LanSyncService {
  @override
  Stream<List<SyncPeer>> get peersStream => const Stream.empty();

  @override
  List<SyncPeer> get currentPeers => const [];

  @override
  String? get error => null;

  @override
  Future<void> start({
    required String deviceId,
    required SyncSharedPayload Function() readShared,
  }) async {}

  @override
  Future<void> stop() async {}

  @override
  Future<SyncSharedPayload?> fetchFromPeer(String peerId) async => null;
}
