import { describe, expect, it } from 'vitest';
import { blockRemovalRange, findParagraphBlocks } from './promptBlocks';

function removeBlock(text: string, index: number) {
  const blocks = findParagraphBlocks(text);
  const range = blockRemovalRange(text, blocks, index);
  if (!range) return text;
  return text.slice(0, range.start) + text.slice(range.end);
}

describe('findParagraphBlocks', () => {
  it('returns empty for empty or whitespace-only text', () => {
    expect(findParagraphBlocks('')).toEqual([]);
    expect(findParagraphBlocks('   \n\n  \t ')).toEqual([]);
  });

  it('groups consecutive non-blank lines into a single block', () => {
    const text = '1girl, solo\n\n/co bocchi\n/c pink hair\n/x guitar\n\n/u worst quality';
    const blocks = findParagraphBlocks(text);
    expect(blocks.map((b) => [b.startLine, b.endLine])).toEqual([
      [0, 0],
      [2, 4],
      [6, 6],
    ]);
    expect(blocks.map((b) => text.slice(b.start, b.end))).toEqual([
      '1girl, solo',
      '/co bocchi\n/c pink hair\n/x guitar',
      '/u worst quality',
    ]);
  });

  it('treats whitespace-only lines as blank separators', () => {
    const text = 'first block\n   \nsecond block';
    expect(findParagraphBlocks(text)).toHaveLength(2);
  });
});

describe('blockRemovalRange', () => {
  it('clears the entire text when removing the only block', () => {
    expect(removeBlock('1girl, solo', 0)).toBe('');
    expect(removeBlock('\n  1girl, solo\n\n', 0)).toBe('');
  });

  it('removes the first block and its trailing blank lines', () => {
    expect(removeBlock('first\n\nsecond\n\nthird', 0)).toBe('second\n\nthird');
    expect(removeBlock('\n\nfirst\n\n\nsecond', 0)).toBe('second');
  });

  it('removes a middle multi-line block while keeping one separator', () => {
    const text = '1girl, solo\n\n/co bocchi\n/c pink hair\n/x guitar\n\n/u worst quality';
    expect(removeBlock(text, 1)).toBe('1girl, solo\n\n/u worst quality');
  });

  it('removes the last block and its preceding blank lines', () => {
    expect(removeBlock('first\n\nsecond\n\nthird', 2)).toBe('first\n\nsecond');
    expect(removeBlock('first\n\nsecond\n\n', 1)).toBe('first');
  });
});
