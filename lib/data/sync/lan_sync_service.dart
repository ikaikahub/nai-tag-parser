import 'dart:async';

import '../../domain/overlay_engine.dart';
import '../../domain/presets.dart';
import 'lan_sync_service_stub.dart'
    if (dart.library.io) 'lan_sync_service_io.dart'
    if (dart.library.js_interop) 'lan_sync_service_web.dart' as impl;

class SyncPeer {
  final String id;
  final String name;
  final String host;
  final int port;

  const SyncPeer({
    required this.id,
    required this.name,
    required this.host,
    required this.port,
  });
}

class SyncSharedPayload {
  final List<OverlayItem> overlays;
  final List<String> comfyAddresses;
  final List<String> promptBlacklist;
  final CustomPresetsConfig customPresets;
  final String? apiKey;
  final Map<String, String> loraAliases;
  final Map<String, double> loraStrengths;

  const SyncSharedPayload({
    required this.overlays,
    required this.comfyAddresses,
    required this.promptBlacklist,
    required this.customPresets,
    required this.apiKey,
    required this.loraAliases,
    required this.loraStrengths,
  });

  factory SyncSharedPayload.fromJson(Map<String, dynamic> json) {
    final rawOverlays = json['overlays'] as List<dynamic>? ?? const [];
    final rawAliases = json['loraAliases'] as Map<String, dynamic>? ?? const {};
    final rawStrengths = json['loraStrengths'] as Map<String, dynamic>? ?? const {};
    return SyncSharedPayload(
      overlays: rawOverlays.whereType<Map<String, dynamic>>().map(OverlayItem.fromJson).toList(),
      comfyAddresses: (json['comfyAddresses'] as List<dynamic>?)?.cast<String>() ?? const [],
      promptBlacklist: (json['promptBlacklist'] as List<dynamic>?)?.cast<String>() ?? const [],
      customPresets: CustomPresetsConfig.fromJson(json['customPresets'] as Map<String, dynamic>?),
      apiKey: json['apiKey'] as String?,
      loraAliases: rawAliases.map((k, v) => MapEntry(k, v.toString())),
      loraStrengths: rawStrengths.map((k, v) => MapEntry(k, (v as num).toDouble())),
    );
  }

  Map<String, dynamic> toJson() => {
        'overlays': overlays.map((o) => o.toJson()).toList(),
        'comfyAddresses': comfyAddresses,
        'promptBlacklist': promptBlacklist,
        'customPresets': customPresets.toJson(),
        'apiKey': apiKey,
        'loraAliases': loraAliases,
        'loraStrengths': loraStrengths,
      };
}

class SyncAdditions {
  final List<OverlayItem> overlays;
  final List<OverlayItem> changedOverlays;
  final List<String> comfyAddresses;
  final List<String> promptBlacklist;
  final CustomPresetsConfig customPresets;
  final String? apiKey;
  final Map<String, String> loraAliases;
  final Map<String, String> changedLoraAliases;

  const SyncAdditions({
    required this.overlays,
    required this.changedOverlays,
    required this.comfyAddresses,
    required this.promptBlacklist,
    required this.customPresets,
    required this.apiKey,
    required this.loraAliases,
    required this.changedLoraAliases,
  });

  int get newCount =>
      overlays.length +
      comfyAddresses.length +
      promptBlacklist.length +
      customPresets.novelAiQuality.length +
      customPresets.novelAiUc.length +
      customPresets.comfyQuality.length +
      customPresets.comfyUc.length +
      (apiKey != null ? 1 : 0) +
      loraAliases.length;

  int get changeCount => changedOverlays.length + changedLoraAliases.length;
}

abstract class LanSyncService {
  Stream<List<SyncPeer>> get peersStream;
  List<SyncPeer> get currentPeers;
  String? get error;

  Future<void> start({
    required String deviceId,
    required SyncSharedPayload Function() readShared,
  });
  Future<void> stop();
  Future<SyncSharedPayload?> fetchFromPeer(String peerId);
}

LanSyncService createLanSyncService() => impl.createPlatformLanSyncService();
