import 'dart:math';

import 'prompt_markers.dart';
import 'tags.dart';

enum TagCategory { tag, artist, copyright, character, meta, rating }

enum SegmentKind { marker, emphasis, text }

class PromptSegment {
  final String text;
  final SegmentKind kind;
  final bool disabled;
  final double weight;
  final bool emphasised;
  final int? characterNumber;

  const PromptSegment({
    required this.text,
    required this.kind,
    required this.disabled,
    required this.weight,
    required this.emphasised,
    required this.characterNumber,
  });
}

class PromptBlock {
  final bool character;
  final String positive;
  final String undesired;
  final String ownPositive;
  final String ownUndesired;
  final String extrasPositive;
  final String extrasUndesired;
  final String? overlay;
  final String? characterOverlay;
  final bool freeSlot;
  final int startLine;
  final int endLine;
  final bool startsAtLineStart;
  final int? characterMarkerOffset;

  const PromptBlock({
    required this.character,
    required this.positive,
    required this.undesired,
    required this.ownPositive,
    required this.ownUndesired,
    required this.extrasPositive,
    required this.extrasUndesired,
    required this.overlay,
    required this.characterOverlay,
    required this.freeSlot,
    required this.startLine,
    required this.endLine,
    required this.startsAtLineStart,
    this.characterMarkerOffset,
  });

  /// A `/c` block with no own tags yet and no `/co` overlay assigned, which a character overlay can fill.
  bool get isEmptyCharacterSlot =>
      character &&
      characterOverlay == null &&
      !freeSlot &&
      ownPositive.trim().isEmpty &&
      ownUndesired.trim().isEmpty;

  bool get hasContent => positive.trim().isNotEmpty || undesired.trim().isNotEmpty;
}

class BuiltCharacterPrompt {
  final String prompt;
  final String undesired;

  const BuiltCharacterPrompt({required this.prompt, required this.undesired});
}

class BuiltPrompt {
  final String base;
  final String undesired;
  final List<BuiltCharacterPrompt> characters;
  final List<String> blocks;

  const BuiltPrompt({
    required this.base,
    required this.undesired,
    required this.characters,
    required this.blocks,
  });
}

class PromptDocument {
  final List<List<PromptSegment>> lines;
  final List<PromptBlock> blocks;
  final List<OverlaySpan> spans;
  final List<CharacterHeader> headers;

  const PromptDocument({
    required this.lines,
    required this.blocks,
    required this.spans,
    required this.headers,
  });
}

class HighlightPart {
  final String piece;
  final bool ghost;

  const HighlightPart({required this.piece, required this.ghost});
}

class HighlightedSegment {
  final PromptSegment segment;
  final List<HighlightPart> parts;

  const HighlightedSegment({required this.segment, required this.parts});
}

class BlockEndHint {
  final String marker;
  final int? characterNumber;

  const BlockEndHint({required this.marker, required this.characterNumber});
}

enum Gender { female, male, other }

const Map<Gender, String> genderWord = {
  Gender.female: 'girl',
  Gender.male: 'boy',
  Gender.other: 'other',
};

const Map<Gender, Set<String>> _genderTags = {
  Gender.female: {'girl', '1girl', 'woman', 'female'},
  Gender.male: {'boy', '1boy', 'man', 'male'},
  Gender.other: {'other', '1other'},
};

const Set<String> _genderWords = {
  'girl',
  'boy',
  'other',
  'woman',
  'man',
  'female',
  'male',
  '1girl',
  '1boy',
  '1other',
};

enum AnimaGroup { quality, count, character, series, artist, general }

final RegExp _emphasisPattern = RegExp(r'-?\d*\.?\d+::|::|[{}[\]]');
final RegExp _wordSplitPattern = RegExp(r'\s+|,');
final RegExp _countTagPattern = RegExp(r'^(\d+\+?|multiple) ?(girl|boy|other)s?$');
const double _bracketStep = 1.05;

/// Splits [input] while keeping matched substrings in order (unlike Dart's `String.split`).
List<String> _splitKeepingMatches(String input, RegExp pattern) {
  if (input.isEmpty) return const [];
  final parts = <String>[];
  var cursor = 0;
  for (final match in pattern.allMatches(input)) {
    if (match.start > cursor) parts.add(input.substring(cursor, match.start));
    parts.add(input.substring(match.start, match.end));
    cursor = match.end;
  }
  if (cursor < input.length) parts.add(input.substring(cursor));
  return parts;
}

class _DraftSegment {
  String text;
  final SegmentKind kind;
  final bool disabled;
  final double weight;
  final bool emphasised;
  final int? characterNumber;

  _DraftSegment({
    required this.text,
    required this.kind,
    required this.disabled,
    required this.weight,
    required this.emphasised,
    required this.characterNumber,
  });

  PromptSegment build() => PromptSegment(
        text: text,
        kind: kind,
        disabled: disabled,
        weight: weight,
        emphasised: emphasised,
        characterNumber: characterNumber,
      );
}

class _DraftBlock {
  bool character = false;
  String positive = '';
  String undesired = '';
  String ownPositive = '';
  String ownUndesired = '';
  String extrasPositive = '';
  String extrasUndesired = '';
  String? overlay;
  String? characterOverlay;
  bool freeSlot = false;
  int startLine = -1;
  int endLine = -1;
  bool startsAtLineStart = false;
  int? characterMarkerOffset;

  PromptBlock build() => PromptBlock(
        character: character,
        positive: positive,
        undesired: undesired,
        ownPositive: ownPositive,
        ownUndesired: ownUndesired,
        extrasPositive: extrasPositive,
        extrasUndesired: extrasUndesired,
        overlay: overlay,
        characterOverlay: characterOverlay,
        freeSlot: freeSlot,
        startLine: startLine,
        endLine: endLine,
        startsAtLineStart: startsAtLineStart,
        characterMarkerOffset: characterMarkerOffset,
      );
}

PromptDocument parsePrompt(String text) {
  final lines = <List<PromptSegment>>[];
  final blocks = <PromptBlock>[];
  var block = _DraftBlock();
  var inUndesired = false;
  var inExtras = false;
  var disabled = false;
  var numericWeight = 1.0;
  var numericSet = false;
  var openBrackets = 0;
  var bracketWeight = 1.0;
  var characterCount = 0;

  void finishBlock() {
    if (block.positive.trim().isNotEmpty ||
        block.undesired.trim().isNotEmpty ||
        block.characterOverlay != null ||
        block.freeSlot ||
        block.character) {
      blocks.add(block.build());
    }
    block = _DraftBlock();
    inUndesired = false;
    inExtras = false;
    disabled = false;
    numericWeight = 1.0;
    bracketWeight = 1.0;
    numericSet = false;
    openBrackets = 0;
  }

  void addContent(String content) {
    if (disabled) return;
    if (inUndesired) {
      block.undesired += content;
    } else {
      block.positive += content;
    }
    if (inExtras && inUndesired) {
      block.extrasUndesired += content;
    } else if (inExtras) {
      block.extrasPositive += content;
    } else if (inUndesired) {
      block.ownUndesired += content;
    } else {
      block.ownPositive += content;
    }
  }

  final spans = overlaySpans(text);
  final headers = characterHeaders(text);
  final textLines = text.split('\n');
  var lineOffset = 0;

  for (var lineIndex = 0; lineIndex < textLines.length; lineIndex++) {
    final line = textLines[lineIndex];
    final offset = lineOffset;
    lineOffset += line.length + 1;
    final segments = <_DraftSegment>[];

    if (line.trim().isEmpty) {
      lines.add(const []);
      finishBlock();
      continue;
    }

    bool startsLine() => !segments.any(
          (segment) =>
              segment.text.trim().isNotEmpty &&
              !segment.text.startsWith(PromptMarkers.overlay) &&
              !segment.text.startsWith(PromptMarkers.template),
        );

    void emit(String segmentText, SegmentKind kind) {
      if (block.startLine == -1 && segmentText.trim().isNotEmpty) {
        block.startLine = lineIndex;
        block.startsAtLineStart = startsLine();
        final leadingSpaces = line.length - line.trimLeft().length;
        block.overlay = innermostSpan(spans, offset + leadingSpaces)?.name;
      }
      if (segmentText.trim().isNotEmpty) block.endLine = lineIndex;

      final weight = kind == SegmentKind.text ? numericWeight * bracketWeight : 1.0;
      final emphasised = kind == SegmentKind.text && (numericSet || openBrackets > 0);
      final characterNumber = block.character ? characterCount - 1 : null;
      final last = segments.isNotEmpty ? segments.last : null;
      if (last != null &&
          last.kind == kind &&
          last.disabled == disabled &&
          last.weight == weight &&
          last.emphasised == emphasised &&
          last.characterNumber == characterNumber) {
        last.text += segmentText;
      } else {
        segments.add(_DraftSegment(
          text: segmentText,
          kind: kind,
          disabled: disabled,
          weight: weight,
          emphasised: emphasised,
          characterNumber: characterNumber,
        ));
      }
    }

    void emitContent(String content) {
      addContent(content);
      for (final part in _splitKeepingMatches(content, _emphasisPattern)) {
        if (part.isEmpty) continue;
        final isEmphasis = _emphasisPattern.stringMatch(part) == part;
        if (!isEmphasis) {
          emit(part, SegmentKind.text);
          continue;
        }
        if (part == '{' || part == ']') {
          bracketWeight *= _bracketStep;
        } else if (part == '}' || part == '[') {
          bracketWeight /= _bracketStep;
        }
        if (part == '{' || part == '[') {
          openBrackets++;
        } else if (part == '}' || part == ']') {
          openBrackets = max(openBrackets - 1, 0);
        } else {
          numericWeight = part == '::' ? 1.0 : double.parse(part.substring(0, part.length - 2));
          numericSet = part != '::';
          openBrackets = 0;
          bracketWeight = 1.0;
        }
        emit(part, SegmentKind.emphasis);
      }
    }

    void readWords(String part, int partOffset) {
      var cursor = 0;
      for (final token in _splitKeepingMatches(part, _wordSplitPattern)) {
        final tokenOffset = partOffset + cursor;
        cursor += token.length;
        if (token.isEmpty) continue;
        if (token.trim().isEmpty) {
          emit(token, SegmentKind.text);
          addContent(token);
        } else if (token == ',') {
          emitContent(token);
        } else if (token == PromptMarkers.blockEnd) {
          emit(token, SegmentKind.marker);
          if (block.character) {
            disabled = false;
          } else {
            finishBlock();
          }
        } else {
          final run = PromptMarkers.markerRun.firstMatch(token)?.group(0) ?? '';
          if (run.isEmpty || (run != token && !run.endsWith(PromptMarkers.disabled))) {
            emitContent(token);
            continue;
          }
          var markerPos = tokenOffset;
          for (final match in PromptMarkers.marker.allMatches(run)) {
            final marker = match.group(0)!;
            if (marker == PromptMarkers.character && !disabled) {
              if (block.positive.trim().isNotEmpty ||
                  block.undesired.trim().isNotEmpty ||
                  (block.character && block.characterOverlay == null)) {
                finishBlock();
              }
              if (!block.character) {
                block.character = true;
                block.characterMarkerOffset = markerPos + match.start;
                characterCount++;
              }
              emit(marker, SegmentKind.marker);
            } else {
              if (marker == PromptMarkers.undesired) {
                inUndesired = true;
              } else if (marker == PromptMarkers.extras &&
                  !block.character &&
                  !disabled &&
                  startsLine()) {
                finishBlock();
                block.character = true;
                block.freeSlot = true;
                characterCount++;
                inExtras = true;
              } else if (marker == PromptMarkers.extras && block.character) {
                inExtras = true;
                inUndesired = false;
                block.positive += '\n';
                block.undesired += '\n';
              } else if (marker == PromptMarkers.disabled) {
                disabled = true;
              }
              emit(marker, SegmentKind.marker);
            }
          }
          if (run != token) emitContent(token.substring(run.length));
        }
      }
    }

    final characterOverlay = headerName(line);
    final isHeader = characterOverlay != null;
    if (isHeader) {
      finishBlock();
      block.character = true;
      block.characterOverlay = characterOverlay;
      characterCount++;
      final markerEnd = line.indexOf(PromptMarkers.characterOverlay) + PromptMarkers.characterOverlay.length;
      emit(line.substring(0, markerEnd), SegmentKind.marker);
      segments.add(_DraftSegment(
        text: line.substring(markerEnd),
        kind: SegmentKind.marker,
        disabled: false,
        weight: 1.0,
        emphasised: false,
        characterNumber: characterCount - 1,
      ));
    }

    if (!isHeader && PromptMarkers.bareCharacterOverlay.hasMatch(line)) {
      segments.add(_DraftSegment(
        text: line,
        kind: SegmentKind.marker,
        disabled: false,
        weight: 1.0,
        emphasised: false,
        characterNumber: null,
      ));
      lines.add(segments.map((s) => s.build()).toList());
      if (block.character) finishBlock();
      continue;
    }

    final tokens = isHeader ? const <OverlayToken>[] : overlayTokens(line);
    var read = 0;
    for (final token in tokens) {
      readWords(line.substring(read, token.start), offset + read);
      segments.add(_DraftSegment(
        text: line.substring(token.start, token.end),
        kind: SegmentKind.marker,
        disabled: false,
        weight: 1.0,
        emphasised: false,
        characterNumber: null,
      ));
      read = token.end;
      final beforeToken = line.substring(0, token.start).trimRight();
      final afterToken = line.substring(read);
      if (RegExp(r'[^\s,]$').hasMatch(beforeToken) && RegExp(r'^\s*[^\s,]').hasMatch(afterToken)) {
        addContent(',');
      }
    }
    if (!isHeader) readWords(line.substring(read), offset + read);

    final sendsTags = segments.any(
      (segment) =>
          (segment.kind == SegmentKind.text || segment.kind == SegmentKind.emphasis) &&
          !segment.disabled &&
          segment.text.trim().isNotEmpty,
    );
    disabled = false;
    if (sendsTags) addContent('\n');

    lines.add(segments.map((s) => s.build()).toList());

    final continues = isHeader ? PromptMarkers.continuesCharacterOverlay : PromptMarkers.continuesCharacter;
    final nextLine = lineIndex + 1 < textLines.length ? textLines[lineIndex + 1] : '';
    if (block.character && !continues.hasMatch(nextLine)) {
      finishBlock();
    }
  }

  finishBlock();
  return PromptDocument(lines: lines, blocks: blocks, spans: spans, headers: headers);
}

List<List<HighlightedSegment>> highlightLines(
  String text,
  PromptDocument doc,
  Map<String, Set<String>> savedTags,
) {
  final textLines = text.split('\n');
  var lineStart = 0;
  final result = <List<HighlightedSegment>>[];

  for (var lineIndex = 0; lineIndex < doc.lines.length; lineIndex++) {
    final segments = doc.lines[lineIndex];
    var offset = lineStart;
    lineStart += textLines[lineIndex].length + 1;
    final highlighted = <HighlightedSegment>[];
    for (final segment in segments) {
      final parts = <HighlightPart>[];
      for (final piece in _splitKeepingMatches(segment.text, RegExp(r','))) {
        var ghost = false;
        if (segment.kind == SegmentKind.text && piece != ',' && piece.trim().isNotEmpty) {
          final span = innermostSpan(doc.spans, offset);
          final key = tagKey(PromptMarkers.bareTag(piece));
          if (span != null && key.isNotEmpty) {
            ghost = savedTags[span.name]?.contains(key) ?? false;
          }
        }
        offset += piece.length;
        parts.add(HighlightPart(piece: piece, ghost: ghost));
      }
      highlighted.add(HighlightedSegment(segment: segment, parts: parts));
    }
    result.add(highlighted);
  }
  return result;
}

List<List<BlockEndHint>> blockEnds(String text, PromptDocument doc) {
  final lastLineOf = <int, int>{};
  for (var lineIndex = 0; lineIndex < doc.lines.length; lineIndex++) {
    for (final segment in doc.lines[lineIndex]) {
      if (segment.characterNumber != null) {
        lastLineOf[segment.characterNumber!] = lineIndex;
      }
    }
  }

  final ends = List<List<BlockEndHint>>.generate(doc.lines.length, (lineIndex) {
    final segments = doc.lines[lineIndex];
    int? lastChar;
    for (var i = segments.length - 1; i >= 0; i--) {
      if (segments[i].characterNumber != null) {
        lastChar = segments[i].characterNumber;
        break;
      }
    }
    if (lastChar != null && lastLineOf[lastChar] == lineIndex) {
      return [BlockEndHint(marker: PromptMarkers.character, characterNumber: lastChar)];
    }
    return <BlockEndHint>[];
  });

  for (final span in doc.spans) {
    if (span.closed || spanBody(text, span).isEmpty) continue;
    final lineIdx = text.substring(0, span.end).split('\n').length - 1;
    if (lineIdx >= 0 && lineIdx < ends.length) {
      ends[lineIdx].add(BlockEndHint(marker: span.marker, characterNumber: null));
    }
  }
  return ends;
}

BuiltPrompt buildPromptFromBlocks(List<PromptBlock> blocks) {
  final base = blocks.where((block) => !block.character).toList();

  String tidyTexts(List<String> texts) {
    final formattedBlocks = <String>[];
    for (final text in texts) {
      final formattedLines = <String>[];
      for (final line in text.split('\n')) {
        final lineTags = parseTags(line);
        if (lineTags.isNotEmpty) {
          formattedLines.add('${formatTags(lineTags)}${line.trim().endsWith(',') ? ',' : ''}');
        }
      }
      final joined = formattedLines.join('\n');
      if (joined.isNotEmpty) formattedBlocks.add(joined);
    }
    return formattedBlocks.join('\n\n');
  }

  final characters = <BuiltCharacterPrompt>[];
  for (final block in blocks.where((block) => block.character)) {
    final prompt = tidyTexts([block.positive]);
    final undesired = tidyTexts([block.undesired]);
    if (prompt.isNotEmpty || undesired.isNotEmpty) {
      characters.add(BuiltCharacterPrompt(prompt: prompt, undesired: undesired));
    }
  }

  return BuiltPrompt(
    base: tidyTexts(base.map((block) => block.positive).toList()),
    undesired: tidyTexts(base.map((block) => block.undesired).toList()),
    characters: characters,
    blocks: blocks.map((block) => block.positive.trim()).where((text) => text.isNotEmpty).toList(),
  );
}

BuiltPrompt buildPrompt(String text) => buildPromptFromBlocks(parsePrompt(text).blocks);

const Map<String, String> _animaRatings = {
  'general': 'safe',
  'sensitive': 'sensitive',
  'questionable': 'nsfw',
  'explicit': 'explicit',
};

String toAnimaText(String text) {
  var renamed = text
      .replaceAllMapped(RegExp(r'[()]'), (m) => '\\${m.group(0)}')
      .replaceAll(RegExp(r'(?<!\w)artist:\s*'), '@')
      .replaceAllMapped(
        RegExp(r'(?<!\w)rating:(general|sensitive|questionable|explicit)\b'),
        (m) => _animaRatings[m.group(1)!]!,
      );

  var numericWeight = 1.0;
  var bracketWeight = 1.0;
  final output = StringBuffer();

  for (final part in _splitKeepingMatches(renamed, _emphasisPattern)) {
    if (part.isEmpty) continue;
    final isEmphasis = _emphasisPattern.stringMatch(part) == part;
    if (isEmphasis) {
      if (part == '{' || part == ']') {
        bracketWeight *= _bracketStep;
      } else if (part == '}' || part == '[') {
        bracketWeight /= _bracketStep;
      } else {
        numericWeight = part == '::' ? 1.0 : double.parse(part.substring(0, part.length - 2));
        bracketWeight = 1.0;
      }
      continue;
    }

    final weight = (numericWeight * bracketWeight * 100).round() / 100;
    if (weight == 1.0) {
      output.write(part);
    } else {
      final weightStr = weight == weight.truncateToDouble() ? weight.toInt().toString() : weight.toString();
      output.write(
        part.replaceAllMapped(RegExp(r'[^,\n]+'), (m) {
          final piece = m.group(0)!;
          final trimmed = piece.trim();
          if (trimmed.isEmpty) return piece;
          return piece.replaceFirst(trimmed, '($trimmed:$weightStr)');
        }),
      );
    }
  }
  return output.toString();
}

List<T> orderByGroup<T>(List<T> items, AnimaGroup Function(T item) groupOf) {
  return [
    for (final group in AnimaGroup.values) ...items.where((item) => groupOf(item) == group),
  ];
}

const Set<String> _qualityWords = {
  'masterpiece',
  'best quality',
  'amazing quality',
  'great quality',
  'high quality',
  'good quality',
  'normal quality',
  'low quality',
  'bad quality',
  'worst quality',
  'very aesthetic',
  'aesthetic',
  'displeasing',
  'very displeasing',
  'newest',
  'recent',
  'mid',
  'early',
  'old',
  'safe',
  'sensitive',
  'nsfw',
  'explicit',
};

bool _isQualityWord(String key) =>
    _qualityWords.contains(key) ||
    RegExp(r'^score \d+(\s*up)?$').hasMatch(key) ||
    RegExp(r'^year \d{4}$').hasMatch(key);

String _pieceTag(String piece) =>
    piece.replaceFirst(RegExp(r'^\((.*):-?[\d.]+\)$'), r'$1').replaceAllMapped(RegExp(r'\\(.)'), (m) => m.group(1)!);

AnimaGroup tagGroup(String tag, TagCategory? category, {bool isCharacter = false}) {
  if (tag.startsWith('@')) return AnimaGroup.artist;
  final key = tagKey(tag);
  if (_isQualityWord(key) || category == TagCategory.meta || category == TagCategory.rating) {
    return AnimaGroup.quality;
  }
  if (_countTagPattern.hasMatch(key)) return AnimaGroup.count;
  if (isCharacter || category == TagCategory.character) return AnimaGroup.character;
  if (RegExp(r'\(series\)$').hasMatch(key) || category == TagCategory.copyright) {
    return AnimaGroup.series;
  }
  if (category == TagCategory.artist) return AnimaGroup.artist;
  return AnimaGroup.general;
}

String plainTag(String tag) => tag.replaceAll(RegExp(r'[{}[\]]|-?[\d.]+::|::'), '').trim();

List<String> animaLookupTags(String text) {
  final built = buildPrompt(text);
  final joined = joinTags([built.base, ...built.characters.map((c) => c.prompt)]);
  return parseTags(joined).map(plainTag).where((tag) {
    final key = tagKey(tag);
    return tag.isNotEmpty &&
        !tag.startsWith('@') &&
        !key.startsWith('artist:') &&
        !_isQualityWord(key) &&
        !_countTagPattern.hasMatch(key) &&
        !RegExp(r'\(series\)$').hasMatch(key);
  }).toList();
}

String? _characterName(
  List<String> tags,
  String? overlay,
  Map<String, TagCategory> categories,
) {
  TagCategory? categoryOf(String tag) => categories[tagKey(plainTag(tag))];
  for (final tag in tags) {
    if (categoryOf(tag) == TagCategory.character) return tag;
  }
  if (overlay != null) {
    final overlayKey = tagKey(overlay);
    for (final tag in tags) {
      if (tagKey(plainTag(tag)) == overlayKey) return tag;
    }
  }
  for (final tag in tags) {
    if (categoryOf(tag) == TagCategory.artist && !RegExp(r'^(@|artist:)').hasMatch(plainTag(tag))) {
      return tag;
    }
  }
  return null;
}

class CompiledPrompts {
  final String positive;
  final String negative;

  const CompiledPrompts({required this.positive, required this.negative});
}

CompiledPrompts buildAnimaPrompt(
  String text,
  String quality,
  String ucPresetTags, {
  Map<String, TagCategory> categories = const {},
}) {
  final doc = parsePrompt(text);
  final built = buildPromptFromBlocks(doc.blocks);
  final characters = <({String? name, List<String> traits})>[];

  for (final block in doc.blocks.where((b) => b.character && b.hasContent)) {
    final tags = parseTags(block.positive).where((tag) => !_genderWords.contains(tagKey(plainTag(tag)))).toList();
    final name = _characterName(tags, block.overlay, categories);
    characters.add((name: name, traits: tags.where((tag) => tag != name).toList()));
  }

  final names = characters.map((c) => c.name).whereType<String>().toList();
  final characterKeys = names.map((name) => tagKey(_pieceTag(toAnimaText(name)))).toSet();

  final baseText = doc.blocks
      .where((block) => !block.character)
      .map((block) => block.positive.trim())
      .where((s) => s.isNotEmpty)
      .join('\n\n');

  List<String> piecesOf(String line) =>
      line.split(',').map((piece) => piece.trim()).where((s) => s.isNotEmpty).toList();

  String keyOf(String piece) => tagKey(_pieceTag(piece));
  AnimaGroup groupOf(String piece) {
    final tag = _pieceTag(piece);
    final key = tagKey(tag);
    return tagGroup(tag, categories[key], isCharacter: characterKeys.contains(key));
  }

  final qualityPieces = piecesOf(toAnimaText(quality));
  final animaBaseLines = toAnimaText(baseText).split('\n').map(piecesOf).toList();
  final firstLine = animaBaseLines.isNotEmpty ? animaBaseLines.first : <String>[];
  final laterLines = animaBaseLines.length > 1 ? animaBaseLines.sublist(1) : <List<String>>[];

  final inHeader = <String>{
    ...qualityPieces.map(keyOf),
    ...firstLine.map(keyOf),
  };
  bool takeIntoHeader(String piece) => inHeader.add(keyOf(piece));

  final later = laterLines.map((line) {
    final moved = <String>[];
    final stays = <String>[];
    for (final piece in line) {
      if (groupOf(piece) != AnimaGroup.general && takeIntoHeader(piece)) {
        moved.add(piece);
      } else {
        stays.add(piece);
      }
    }
    return (moved: moved, stays: stays);
  }).toList();

  final namePieces = names.expand((name) => piecesOf(toAnimaText(name))).where(takeIntoHeader).toList();
  final header = orderByGroup<String>([
    ...qualityPieces,
    ...firstLine,
    ...later.expand((line) => line.moved),
    ...namePieces,
  ], groupOf);

  final typedLines = baseText.split('\n');
  String comma(int index) =>
      index < typedLines.length && typedLines[index].trim().endsWith(',') ? ',' : '';

  final body = <({String text, bool blank})>[];
  for (var index = 0; index < later.length; index++) {
    final stays = later[index].stays.join(', ');
    final isBlank = index + 1 < typedLines.length && typedLines[index + 1].trim().isEmpty;
    body.add((text: stays.isNotEmpty ? '$stays${comma(index + 1)}' : '', blank: isBlank));
  }

  final headerLine = '${header.join(', ')}${laterLines.isNotEmpty && header.isNotEmpty ? comma(0) : ''}';
  final baseLines = [
    headerLine,
    ...body.where((line) => line.text.isNotEmpty || line.blank).map((line) => line.text),
  ].join('\n').replaceAll(RegExp(r'\n{3,}'), '\n\n').trim();

  final characterLines = <String>[];
  for (var index = 0; index < characters.length; index++) {
    final character = characters[index];
    if (character.traits.isNotEmpty) {
      final label = character.name ?? 'character ${index + 1}';
      characterLines.add(toAnimaText('$label: ${character.traits.join(', ')}'));
    }
  }

  final separator = characters.any((c) => c.name == null) ? '\n\n' : '\n';
  final positive = [baseLines, characterLines.join(separator)].where((s) => s.isNotEmpty).join('\n\n');
  final negative = toAnimaText(joinTags([ucPresetTags, built.undesired, ...built.characters.map((c) => c.undesired)]));
  return CompiledPrompts(positive: positive, negative: negative);
}

CompiledPrompts buildTypedPrompt(String text, String quality, String ucPresetTags) {
  final doc = parsePrompt(text);
  final built = buildPromptFromBlocks(doc.blocks);
  final typed = doc.blocks
      .map((block) => block.positive.trim())
      .where((s) => s.isNotEmpty)
      .join('\n\n');
  final positive = toAnimaText([typed, quality].where((s) => s.isNotEmpty).join(', '));
  final negative = toAnimaText(joinTags([ucPresetTags, built.undesired, ...built.characters.map((c) => c.undesired)]));
  return CompiledPrompts(positive: positive, negative: negative);
}

bool isGenderWord(String tag) => _genderWords.contains(tagKey(plainTag(tag)));

Gender? genderOf(List<String> tags) {
  final keys = tags.map(tagKey).toSet();
  final found = <Gender>[];
  for (final entry in _genderTags.entries) {
    if (keys.any(entry.value.contains)) found.add(entry.key);
  }
  return found.length == 1 ? found.first : null;
}

Gender? baseGender(List<PromptBlock> blocks) {
  final words = <String>[];
  for (final block in blocks.where((b) => !b.character)) {
    for (final tag in parseTags(block.positive)) {
      final match = _countTagPattern.firstMatch(tagKey(tag));
      if (match != null) words.add(match.group(2)!);
    }
  }
  if (words.isEmpty) return null;
  if (words.every((w) => w == 'girl')) return Gender.female;
  if (words.every((w) => w == 'boy')) return Gender.male;
  if (words.every((w) => w == 'other')) return Gender.other;
  return null;
}

String _partText(String positive, String undesired) {
  final wanted = formatTags(parseTags(positive));
  final unwanted = formatTags(parseTags(undesired));
  return [wanted, if (unwanted.isNotEmpty) '${PromptMarkers.undesired} $unwanted']
      .where((s) => s.isNotEmpty)
      .join(' ');
}

String _ownPositive(PromptBlock block) => block.character ? block.ownPositive : block.positive;
String _ownUndesired(PromptBlock block) => block.character ? block.ownUndesired : block.undesired;

String characterBlockText(PromptBlock block) =>
    [PromptMarkers.character, _partText(block.ownPositive, block.ownUndesired)]
        .where((s) => s.isNotEmpty)
        .join(' ');

String extrasLine(PromptBlock block) =>
    '${PromptMarkers.extras} ${_partText(block.extrasPositive, block.extrasUndesired)}';

String characterTags(String text) {
  final blocks = parsePrompt(text).blocks;
  final positive = blocks
      .expand((block) => parseTags(_ownPositive(block)))
      .where((tag) => !isGenderWord(tag))
      .toList();
  return _partText(formatTags(positive), blocks.map(_ownUndesired).join(','));
}

String _formatCountTag(int count, String word) {
  if (count >= 6) return '6+${word}s';
  if (count == 1) return '1$word';
  return '$count${word}s';
}

String countTags(List<Gender?> genders) {
  if (genders.isEmpty || genders.contains(null)) return '';
  int countOf(Gender gender) => genders.where((g) => g == gender).length;
  final parts = <String>[];
  final girls = countOf(Gender.female);
  final boys = countOf(Gender.male);
  final others = countOf(Gender.other);
  if (girls > 0) parts.add(_formatCountTag(girls, 'girl'));
  if (boys > 0) parts.add(_formatCountTag(boys, 'boy'));
  if (others > 0) parts.add(_formatCountTag(others, 'other'));
  return parts.join(', ');
}

bool isCountTag(String tag) => _countTagPattern.hasMatch(tagKey(plainTag(tag)));

bool hasCountTag(List<PromptBlock> blocks) =>
    blocks.any((block) => !block.character && parseTags(block.positive).any(isCountTag));

String withCountTags(String text, String count) {
  final lines = text.split('\n');
  bool startsBlock(String line) => PromptMarkers.startsBlock.hasMatch(line);

  var first = 0;
  while (first < lines.length - 1) {
    final tokens = overlayTokens(lines[first]);
    final isHeader = tokens.length == 1 &&
        tokens.first.name != null &&
        tokens.first.end == lines[first].trimRight().length;
    if (!isHeader) break;
    first++;
  }

  if (first >= lines.length || lines[first].trim().isEmpty || startsBlock(lines[first])) {
    return count.isNotEmpty ? '$count\n\n${text.trimLeft()}' : text;
  }

  final cleared = <int>[];
  for (var index = first;
      index < lines.length && lines[index].trim().isNotEmpty && !startsBlock(lines[index]);
      index++) {
    lines[index] = lines[index]
        .split(',')
        .where((piece) => !_countTagPattern.hasMatch(tagKey(piece)))
        .join(',')
        .replaceFirst(RegExp(r'^\s*,\s*'), '');
    if (lines[index].trim().isEmpty && index > first) cleared.add(index);
  }

  lines[first] = [count, lines[first].trim()].where((s) => s.isNotEmpty).join(', ');
  if (lines[first].isEmpty) cleared.insert(0, first);
  for (var i = cleared.length - 1; i >= 0; i--) {
    lines.removeAt(cleared[i]);
  }
  if (first == 0 && lines.isNotEmpty && lines.first.trim().isEmpty) {
    while (lines.isNotEmpty && lines.first.trim().isEmpty) {
      lines.removeAt(0);
    }
  }
  return lines.join('\n');
}

bool _isPlainPiece(String piece) =>
    piece.trim().isNotEmpty && !_emphasisPattern.hasMatch(piece) && !RegExp(r'[/<>]').hasMatch(piece);

List<String> shuffleLookupTags(String text) {
  final seen = <String>{};
  final tags = <String>[];
  for (final piece in text.split(RegExp(r'[,\n]'))) {
    if (_isPlainPiece(piece)) {
      final trimmed = piece.trim();
      if (seen.add(trimmed)) tags.add(trimmed);
    }
  }
  return tags;
}

String shuffleTags(
  String text,
  Map<String, TagCategory> categories, {
  Random? random,
}) {
  final rng = random ?? Random();
  var numericWeight = 1.0;
  var bracketWeight = 1.0;

  bool movable(String piece) =>
      _isPlainPiece(piece) &&
      categories[tagKey(piece)] == TagCategory.tag &&
      !isCountTag(piece) &&
      !isGenderWord(piece);

  final outLines = <String>[];
  for (final line in text.split('\n')) {
    final pieces = line.split(',');
    final groups = <String, List<int>>{};
    var part = 0;
    var disabled = false;

    for (var index = 0; index < pieces.length; index++) {
      final piece = pieces[index];
      if (piece.contains(PromptMarkers.disabled)) disabled = true;
      if (piece.contains('/')) part++;
      final weight = numericWeight * bracketWeight;
      for (final m in _emphasisPattern.allMatches(piece)) {
        final emphasis = m.group(0)!;
        if (emphasis == '{' || emphasis == ']') {
          bracketWeight *= _bracketStep;
        } else if (emphasis == '}' || emphasis == '[') {
          bracketWeight /= _bracketStep;
        } else {
          numericWeight = emphasis == '::' ? 1.0 : double.parse(emphasis.substring(0, emphasis.length - 2));
          bracketWeight = 1.0;
        }
      }
      if (!disabled && movable(piece)) {
        final key = '$part:${weight.toStringAsFixed(6)}';
        groups.putIfAbsent(key, () => <int>[]).add(index);
      }
    }

    final result = [...pieces];
    for (final indexes in groups.values) {
      if (indexes.length < 2) continue;
      final shuffled = [...indexes];
      for (var i = shuffled.length - 1; i > 0; i--) {
        final swapWith = rng.nextInt(i + 1);
        final tmp = shuffled[i];
        shuffled[i] = shuffled[swapWith];
        shuffled[swapWith] = tmp;
      }
      for (var i = 0; i < indexes.length; i++) {
        final target = indexes[i];
        final source = pieces[shuffled[i]].trim();
        final leading = RegExp(r'^\s*').firstMatch(pieces[target])?.group(0) ?? '';
        final trailing = RegExp(r'\s*$').firstMatch(pieces[target])?.group(0) ?? '';
        result[target] = '$leading$source$trailing';
      }
    }
    outLines.add(result.join(','));
  }
  return outLines.join('\n');
}

// --- Autocomplete query extraction ---

class TagQuery {
  final String query;
  final int start;
  final int end;
  final bool beforeRest;

  const TagQuery({
    required this.query,
    required this.start,
    required this.end,
    required this.beforeRest,
  });
}

final RegExp _tagBoundary = RegExp(r'[,\n]');
final RegExp _leadingEmphasis = RegExp(r'^([{}\[\]]+|(?:-?\d*\.?\d+)?::)+');
final RegExp _trailingEmphasis = RegExp(r'([{}\[\]]+|::)+$');

TagQuery? _cleanTagQuery(String text, int start, int end) {
  final slice = text.substring(start, end);
  final markerMatches = PromptMarkers.marker.allMatches(slice).toList();
  if (markerMatches.isNotEmpty) {
    final last = markerMatches.last;
    start += last.end;
  }

  final raw = text.substring(start, end);
  final leadingWs = RegExp(r'^\s*').firstMatch(raw)?.group(0)?.length ?? 0;
  final trailingWs = RegExp(r'\s*$').firstMatch(raw)?.group(0)?.length ?? 0;
  var queryStart = start + leadingWs;
  var queryEnd = start + raw.length - trailingWs;
  if (queryEnd <= queryStart) return null;

  var query = text.substring(queryStart, queryEnd);
  final leadingEmp = _leadingEmphasis.firstMatch(query)?.group(0)?.length ?? 0;
  queryStart += leadingEmp;
  if (queryEnd <= queryStart) return null;

  query = text.substring(queryStart, queryEnd);
  final trailingEmp = _trailingEmphasis.firstMatch(query)?.group(0)?.length ?? 0;
  queryEnd -= trailingEmp;
  if (queryEnd <= queryStart) return null;

  query = text.substring(queryStart, queryEnd).trimLeft();
  queryStart = queryEnd - query.length;
  if (query.length < 2) return null;

  return TagQuery(query: query, start: queryStart, end: queryEnd, beforeRest: false);
}

TagQuery? getTagQuery(String text, int cursor) {
  if (cursor < 0 || cursor > text.length) return null;
  var start = cursor;
  while (start > 0 && !_tagBoundary.hasMatch(text[start - 1])) {
    start--;
  }
  var end = cursor;
  while (end < text.length && !_tagBoundary.hasMatch(text[end])) {
    end++;
  }
  final markerAfter = PromptMarkers.marker.firstMatch(text.substring(cursor, end));
  if (markerAfter != null) end = cursor + markerAfter.start;

  final whole = _cleanTagQuery(text, start, end);
  if (whole == null || cursor >= whole.end) return whole;

  final beforeCaret = _cleanTagQuery(text, start, cursor);
  if (beforeCaret == null) return null;
  final spaces = RegExp(r'^[ \t]*').firstMatch(text.substring(cursor))?.group(0)?.length ?? 0;
  return TagQuery(
    query: beforeCaret.query,
    start: beforeCaret.start,
    end: cursor + spaces,
    beforeRest: true,
  );
}

String? getLastCompletedTag(String text, int cursor) {
  final before = text.substring(0, cursor);
  if (!before.contains(',')) return null;
  var end = cursor;
  while (end > 0 && !_tagBoundary.hasMatch(text[end - 1])) {
    end--;
  }
  while (end > 0 && _tagBoundary.hasMatch(text[end - 1])) {
    end--;
    var start = end;
    while (start > 0 && !_tagBoundary.hasMatch(text[start - 1])) {
      start--;
    }
    final tag = _cleanTagQuery(text, start, end);
    if (tag != null) return tag.query;
    end = start;
  }
  return null;
}

// --- Legacy migration helpers (used only when importing old Tauri JSON files/backups) ---

const String _oldPlaceholder = '<char>';
final RegExp _placeholderBlock = RegExp(r'^(\s*)/c\s+<char>\s*(?:/x(?=[\s,]|$))?\s*(.*)$');
final RegExp _basePlaceholder = RegExp(r'<char>\s*,\s*|\s*,?\s*<char>');
final RegExp _oldStart = RegExp(r'(?<=^|[\s,])\/char(?=[\s,/]|$)');
final RegExp _oldEnd = RegExp(r'(?<=^|[\s,])\/c(?=[\s,]|$)');
final RegExp _closingOverlays = RegExp(r'^(?:\s*/o(?=[\s,]|$))+');
final RegExp _legacyLoraTag = RegExp(r'<lora:([^<>\n:]+?)(?::\s*(-?\d*\.?\d+)\s*)?>', caseSensitive: false);

bool hasOldPlaceholder(String text) => text.contains(_oldPlaceholder);

String fromPlaceholderTemplate(String text) {
  final out = <String>[];
  for (final line in text.split('\n')) {
    if (!line.contains(_oldPlaceholder)) {
      out.add(line);
      continue;
    }
    final slot = _placeholderBlock.firstMatch(line);
    if (slot != null) {
      out.add('${slot.group(1)}${PromptMarkers.extras} ${slot.group(2)}'.trimRight());
      continue;
    }
    final emptied = line.replaceAll(_basePlaceholder, '').trimRight();
    if (emptied.trim().isNotEmpty) out.add(emptied);
  }
  return out.join('\n');
}

String fromOldSyntax(String text) {
  if (!_oldStart.hasMatch(text)) return text;
  final out = StringBuffer();
  var read = 0;
  for (final start in _oldStart.allMatches(text)) {
    if (start.start < read) continue;
    out.write(text.substring(read, start.start));
    final bodyStart = start.end;
    final restAfterStart = text.substring(bodyStart);
    final endMatch = _oldEnd.firstMatch(restAfterStart);
    final bodyEnd = endMatch == null ? text.length : bodyStart + endMatch.start;
    var joined = '';
    for (final rawLine in text.substring(bodyStart, bodyEnd).split('\n')) {
      final line = rawLine.trim();
      if (line.isEmpty) continue;
      if (joined.isEmpty) {
        joined = line;
      } else if (PromptMarkers.continuesCharacter.hasMatch(line)) {
        joined = '$joined\n$line';
      } else {
        joined = '$joined${joined.endsWith(',') ? ' ' : ', '}$line';
      }
    }
    out.write([PromptMarkers.character, joined].where((s) => s.isNotEmpty).join(' '));
    if (endMatch == null) {
      read = text.length;
      break;
    }
    final afterEnd = bodyEnd + 2;
    final lineEnd = text.indexOf('\n', afterEnd);
    final rest = text.substring(afterEnd, lineEnd == -1 ? text.length : lineEnd);
    final closes = _closingOverlays.firstMatch(rest)?.group(0) ?? '';
    out.write(closes);
    read = afterEnd + closes.length;
    final gap = RegExp(r'^\s*,?\s*').firstMatch(rest.substring(closes.length))!.group(0)!;
    if (rest.substring(closes.length + gap.length).isNotEmpty) {
      out.write('\n');
      read += gap.length;
    }
  }
  out.write(text.substring(read));
  return out.toString();
}

/// Strips legacy `<lora:name:strength>` tags during one-time migration and returns extracted pairs.
({String text, List<({String name, double strength})> loras}) stripLegacyLoraTags(String text) {
  final found = <({String name, double strength})>[];
  var result = text;
  final matches = _legacyLoraTag.allMatches(text).toList();
  for (var i = matches.length - 1; i >= 0; i--) {
    final m = matches[i];
    final name = m.group(1)!.trim();
    final strength = m.group(2) != null ? (double.tryParse(m.group(2)!) ?? 1.0) : 1.0;
    found.insert(0, (name: name, strength: strength));
    final rest = result.substring(m.end);
    final after = RegExp(r'^[ \t]*,[ \t]*').firstMatch(rest)?.group(0)?.length ?? 0;
    final endsLine = after == 0 && RegExp(r'^[ \t]*(\n|$)').hasMatch(rest);
    final before = endsLine
        ? (RegExp(r',?[ \t]*$').firstMatch(result.substring(0, m.start))?.group(0)?.length ?? 0)
        : 0;
    result = result.substring(0, m.start - before) + result.substring(m.end + after);
  }
  return (text: result.replaceAll(RegExp(r'\n{3,}'), '\n\n').trim(), loras: found);
}
