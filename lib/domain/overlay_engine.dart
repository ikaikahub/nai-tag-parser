import 'prompt_markers.dart';
import 'prompt_parser.dart';
import 'tags.dart';

enum OverlayKind { character, template, tags }

enum OverlayType { template, female, male, other, tags }

bool isCharacterOverlayType(OverlayType type) =>
    type == OverlayType.female || type == OverlayType.male || type == OverlayType.other;

OverlayKind overlayKindFromType(OverlayType type) {
  switch (type) {
    case OverlayType.template:
      return OverlayKind.template;
    case OverlayType.female:
    case OverlayType.male:
    case OverlayType.other:
      return OverlayKind.character;
    case OverlayType.tags:
      return OverlayKind.tags;
  }
}

OverlayType overlayTypeFromItem(OverlayItem item) {
  switch (item.kind) {
    case OverlayKind.template:
      return OverlayType.template;
    case OverlayKind.tags:
      return OverlayType.tags;
    case OverlayKind.character:
      switch (item.gender) {
        case Gender.female:
          return OverlayType.female;
        case Gender.male:
          return OverlayType.male;
        case Gender.other:
        case null:
          return OverlayType.other;
      }
  }
}

class LoraChoice {
  final String file;
  final double strength;

  const LoraChoice({required this.file, required this.strength});

  factory LoraChoice.fromJson(Map<String, dynamic> json) => LoraChoice(
        file: json['file'] as String? ?? '',
        strength: (json['strength'] as num?)?.toDouble() ?? 1.0,
      );

  Map<String, dynamic> toJson() => {'file': file, 'strength': strength};

  LoraChoice copyWith({String? file, double? strength}) => LoraChoice(
        file: file ?? this.file,
        strength: strength ?? this.strength,
      );

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is LoraChoice && other.file == file && other.strength == strength;

  @override
  int get hashCode => Object.hash(file, strength);
}

class OverlayItem {
  final String id;
  final String name;
  final String text;
  final OverlayKind kind;
  final Gender? gender;
  final int lastUsed;
  final LoraChoice? lora;

  const OverlayItem({
    required this.id,
    required this.name,
    required this.text,
    required this.kind,
    this.gender,
    this.lastUsed = 0,
    this.lora,
  });

  OverlayItem copyWith({
    String? id,
    String? name,
    String? text,
    OverlayKind? kind,
    Gender? Function()? gender,
    int? lastUsed,
    LoraChoice? Function()? lora,
  }) =>
      OverlayItem(
        id: id ?? this.id,
        name: name ?? this.name,
        text: text ?? this.text,
        kind: kind ?? this.kind,
        gender: gender != null ? gender() : this.gender,
        lastUsed: lastUsed ?? this.lastUsed,
        lora: lora != null ? lora() : this.lora,
      );

  factory OverlayItem.fromJson(Map<String, dynamic> json) {
    final rawText = fromOldSyntax(json['text'] as String? ?? '');
    final rawKind = json['kind'] as String?;
    final rawGender = json['gender'] as String?;
    Gender? parsedGender;
    if (rawGender == 'female') parsedGender = Gender.female;
    if (rawGender == 'male') parsedGender = Gender.male;
    if (rawGender == 'other') parsedGender = Gender.other;

    OverlayKind kind;
    String text;
    if (rawKind == 'character') {
      kind = OverlayKind.character;
      text = rawText;
    } else if (rawKind == 'template') {
      kind = OverlayKind.template;
      text = rawText;
      parsedGender = null;
    } else if (rawKind == 'tags') {
      kind = OverlayKind.tags;
      text = rawText;
      parsedGender = null;
    } else if (parsedGender != null) {
      kind = OverlayKind.character;
      text = characterTags(rawText);
    } else if (hasOldPlaceholder(rawText)) {
      kind = OverlayKind.template;
      text = fromPlaceholderTemplate(rawText);
      parsedGender = null;
    } else {
      kind = OverlayKind.tags;
      text = rawText;
      parsedGender = null;
    }

    final rawLora = json['lora'];
    final LoraChoice? lora = rawLora is Map<String, dynamic> && (rawLora['file'] as String? ?? '').isNotEmpty
        ? LoraChoice.fromJson(rawLora)
        : null;

    return OverlayItem(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? 'Unnamed',
      text: text,
      kind: kind,
      gender: parsedGender,
      lastUsed: (json['lastUsed'] as num?)?.toInt() ?? 0,
      lora: lora,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'text': text,
        'kind': kind.name,
        'gender': gender?.name,
        'lastUsed': lastUsed,
        if (lora != null) 'lora': lora!.toJson(),
      };
}

class PreparedOverlayItem {
  final OverlayItem overlay;
  final String displayText;
  final int tagCount;
  final bool on;
  final ({int added, int removed})? changes;

  const PreparedOverlayItem({
    required this.overlay,
    required this.displayText,
    required this.tagCount,
    required this.on,
    required this.changes,
  });
}

class OverlaySuggestion {
  final String key;
  final String name;
  final OverlayType type;
  final String tags;
  final String Function(String text, String savedName) convert;

  const OverlaySuggestion({
    required this.key,
    required this.name,
    required this.type,
    required this.tags,
    required this.convert,
  });
}

OverlayItem? overlayByName(List<OverlayItem> overlays, String name) {
  for (final overlay in overlays) {
    if (overlay.name == name) return overlay;
  }
  return null;
}

OverlayItem? characterOverlayNamed(List<OverlayItem> overlays, String name) {
  final overlay = overlayByName(overlays, name);
  return overlay?.kind == OverlayKind.character ? overlay : null;
}

String uniqueOverlayName(List<OverlayItem> overlays, String baseName, {OverlayItem? excluding}) {
  final taken = overlays.where((o) => !identical(o, excluding) && o.id != excluding?.id).map((o) => o.name).toSet();
  var candidate = baseName;
  for (var n = 2; taken.contains(candidate); n++) {
    candidate = '$baseName $n';
  }
  return candidate;
}

String toStoredOverlayRefs(String text, List<OverlayItem> overlays) {
  return renameSpans(text, (name) {
    final found = overlayByName(overlays, name);
    return found != null ? '@${found.id}' : null;
  });
}

String fromStoredOverlayRefs(String text, List<OverlayItem> overlays) {
  final byAtId = <String, String>{
    for (final overlay in overlays) '@${overlay.id}': overlay.name,
  };
  return renameSpans(text, (name) => byAtId[name]);
}

({int? typedLine, String typed, int partsEnd, int end}) _characterLines(List<String> lines, int headerLine) {
  final hasTypedLine = headerLine + 1 < lines.length && PromptMarkers.characterLine.hasMatch(lines[headerLine + 1]);
  final typedLine = hasTypedLine ? headerLine + 1 : null;
  var end = (typedLine ?? headerLine) + 1;
  while (end < lines.length && PromptMarkers.continuesCharacter.hasMatch(lines[end])) {
    end++;
  }
  final typed = typedLine == null ? '' : lines[typedLine].replaceFirst(PromptMarkers.characterLine, '').trim();
  return (typedLine: typedLine, typed: typed, partsEnd: (typedLine ?? headerLine) + 1, end: end);
}

String withSavedCharacterTags(String text, List<OverlayItem> overlays) {
  final lines = text.split('\n');
  final headers = characterHeaders(text);
  for (var i = headers.length - 1; i >= 0; i--) {
    final header = headers[i];
    final overlay = characterOverlayNamed(overlays, header.name);
    if (overlay == null) continue;
    final saved = fromStoredOverlayRefs(overlay.text, overlays);
    final info = _characterLines(lines, header.line);
    final savedKeys = extractTagKeys(saved);
    if (extractTagKeys(info.typed).any(savedKeys.contains)) continue;
    final merged = characterTags('${PromptMarkers.character} $saved\n${PromptMarkers.character} ${info.typed}');
    if (info.typedLine == null) {
      lines.insert(header.line + 1, '${PromptMarkers.character} $merged'.trimRight());
    } else {
      final indent = RegExp(r'^\s*').firstMatch(lines[info.typedLine!])?.group(0) ?? '';
      lines[info.typedLine!] = '$indent${PromptMarkers.character} $merged'.trimRight();
    }
  }
  return lines.join('\n');
}

String characterCount(String text, List<OverlayItem> overlays, [List<PromptBlock>? parsedBlocks]) {
  final blocks = parsedBlocks ?? parsePrompt(text).blocks;
  if (hasCountTag(blocks)) return '';
  final characters = blocks.where(
    (block) => block.character && (block.characterOverlay != null || block.hasContent),
  );
  final genders = characters.map((block) {
    if (block.characterOverlay != null) {
      return characterOverlayNamed(overlays, block.characterOverlay!)?.gender;
    }
    return genderOf(parseTags(block.positive));
  }).toList();
  return countTags(genders);
}

String expandOverlays(String text, List<OverlayItem> overlays) {
  final count = characterCount(text, overlays);
  final lines = text.split('\n');
  final headers = characterHeaders(text);
  for (var i = headers.length - 1; i >= 0; i--) {
    final header = headers[i];
    final overlay = characterOverlayNamed(overlays, header.name);
    final info = _characterLines(lines, header.line);
    final word = overlay?.gender != null ? genderWord[overlay!.gender!]! : '';
    final replacement = '${PromptMarkers.character} ${joinTags([word, info.typed])}'.trimRight();
    lines.replaceRange(header.line, (info.typedLine ?? header.line) + 1, [replacement]);
  }
  final expanded = lines.join('\n');
  return count.isNotEmpty ? withCountTags(expanded, count) : expanded;
}

bool _hasTags(String line) => extractTagKeys(line).isNotEmpty;

bool _inTemplate(String text, int offset) =>
    overlaySpans(text).any((span) => span.marker == PromptMarkers.template && span.start <= offset && offset < span.end);

/// Places a character overlay into the first empty `/c` slot if present, else the first free `/x` slot, else at the end.
String withCharacterOverlay(
  String text,
  String name,
  List<OverlayItem> overlays, {
  String? tagsOverride,
}) {
  final saved = tagsOverride ?? fromStoredOverlayRefs(characterOverlayNamed(overlays, name)?.text ?? '', overlays);
  final counted = withCountTags(text, '');
  final own = [
    '${PromptMarkers.characterOverlay} $name',
    [PromptMarkers.character, if (saved.trim().isNotEmpty) saved.trim()].join(' '),
  ];

  final blocks = parsePrompt(counted).blocks;

  // 1. Fill the first existing empty `/c` slot in-place.
  for (final block in blocks) {
    if (!block.isEmptyCharacterSlot) continue;
    final lines = counted.split('\n');
    final line = lines[block.startLine];
    final markerMatch = RegExp(r'/c(?=[\s,]|$)').firstMatch(line);
    if (markerMatch == null) continue;

    final beforeMarker = line.substring(0, markerMatch.start).trimRight();
    final afterMarker = line.substring(markerMatch.end).trimLeft();

    if (beforeMarker.isEmpty) {
      final replacement = <String>[
        own[0],
        own[1],
        if (afterMarker.isNotEmpty) afterMarker,
      ];
      lines.replaceRange(block.startLine, block.startLine + 1, replacement);
    } else {
      final replacement = <String>[
        beforeMarker,
        own[0],
        own[1],
        if (afterMarker.isNotEmpty) afterMarker,
      ];
      lines.replaceRange(block.startLine, block.startLine + 1, replacement);
    }
    return lines.join('\n');
  }

  // 2. Fall back to the first free `/x` slot (e.g. inside a template).
  for (final block in blocks) {
    if (!block.freeSlot) continue;
    final lines = counted.split('\n');
    lines.insertAll(block.startLine, own);
    return lines.join('\n');
  }

  // 3. Otherwise append a new character block with an empty `/x ` extras line.
  return [withoutBlankEnd(counted), [...own, '${PromptMarkers.extras} '].join('\n')]
      .where((part) => part.trim().isNotEmpty)
      .join('\n\n');
}

String withoutCharacterOverlay(String text, String name) {
  CharacterHeader? header;
  for (final each in characterHeaders(text)) {
    if (each.name == name) {
      header = each;
      break;
    }
  }
  if (header == null) return text;

  final lines = text.split('\n');
  final info = _characterLines(lines, header.line);
  final keepsExtras = _inTemplate(text, header.start) || lines.sublist(info.partsEnd, info.end).any(_hasTags);
  lines.removeRange(header.line, keepsExtras ? info.partsEnd : info.end);
  return withoutBlankEnd(lines.join('\n').replaceAll(RegExp(r'\n{3,}'), '\n\n')).trimLeft();
}

String toggleCharacterOverlay(String text, OverlayItem overlay, List<OverlayItem> overlays, bool on) {
  return on ? withCharacterOverlay(text, overlay.name, overlays) : withoutCharacterOverlay(text, overlay.name);
}

String toggleTagsOverlay(String text, OverlayItem overlay, List<OverlayItem> overlays, bool on) {
  return on
      ? withOverlay(text, overlay.name, fromStoredOverlayRefs(overlay.text, overlays))
      : withoutOverlay(text, overlay.name);
}

String pickTemplateOverlay(String text, OverlayItem? template, List<OverlayItem> overlays) {
  var next = text;
  while (true) {
    OverlaySpan? existing;
    for (final span in overlaySpans(next)) {
      if (span.marker == PromptMarkers.template) {
        existing = span;
        break;
      }
    }
    if (existing == null) break;

    final lines = next.split('\n');
    final extracted = <({String name, String typed})>[];
    for (final header in characterHeaders(next)) {
      if (existing.start <= header.start && header.start < existing.end) {
        extracted.add((name: header.name, typed: _characterLines(lines, header.line).typed));
      }
    }
    next = withoutOverlay(next, existing.name);
    for (final character in extracted) {
      next = withCharacterOverlay(next, character.name, overlays, tagsOverride: character.typed);
    }
  }

  if (template == null) return next;
  next = withOverlay(
    next,
    template.name,
    fromStoredOverlayRefs(template.text, overlays),
    marker: PromptMarkers.template,
  );

  final lines = next.split('\n');
  final movable = characterHeaders(next).where((header) {
    final info = _characterLines(lines, header.line);
    return !_inTemplate(next, header.start) && !lines.sublist(info.partsEnd, info.end).any(_hasTags);
  }).toList();

  for (final header in movable) {
    if (!parsePrompt(next).blocks.any((block) => block.freeSlot)) break;
    CharacterHeader? current;
    for (final h in characterHeaders(next)) {
      if (h.name == header.name) {
        current = h;
        break;
      }
    }
    if (current == null) continue;
    final typed = _characterLines(next.split('\n'), current.line).typed;
    next = withCharacterOverlay(withoutCharacterOverlay(next, header.name), header.name, overlays, tagsOverride: typed);
  }
  return next;
}

String asTemplateBody(String body) {
  final lines = body.split('\n');
  final headers = characterHeaders(body);
  for (var i = headers.length - 1; i >= 0; i--) {
    final header = headers[i];
    final info = _characterLines(lines, header.line);
    lines.removeRange(header.line, info.partsEnd);
  }
  return withCountTags(lines.join('\n'), '').trim();
}

({String insert, int caret})? overlayLinesAt(String text, int caret, List<OverlayItem> overlays) {
  if (caret <= 0 || caret > text.length || text[caret - 1] != '\n') return null;
  final prevNewline = caret >= 2 ? text.lastIndexOf('\n', caret - 2) : -1;
  final lineStart = prevNewline + 1;
  final line = text.substring(lineStart, caret - 1);
  final after = text.substring(caret).split('\n');
  final current = after.isNotEmpty ? after[0] : '';
  final following = after.length > 1 ? after[1] : '';
  if (current.trim().isNotEmpty) return null;

  final charName = headerName(line);
  if (charName != null) {
    if (characterOverlayNamed(overlays, charName) == null ||
        PromptMarkers.continuesCharacterOverlay.hasMatch(following)) {
      return null;
    }
    final saved = fromStoredOverlayRefs(characterOverlayNamed(overlays, charName)!.text, overlays);
    final own = [PromptMarkers.character, if (saved.trim().isNotEmpty) saved.trim()].join(' ');
    final insert = '$own\n${PromptMarkers.extras} ';
    return (insert: insert, caret: caret + insert.length);
  }

  final tokens = overlayTokens(line);
  if (tokens.length != 1 || tokens.first.name == null) return null;
  final token = tokens.first;
  final overlay = overlayByName(overlays, token.name!);
  if (overlay == null) return null;
  final expectedKind = token.marker == PromptMarkers.template ? OverlayKind.template : OverlayKind.tags;
  if (overlay.kind != expectedKind) return null;

  for (final span in overlaySpans(text)) {
    if (span.nameEnd == lineStart + token.end && span.closed) return null;
  }

  final body = fromStoredOverlayRefs(overlay.text, overlays).trim();
  return (insert: '$body ${token.marker}', caret: caret + body.length);
}

/// Updates an overlay's text and propagates tag diffs to parent overlays that embed it.
List<OverlayItem> withUpdatedOverlayText(
  List<OverlayItem> overlays,
  String targetId,
  String nextText, [
  Set<String>? visited,
]) {
  final updatedIds = visited ?? <String>{};
  final index = overlays.indexWhere((o) => o.id == targetId);
  if (index == -1 || updatedIds.contains(targetId)) return overlays;

  final target = overlays[index];
  final before = target.text;
  var result = [...overlays];
  result[index] = target.copyWith(text: nextText, lastUsed: DateTime.now().millisecondsSinceEpoch);
  updatedIds.add(targetId);

  for (var i = 0; i < result.length; i++) {
    final parent = result[i];
    if (updatedIds.contains(parent.id)) continue;
    final matchingSpans = overlaySpans(parent.text).where((s) => s.name == '@$targetId').toList();
    if (matchingSpans.isEmpty) continue;
    var merged = parent.text;
    for (var s = matchingSpans.length - 1; s >= 0; s--) {
      final span = matchingSpans[s];
      final copy = mergeOverlayChange(spanBody(merged, span), before, nextText);
      merged = '${merged.substring(0, span.nameEnd)}\n$copy${span.closed ? ' ' : ''}${merged.substring(span.bodyEnd)}';
    }
    if (merged != parent.text) {
      result = withUpdatedOverlayText(result, parent.id, merged, updatedIds);
    }
  }
  return result;
}

List<OverlayItem> updateOverlayFromPrompt(
  String promptText,
  OverlayItem target,
  List<OverlayItem> overlays,
) {
  if (target.kind == OverlayKind.character) {
    for (final header in characterHeaders(promptText)) {
      if (header.name == target.name) {
        final typed = _characterLines(promptText.split('\n'), header.line).typed;
        final stored = toStoredOverlayRefs(characterTags('${PromptMarkers.character} $typed'), overlays);
        return withUpdatedOverlayText(overlays, target.id, stored);
      }
    }
    return overlays;
  }

  for (final span in overlaySpans(promptText)) {
    if (span.name == target.name) {
      final body = spanBody(promptText, span);
      final normalized = target.kind == OverlayKind.template ? asTemplateBody(body) : body;
      return withUpdatedOverlayText(overlays, target.id, toStoredOverlayRefs(normalized, overlays));
    }
  }
  return overlays;
}

List<PreparedOverlayItem> prepareOverlayItems(
  String text,
  PromptDocument doc,
  List<OverlayItem> overlays,
) {
  final overlayById = {for (final o in overlays) o.id: o};
  final spanByName = <String, OverlaySpan>{};
  for (final span in doc.spans) {
    spanByName.putIfAbsent(span.name, () => span);
  }
  final lines = text.split('\n');
  final headerByName = {for (final h in doc.headers) h.name: h};

  return overlays.map((overlay) {
    final displayText = renameSpans(
      overlay.text,
      (name) => name.startsWith('@') ? overlayById[name.substring(1)]?.name : null,
    );
    final saved = extractTagKeys(displayText);
    final savedSet = saved.toSet();
    final span = spanByName[overlay.name];
    final header = headerByName[overlay.name];

    ({int added, int removed})? changes;
    if (overlay.kind == OverlayKind.character && header != null) {
      final current = extractTagKeys(_characterLines(lines, header.line).typed)
          .where((key) => !isGenderWord(key))
          .toList();
      final currentSet = current.toSet();
      changes = (
        added: current.where((k) => !savedSet.contains(k)).length,
        removed: saved.where((k) => !currentSet.contains(k)).length,
      );
    } else if (span != null) {
      final body = spanBody(text, span);
      final isTemplate = overlay.kind == OverlayKind.template;
      final current = extractTagKeys(isTemplate ? asTemplateBody(body) : body);
      final currentSet = current.toSet();
      bool counts(String key) => !isTemplate || !isCountTag(key);
      changes = (
        added: current.where((k) => counts(k) && !savedSet.contains(k)).length,
        removed: saved.where((k) => counts(k) && !currentSet.contains(k)).length,
      );
    }

    return PreparedOverlayItem(
      overlay: overlay,
      displayText: displayText,
      tagCount: saved.length,
      on: span != null || header != null,
      changes: changes,
    );
  }).toList();
}

/// Combines manual ComfyUI LoRAs with LoRAs toggled on by active overlays.
List<LoraChoice> resolveEffectiveLoras(
  List<LoraChoice> manualLoras,
  List<OverlayItem> activeOverlays,
) {
  final result = [...manualLoras];
  for (final overlay in activeOverlays) {
    final binding = overlay.lora;
    if (binding == null || binding.file.isEmpty) continue;
    final existingIdx = result.indexWhere((l) => l.file == binding.file);
    if (existingIdx != -1) {
      result[existingIdx] = binding;
    } else {
      result.add(binding);
    }
  }
  return result;
}

String _withBlockAsCharacter(String text, PromptBlock block, String name, List<OverlayItem> overlays) {
  if (!block.startsAtLineStart) return withCharacterOverlay(text, name, overlays);
  final lines = text.split('\n');
  final closing = overlayTokens(lines[block.endLine])
      .where((token) => token.name == null)
      .map((token) => ' ${token.marker}')
      .join();
  final saved = fromStoredOverlayRefs(characterOverlayNamed(overlays, name)?.text ?? '', overlays);
  final own = [PromptMarkers.character, if (saved.isNotEmpty) saved].join(' ');
  lines.replaceRange(block.startLine, block.endLine + 1, [
    '${PromptMarkers.characterOverlay} $name',
    own,
    '${extrasLine(block)}$closing',
  ]);
  return lines.join('\n');
}

String _withNameAsCharacter(String text, String tag, String name, List<OverlayItem> overlays) {
  final blocks = parsePrompt(text).blocks;
  final lines = text.split('\n');
  final targetKey = extractTagKeys(tag).firstOrNull;
  for (var index = 0; index < lines.length; index++) {
    final inChar = blocks.any((b) => b.character && b.startLine <= index && index <= b.endLine);
    if (inChar) continue;
    final pieces = lines[index].split(',');
    final kept = pieces.where((piece) => extractTagKeys(piece).firstOrNull != targetKey).toList();
    if (kept.length != pieces.length) lines[index] = kept.join(',').trim();
  }
  return withCharacterOverlay(lines.join('\n'), name, overlays);
}

List<OverlaySuggestion> overlaySuggestions(
  String source,
  Map<String, TagCategory> categories,
  List<OverlayItem> overlays,
) {
  final whole = source.trim();
  if (whole.isEmpty) return const [];

  final doc = parsePrompt(source);
  bool isCharacterTag(String tag) => categories[tagKey(tag)] == TagCategory.character;
  final savedTexts = overlays.map((o) => o.text).toSet();
  final savedNames = overlays.map((o) => o.name).toSet();
  final savedCharacterKeys = overlays
      .where((o) => o.kind == OverlayKind.character)
      .expand((o) => extractTagKeys(fromStoredOverlayRefs(o.text, overlays)))
      .toSet();

  final typedBlocks = doc.blocks
      .where((b) => b.character && b.characterOverlay == null && !b.freeSlot && b.hasContent)
      .toList();

  List<String> tagsOf(PromptBlock block) => parseTags(block.positive).map(PromptMarkers.bareTag).toList();
  OverlayType genderFor(List<String> tags) {
    final g = genderOf(tags) ?? baseGender(doc.blocks) ?? Gender.female;
    switch (g) {
      case Gender.female:
        return OverlayType.female;
      case Gender.male:
        return OverlayType.male;
      case Gender.other:
        return OverlayType.other;
    }
  }

  final list = <OverlaySuggestion>[];

  final seenNames = <String>{};
  final names = <String>[];
  for (final block in doc.blocks.where((b) => b.characterOverlay == null)) {
    for (final tag in tagsOf(block)) {
      if (isCharacterTag(tag) && seenNames.add(tag)) names.add(tag);
    }
  }

  for (final name in names.where((n) => !savedCharacterKeys.contains(tagKey(n)))) {
    PromptBlock? own;
    for (final block in typedBlocks) {
      if (tagsOf(block).any((tag) => tagKey(tag) == tagKey(name))) {
        own = block;
        break;
      }
    }
    list.add(OverlaySuggestion(
      key: 'name $name',
      name: name,
      type: genderFor(own != null ? parseTags(own.positive) : const []),
      tags: own != null ? characterTags(characterBlockText(own)) : name,
      convert: (text, savedName) => own != null
          ? _withBlockAsCharacter(text, own, savedName, overlays)
          : _withNameAsCharacter(text, name, savedName, overlays),
    ));
  }

  for (var index = 0; index < typedBlocks.length; index++) {
    final block = typedBlocks[index];
    final tags = characterTags(characterBlockText(block));
    if (tags.isEmpty || tagsOf(block).any(isCharacterTag) || savedTexts.contains(toStoredOverlayRefs(tags, overlays))) {
      continue;
    }
    list.add(OverlaySuggestion(
      key: 'block ${block.startLine}',
      name: 'character ${index + 1}',
      type: genderFor(parseTags(block.positive)),
      tags: tags,
      convert: (text, savedName) => _withBlockAsCharacter(text, block, savedName, overlays),
    ));
  }

  for (final span in doc.spans) {
    final body = spanBody(source, span);
    if (savedNames.contains(span.name) || body.isEmpty) continue;
    final isTemplate = span.marker == PromptMarkers.template;
    list.add(OverlaySuggestion(
      key: 'span ${span.start}',
      name: span.name,
      type: isTemplate ? OverlayType.template : OverlayType.tags,
      tags: isTemplate ? asTemplateBody(body) : body,
      convert: (text, savedName) {
        final closed = span.closed
            ? text
            : '${text.substring(0, span.bodyEnd)} ${span.marker}${text.substring(span.bodyEnd)}';
        return renameSpans(closed, (n) => n == span.name ? savedName : null);
      },
    ));
  }

  if (!savedTexts.contains(toStoredOverlayRefs(whole, overlays))) {
    list.add(OverlaySuggestion(
      key: 'prompt',
      name: 'Prompt',
      type: OverlayType.tags,
      tags: whole,
      convert: (text, savedName) => withOverlay('', savedName, text),
    ));
  }

  final template = asTemplateBody(whole);
  if (template.isNotEmpty &&
      !doc.spans.any((s) => s.marker == PromptMarkers.template) &&
      !savedTexts.contains(toStoredOverlayRefs(template, overlays))) {
    list.add(OverlaySuggestion(
      key: 'template',
      name: 'Template',
      type: OverlayType.template,
      tags: template,
      convert: (text, savedName) => withOverlay('', savedName, text, marker: PromptMarkers.template),
    ));
  }

  return list;
}

List<OverlayItem> overlayAdditions(
  List<OverlayItem> incoming,
  List<OverlayItem> existing, {
  Set<String> skippedIds = const {},
}) {
  return incoming
      .where(
        (item) =>
            !skippedIds.contains(item.id) &&
            !existing.any((saved) => saved.id == item.id || saved.text == item.text),
      )
      .toList();
}

List<OverlayItem> changedOverlays(List<OverlayItem> incoming, List<OverlayItem> existing) {
  return incoming.where((item) {
    for (final saved in existing) {
      if (saved.id == item.id) {
        return saved.text != item.text ||
            saved.name != item.name ||
            saved.kind != item.kind ||
            saved.gender != item.gender ||
            saved.lora != item.lora;
      }
    }
    return false;
  }).toList();
}
