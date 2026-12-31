// Paragraph blocks separated by blank lines (\n\n) inside a prompt editor.
export type TextBlock = {
  readonly startLine: number;
  readonly endLine: number;
  readonly start: number;
  readonly end: number;
};

// Finds contiguous runs of non-empty lines, tracking both line indices and character offsets.
export function findParagraphBlocks(text: string): TextBlock[] {
  const lines = text.split('\n');
  const blocks: TextBlock[] = [];
  let offset = 0;
  let current: { startLine: number; endLine: number; start: number; end: number } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineEnd = offset + line.length;
    if (line.trim()) {
      if (!current) {
        current = { startLine: i, endLine: i, start: offset, end: lineEnd };
      } else {
        current.endLine = i;
        current.end = lineEnd;
      }
    } else if (current) {
      blocks.push(current);
      current = null;
    }
    offset = lineEnd + 1;
  }
  if (current) blocks.push(current);
  return blocks;
}

// Returns the [start, end] character range to delete in order to cleanly remove the given block
// along with its surrounding blank-line separator, leaving no stray leading/trailing blank lines.
export function blockRemovalRange(text: string, blocks: readonly TextBlock[], index: number): { start: number; end: number } | null {
  if (index < 0 || index >= blocks.length) return null;
  if (blocks.length === 1) return { start: 0, end: text.length };
  if (index === 0) return { start: 0, end: blocks[1].start };
  if (index === blocks.length - 1) return { start: blocks[index - 1].end, end: text.length };
  return { start: blocks[index].start, end: blocks[index + 1].start };
}
