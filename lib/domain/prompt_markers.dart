import 'tags.dart';

class PromptMarkers {
  static const String disabled = '//';
  static const String character = '/c';
  static const String undesired = '/u';
  static const String extras = '/x';
  static const String blockEnd = '/';
  static const String overlay = '/o';
  static const String template = '/t';
  static const String characterOverlay = '/co';

  static final RegExp marker = RegExp(r'//|/c|/u|/x');
  static final RegExp markerRun = RegExp(r'^(?://|/c|/u|/x)+');
  static final RegExp continuesCharacter = RegExp(r'^\s*(?:/x|/u)(?=[\s,]|$)');
  static final RegExp continuesCharacterOverlay = RegExp(r'^\s*(?:/c|/x|/u)(?=[\s,]|$)');
  static final RegExp bareCharacterOverlay = RegExp(r'^\s*/co\s*$');
  static final RegExp startsBlock = RegExp(r'^\s*(?:/o|/c|/u|/)');
  static final RegExp characterLine = RegExp(r'^\s*/c(?=[\s,]|$)');
  static final RegExp overlayTokenPattern = RegExp(r'(?<=^|[\s,])(?:/o|/t)(?=[\s,]|$)');
  static final RegExp characterHeaderPattern = RegExp(r'^\s*/co[ \t]+(\S(?:.*\S)?)\s*$');
  static final RegExp _markersAndWeights = RegExp(
    r'//|(?:/c|/u|/x)(?=\s|$)|(?<=^|\s)/(?=\s|$)|[{}[\]]|-?[\d.]+::|::',
  );

  static String bareTag(String piece) => piece.replaceAll(_markersAndWeights, '').trim();
}

class OverlayToken {
  final String marker; // '/o' or '/t'
  final int start;
  final int end;
  final String? name;
  final int nameStart;

  const OverlayToken({
    required this.marker,
    required this.start,
    required this.end,
    required this.name,
    required this.nameStart,
  });
}

class OverlaySpan {
  final String marker; // '/o' or '/t'
  final String name;
  final int start;
  final int nameStart;
  final int nameEnd;
  int bodyEnd;
  int end;
  bool closed;

  OverlaySpan({
    required this.marker,
    required this.name,
    required this.start,
    required this.nameStart,
    required this.nameEnd,
    required this.bodyEnd,
    required this.end,
    required this.closed,
  });
}

class CharacterHeader {
  final String name;
  final int line;
  final int start;
  final int nameStart;
  final int nameEnd;

  const CharacterHeader({
    required this.name,
    required this.line,
    required this.start,
    required this.nameStart,
    required this.nameEnd,
  });
}

/// Only a `/o` or `/t` that starts its line opens an overlay; one after tags closes it.
List<OverlayToken> overlayTokens(String line) {
  if (!line.contains(PromptMarkers.overlay) && !line.contains(PromptMarkers.template)) {
    return const [];
  }
  final matches = PromptMarkers.overlayTokenPattern.allMatches(line).toList();
  if (matches.isEmpty) return const [];

  final tokens = <OverlayToken>[];
  for (var index = 0; index < matches.length; index++) {
    final match = matches[index];
    final start = match.start;
    final marker = match.group(0)!;
    final opens = index == 0 && line.substring(0, start).trim().isEmpty;
    final nextStart = index + 1 < matches.length ? matches[index + 1].start : line.length;
    final rest = line.substring(start + marker.length, nextStart);
    final name = rest.trim();
    if (!opens || name.isEmpty || name.startsWith(',')) {
      tokens.add(OverlayToken(
        marker: marker,
        start: start,
        end: start + marker.length,
        name: null,
        nameStart: start + marker.length,
      ));
    } else {
      final nameStart = start + marker.length + rest.indexOf(name);
      tokens.add(OverlayToken(
        marker: marker,
        start: start,
        end: nameStart + name.length,
        name: name,
        nameStart: nameStart,
      ));
    }
  }
  return tokens;
}

String? headerName(String line) => PromptMarkers.characterHeaderPattern.firstMatch(line)?.group(1);

List<CharacterHeader> characterHeaders(String text) {
  if (!text.contains(PromptMarkers.characterOverlay)) return const [];
  final headers = <CharacterHeader>[];
  var offset = 0;
  final lines = text.split('\n');
  for (var index = 0; index < lines.length; index++) {
    final line = lines[index];
    final name = headerName(line);
    if (name != null) {
      final markerEnd = line.indexOf(PromptMarkers.characterOverlay) + PromptMarkers.characterOverlay.length;
      final nameStart = offset + line.indexOf(name, markerEnd);
      headers.add(CharacterHeader(
        name: name,
        line: index,
        start: offset,
        nameStart: nameStart,
        nameEnd: nameStart + name.length,
      ));
    }
    offset += line.length + 1;
  }
  return headers;
}

List<OverlaySpan> overlaySpans(String text) {
  if (!text.contains(PromptMarkers.overlay) && !text.contains(PromptMarkers.template)) {
    return const [];
  }
  final spans = <OverlaySpan>[];
  final open = <OverlaySpan>[];
  var offset = 0;

  for (final line in text.split('\n')) {
    for (final token in overlayTokens(line)) {
      if (token.name != null) {
        final nameStart = offset + token.nameStart;
        final nameEnd = offset + token.end;
        final span = OverlaySpan(
          marker: token.marker,
          name: token.name!,
          start: offset + token.start,
          nameStart: nameStart,
          nameEnd: nameEnd,
          bodyEnd: text.length,
          end: text.length,
          closed: false,
        );
        spans.add(span);
        open.add(span);
        continue;
      }
      final idx = open.lastIndexWhere((span) => span.marker == token.marker);
      if (idx == -1) continue;
      final span = open.removeAt(idx);
      span.bodyEnd = offset + token.start;
      span.end = offset + token.end;
      span.closed = true;
    }
    offset += line.length + 1;
  }

  final headerStarts = characterHeaders(text).map((header) => header.start).toList();
  for (final span in open) {
    var next = text.length;
    for (final other in spans) {
      if (other.start > span.start && other.start < next) {
        next = other.start;
      }
    }
    for (final headerStart in headerStarts) {
      if (headerStart > span.start && headerStart < next) {
        next = headerStart;
      }
    }
    final end = span.nameEnd + text.substring(span.nameEnd, next).trimRight().length;
    span.bodyEnd = end;
    span.end = end;
  }
  return spans;
}

OverlaySpan? innermostSpan(List<OverlaySpan> spans, int offset) {
  for (var i = spans.length - 1; i >= 0; i--) {
    final span = spans[i];
    if (span.start <= offset && offset < span.end) return span;
  }
  return null;
}

String spanBody(String text, OverlaySpan span) => text.substring(span.nameEnd, span.bodyEnd).trim();

/// Unique tag keys in the text, excluding `/o`, `/t`, and `/co` marker tokens.
List<String> extractTagKeys(String text) {
  final strippedLines = text.split('\n').map((line) {
    if (headerName(line) != null) return '';
    var rest = line;
    final tokens = overlayTokens(line);
    for (var i = tokens.length - 1; i >= 0; i--) {
      final token = tokens[i];
      rest = rest.substring(0, token.start) + rest.substring(token.end);
    }
    return rest;
  });

  final keys = <String>[];
  final seen = <String>{};
  for (final line in strippedLines) {
    for (final piece in line.split(',')) {
      final key = tagKey(PromptMarkers.bareTag(piece));
      if (key.isNotEmpty && seen.add(key)) keys.add(key);
    }
  }
  return keys;
}

/// Preserves user additions/removals on an overlay copy when the source overlay changes.
String mergeOverlayChange(String copy, String before, String after) {
  final beforeKeys = extractTagKeys(before).toSet();
  final copyKeys = extractTagKeys(copy).toSet();

  final added = <String>[];
  for (final piece in copy.split(RegExp(r'[,\n]'))) {
    final tokens = overlayTokens(piece);
    final raw = tokens.isNotEmpty ? piece.substring(0, tokens.first.start) : piece;
    final tag = PromptMarkers.bareTag(raw);
    if (tag.isNotEmpty && !beforeKeys.contains(tagKey(tag))) {
      added.add(tag);
    }
  }

  final removed = beforeKeys.difference(copyKeys);
  final kept = removed.isNotEmpty
      ? after
          .split('\n')
          .map(
            (line) => line
                .split(',')
                .where((piece) => !removed.contains(tagKey(PromptMarkers.bareTag(piece))))
                .join(',')
                .trim(),
          )
          .join('\n')
      : after;

  final keptKeys = extractTagKeys(kept).toSet();
  final addedNew = added.where((tag) => !keptKeys.contains(tagKey(tag)));
  return [kept.replaceFirst(RegExp(r',\s*$'), ''), ...addedNew].where((part) => part.isNotEmpty).join(', ');
}

String renameSpans(String text, String? Function(String name) rename) {
  final named = <({int nameStart, int nameEnd, String name})>[
    for (final span in overlaySpans(text)) (nameStart: span.nameStart, nameEnd: span.nameEnd, name: span.name),
    for (final header in characterHeaders(text))
      (nameStart: header.nameStart, nameEnd: header.nameEnd, name: header.name),
  ]..sort((a, b) => b.nameStart.compareTo(a.nameStart));

  var result = text;
  for (final item in named) {
    final nextName = rename(item.name);
    if (nextName != null) {
      result = result.substring(0, item.nameStart) + nextName + result.substring(item.nameEnd);
    }
  }
  return result;
}

Set<String> overlayNamesInText(String text) => {
      for (final span in overlaySpans(text)) span.name,
      for (final header in characterHeaders(text)) header.name,
    };

/// Trims trailing blank lines while keeping spaces at the end of the last non-blank line (e.g. after `/x `).
String withoutBlankEnd(String text) => text.replaceFirst(RegExp(r'\n\s*$'), '');

String withOverlay(String text, String name, String body, {String marker = PromptMarkers.overlay}) {
  final closed = '$marker $name\n${body.trim()} $marker';
  return [withoutBlankEnd(text), closed].where((part) => part.trim().isNotEmpty).join('\n\n');
}

String withoutOverlay(String text, String name) {
  OverlaySpan? target;
  for (final span in overlaySpans(text)) {
    if (span.name == name) {
      target = span;
      break;
    }
  }
  if (target == null) return text;

  final before = text.substring(0, target.start).replaceFirst(RegExp(r'[ \t]+$'), '');
  final after = text.substring(target.end).replaceFirst(RegExp(r'^[ \t]*,?[ \t]*'), '');
  final gap = before.endsWith(',') && RegExp(r'^[^\s,]').hasMatch(after) ? ' ' : '';
  return withoutBlankEnd('$before$gap$after'.replaceAll(RegExp(r'\n{3,}'), '\n\n')).trimLeft();
}
