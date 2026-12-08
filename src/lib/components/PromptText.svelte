<script lang="ts">
  import { blockEnds, highlightLines, parsePrompt, type Segment } from '$lib/prompt';
  import { CHARACTER, EXTRAS, UNDESIRED } from '$lib/promptMarkers';
  import { characterHeaders, tagKeys } from '$lib/overlayText';
  import { characterGhost, fromStored, overlayStore } from '$lib/state/overlays.svelte';
  import { tagKey } from '$lib/tags';
  import { TAG_COLOURS, type TagCategory } from '$lib/tagSuggestions';

  let { text, categories }: { text: string; categories?: ReadonlyMap<string, TagCategory> } = $props();

  // a tag's Danbooru colour, without the weight brackets around it
  const tagColour = (piece: string) => TAG_COLOURS[categories?.get(tagKey(piece.replace(/[{}[\]]|-?[\d.]+::|::/g, ''))) ?? 'tag'];

  const savedTags = $derived(new Map(overlayStore.overlays.map((overlay) => [overlay.name, new Set(tagKeys(fromStored(overlay.text)))])));

  // a character overlay's tags show after the /c line under its /co, or after the /co when it has none
  function characterGhosts(lines: readonly string[]) {
    const ghosts = new Map<number, string>();
    for (const header of characterHeaders(text)) {
      const tags = characterGhost(header.name);
      const line = /^\s*\/c(?=[\s,]|$)/.test(lines[header.line + 1] ?? '') ? header.line + 1 : header.line;
      if (tags) ghosts.set(line, tags);
    }
    return ghosts;
  }

  const highlighted = $derived.by(() => {
    const parsed = parsePrompt(text);
    return { lines: highlightLines(text, parsed, savedTags), ends: blockEnds(text, parsed), ghosts: characterGhosts(text.split('\n')) };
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

  // each character's markers, and the ghost /c where it ends, share a muted colour so it shows which go together. they're
  // spread around the colour wheel by the golden angle so neighbouring characters always look different, and /u
  // outside a character gets a plain one
  const COLOURED_MARKER = new RegExp([CHARACTER, UNDESIRED, EXTRAS].join('|'));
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

{#each highlighted.lines as segments, lineIndex (lineIndex)}{lineIndex ? '\n' : ''}{#each segments as { segment, parts }, index (index)}<span
      class={[KIND_CLASSES[segment.kind], segment.disabled && 'opacity-35']}
      style:background-color={segmentBackground(segment)}
      style:background-image={segment.emphasised ? weightBackground(segment.weight) : undefined}
      >{#each parts as { piece, ghost }, pieceIndex (pieceIndex)}<span
          class={[ghost && 'opacity-55']}
          style:color={categories && segment.kind === 'text' && piece !== ',' ? tagColour(piece) : undefined}
          >{piece}</span
        >{/each}</span
    >{/each}{#if highlighted.ends[lineIndex].length || highlighted.ghosts.has(lineIndex)}<!-- takes up no room, so the text stays lined up with what's typed --><span
      class="relative"
      ><span class="pointer-events-none absolute left-0 whitespace-nowrap opacity-55 select-none"
        >{#if highlighted.ghosts.has(lineIndex)}<span class="ms-1">{highlighted.ghosts.get(lineIndex)}</span>{/if}{#each highlighted.ends[lineIndex] as end, endIndex (endIndex)}<span
            class={['ms-1', KIND_CLASSES.marker]}
            style:background-color={end.marker === CHARACTER ? markerColour(end.characterNumber) : undefined}>{end.marker}</span
          >{/each}</span
      ></span
    >{/if}{/each}
