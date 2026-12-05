<script lang="ts">
  import { parsePrompt, PLACEHOLDER, type Segment } from '$lib/prompt';
  import { bareTag, innermostSpan } from '$lib/overlayText';
  import { CHARACTER_END, CHARACTER_START, EXTRAS, UNDESIRED } from '$lib/promptMarkers';
  import { overlayStore, overlayTags } from '$lib/state/overlays.svelte';
  import { tagKey } from '$lib/tags';
  import { TAG_COLOURS, type TagCategory } from '$lib/tagSuggestions';

  let { text, categories }: { text: string; categories?: ReadonlyMap<string, TagCategory> } = $props();

  // a tag's Danbooru colour, without the weight brackets around it
  const tagColour = (piece: string) => TAG_COLOURS[categories?.get(tagKey(piece.replace(/[{}[\]]|-?[\d.]+::|::/g, ''))) ?? 'tag'];

  const savedTags = $derived(new Map(overlayStore.overlays.map((overlay) => [overlay.name, new Set(overlayTags(overlay))])));

  // keeps each comma and <char> as its own part
  const PIECE_SPLIT = new RegExp(`(,|${PLACEHOLDER})`);

  // segments cut at their commas and <char>s, with the tags that came from the overlay around them marked
  const lines = $derived.by(() => {
    const { lines: parsedLines, spans } = parsePrompt(text);
    const hasSpans = spans.length > 0;
    let offset = 0;
    return parsedLines.map((segments) => {
      const rendered = segments.map((segment) => {
        const isText = segment.kind === 'text';
        const parts = segment.text.split(PIECE_SPLIT).map((piece) => {
          let ghost = false;
          if (hasSpans && isText && piece !== ',' && piece !== PLACEHOLDER && piece.trim()) {
            const span = innermostSpan(spans, offset);
            if (span) {
              const key = tagKey(bareTag(piece));
              ghost = !!key && (savedTags.get(span.name)?.has(key) ?? false);
            }
          }
          offset += piece.length;
          return { piece, ghost };
        });
        return { segment, parts };
      });
      offset += 1;
      return rendered;
    });
  });

  // weights blend between these, negatives get the wider range since they are usable much further out
  const WEIGHT_COLOURS: readonly (readonly [number, string])[] = [
    [-3, '#7b3fb5'],
    [-1.5, '#8b5cf6'],
    [0, '#14b8a6'],
    [1, '#22c55e'],
    [2, '#ff4d4d'],
  ];

  // only text inside weight syntax gets a background, at half strength so the text stays readable
  function weightBackground(weight: number) {
    const clamped = Math.min(Math.max(weight, WEIGHT_COLOURS[0][0]), WEIGHT_COLOURS.at(-1)![0]);
    const upper = Math.max(WEIGHT_COLOURS.findIndex(([stop]) => stop >= clamped), 1);
    const [lowStop, lowColour] = WEIGHT_COLOURS[upper - 1];
    const [highStop, highColour] = WEIGHT_COLOURS[upper];
    const share = (clamped - lowStop) / (highStop - lowStop);
    const colour = `color-mix(in oklab, ${highColour} ${Math.round(share * 100)}%, ${lowColour})`;
    const faded = `color-mix(in oklab, ${colour} 50%, transparent)`;
    // a gradient layers it over the tint of disabled text
    return `linear-gradient(${faded}, ${faded})`;
  }

  // each character's /char, /x, /u and /c markers share a muted colour, spread around the colour wheel by the golden
  // angle so neighbouring characters always look different, and /u outside a character gets a plain one
  const COLOURED_MARKER = new RegExp([CHARACTER_START, CHARACTER_END, UNDESIRED, EXTRAS].join('|'));
  const markerColour = (characterNumber: number | null) =>
    characterNumber === null ? 'oklch(0.45 0.02 260)' : `oklch(0.45 0.09 ${(characterNumber * 137.508) % 360})`;

  function segmentBackground(segment: Segment) {
    if (segment.disabled) return 'color-mix(in oklab, var(--color-foreground) 8%, transparent)';
    if (segment.kind === 'marker' && COLOURED_MARKER.test(segment.text)) return markerColour(segment.characterNumber);
  }

  const KIND_CLASSES: Record<Segment['kind'], string> = {
    marker: 'text-primary/70',
    emphasis: 'text-foreground/50',
    text: '',
    // like <char>, a tint behind it says it's not a tag
    lora: 'bg-orange-500/20 text-orange-300',
  };
</script>

{#each lines as segments, lineIndex (lineIndex)}{lineIndex ? '\n' : ''}{#each segments as { segment, parts }, index (index)}<span
      class={[KIND_CLASSES[segment.kind], segment.disabled && 'opacity-35']}
      style:background-color={segmentBackground(segment)}
      style:background-image={segment.emphasised ? weightBackground(segment.weight) : undefined}
      >{#each parts as { piece, ghost }, pieceIndex (pieceIndex)}<span
          class={[piece === PLACEHOLDER && 'bg-pink-500/25 text-pink-300', ghost && 'opacity-55']}
          style:color={categories && segment.kind === 'text' && piece !== ',' && piece !== PLACEHOLDER ? tagColour(piece) : undefined}
          >{piece}</span
        >{/each}</span
    >{/each}{/each}
