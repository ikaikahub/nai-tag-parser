<script lang="ts">
  import { parsePrompt, PLACEHOLDER, type Segment } from '$lib/prompt';
  import { innermostSpan, overlaySpans, tagKeys } from '$lib/overlayText';
  import { overlayStore, overlayTags } from '$lib/state/overlays.svelte';
  import { tagKey } from '$lib/tags';
  import { TAG_COLOURS, type TagCategory } from '$lib/tagSuggestions';

  let { text, categories }: { text: string; categories?: ReadonlyMap<string, TagCategory> } = $props();

  // a tag's Danbooru colour, without the weight brackets around it
  const tagColour = (piece: string) => TAG_COLOURS[categories?.get(tagKey(piece.replace(/[{}[\]]|-?[\d.]+::|::/g, ''))) ?? 'tag'];

  const parsed = $derived(parsePrompt(text));

  const spans = $derived(overlaySpans(text));
  const savedTags = $derived(new Map(overlayStore.overlays.map((overlay) => [overlay.name, new Set(overlayTags(overlay))])));
  const lineStarts = $derived(text.split('\n').reduce<number[]>((starts, line) => [...starts, starts.at(-1)! + line.length + 1], [0]));

  // a segment cut at its commas and <char>s, with the tags that came from the overlay around them marked
  function pieces(lineIndex: number, segments: readonly Segment[], index: number) {
    let offset = lineStarts[lineIndex] + segments.slice(0, index).reduce((length, segment) => length + segment.text.length, 0);
    return segments[index].text.split(PIECE_SPLIT).map((piece) => {
      const span = segments[index].kind === 'text' && piece.trim() ? innermostSpan(spans, offset) : undefined;
      offset += piece.length;
      const ghost = !!span && tagKeys(piece).some((key) => savedTags.get(span.name)?.has(key));
      return { piece, ghost };
    });
  }
  // keeps each comma and <char> as its own part
  const PIECE_SPLIT = new RegExp(`(,|${PLACEHOLDER})`);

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

  // each character's /c and /u markers share a muted colour, spread around the colour wheel by the golden angle
  // so neighbouring characters always look different, and /u outside a character gets a plain one
  const markerColour = (characterNumber: number | null) =>
    characterNumber === null ? 'oklch(0.45 0.02 260)' : `oklch(0.45 0.09 ${(characterNumber * 137.508) % 360})`;

  function segmentBackground(segment: Segment) {
    if (segment.disabled) return 'color-mix(in oklab, var(--color-foreground) 8%, transparent)';
    if (segment.kind === 'marker' && /\/[cu]/.test(segment.text)) return markerColour(segment.characterNumber);
  }

  const KIND_CLASSES: Record<Segment['kind'], string> = {
    marker: 'text-primary/70',
    emphasis: 'text-foreground/50',
    text: '',
  };
</script>

{#each parsed.lines as segments, lineIndex (lineIndex)}{lineIndex ? '\n' : ''}{#each segments as segment, index (index)}<span
      class={[KIND_CLASSES[segment.kind], segment.disabled && 'opacity-35']}
      style:background-color={segmentBackground(segment)}
      style:background-image={segment.emphasised ? weightBackground(segment.weight) : undefined}
      >{#each pieces(lineIndex, segments, index) as { piece, ghost }, pieceIndex (pieceIndex)}<span
          class={[piece === PLACEHOLDER && 'bg-pink-500/25 text-pink-300', ghost && 'opacity-55']}
          style:color={categories && segment.kind === 'text' && piece !== ',' && piece !== PLACEHOLDER ? tagColour(piece) : undefined}
          >{piece}</span
        >{/each}</span
    >{/each}{/each}
