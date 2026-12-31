import { describe, expect, test } from 'bun:test'
import type { ReflowBlock } from '../../lib/api'
import {
  combineSelectedBlocks,
  getBlockLevel,
  getSelectionState,
  getSubtreeBlockIds,
  toggleHierarchicalSelection,
} from '../../components/reader/block-hierarchy'

const makeHeading = (id: string, level: number, text: string, startOffset: number): ReflowBlock => ({
  id,
  kind: 'heading',
  level,
  text,
  sourceExcerpt: text,
  startOffset,
  endOffset: startOffset + text.length,
})

const makeParagraph = (id: string, text: string, startOffset: number): ReflowBlock => ({
  id,
  kind: 'paragraph',
  text,
  sourceExcerpt: text,
  startOffset,
  endOffset: startOffset + text.length,
})

const tree: ReflowBlock[] = [
  makeHeading('h1-a', 1, 'Chapter 1: Storage', 0),
  makeHeading('h2-a', 2, 'Log-Structured Storage', 20),
  makeHeading('h3-a', 3, 'Append-Only Segments', 50),
  makeParagraph('p1', 'Writes append sequentially to the active segment.', 80),
  makeParagraph('p2', 'Hash indexes map keys to byte offsets.', 140),
  makeHeading('h3-b', 3, 'Compaction & Merging', 190),
  makeParagraph('p3', 'Compaction drops stale keys and merges segments.', 220),
  makeHeading('h2-b', 2, 'B-Trees', 280),
  makeParagraph('p4', 'B-Trees break storage into fixed-size pages.', 300),
  makeHeading('h1-b', 1, 'Chapter 2: Encoding', 360),
  makeParagraph('p5', 'Schemas evolve across rolling upgrades.', 390),
]

describe('block-hierarchy recursive section grouping', () => {
  test('computes structural depths and recursive subtrees across arbitrary heading levels', () => {
    expect(getBlockLevel(tree[0]!)).toBe(1)
    expect(getBlockLevel(tree[1]!)).toBe(2)
    expect(getBlockLevel(tree[2]!)).toBe(3)
    expect(getBlockLevel(tree[3]!)).toBe(Number.POSITIVE_INFINITY)

    // Clicking H3a selects H3a + P1 + P2 only (stops at sibling H3b)
    expect(getSubtreeBlockIds(tree, 2)).toEqual(['h3-a', 'p1', 'p2'])

    // Clicking H2a selects H2a + nested H3a (P1, P2) + nested H3b (P3), stopping at sibling H2b
    expect(getSubtreeBlockIds(tree, 1)).toEqual(['h2-a', 'h3-a', 'p1', 'p2', 'h3-b', 'p3'])

    // Clicking H1a selects everything down to next H1b
    expect(getSubtreeBlockIds(tree, 0)).toEqual(['h1-a', 'h2-a', 'h3-a', 'p1', 'p2', 'h3-b', 'p3', 'h2-b', 'p4'])

    // Clicking leaf P4 selects only P4
    expect(getSubtreeBlockIds(tree, 8)).toEqual(['p4'])
  })

  test('defaults to multi-select and preserves outside selections when toggling subtrees', () => {
    let selected = new Set<string>()

    // Select P5 in Chapter 2
    selected = toggleHierarchicalSelection(tree, selected, 10)
    expect([...selected]).toEqual(['p5'])

    // Also select H3a group — P5 stays selected!
    selected = toggleHierarchicalSelection(tree, selected, 2)
    expect([...selected]).toEqual(['p5', 'h3-a', 'p1', 'p2'])

    // Clicking H3a again deselects H3a subtree while preserving P5
    selected = toggleHierarchicalSelection(tree, selected, 2)
    expect([...selected]).toEqual(['p5'])

    // Clicking H2a selects its full subtree while preserving P5
    selected = toggleHierarchicalSelection(tree, selected, 1)
    expect(selected.has('p5')).toBe(true)
    expect(selected.has('h2-a')).toBe(true)
    expect(selected.has('p3')).toBe(true)
    expect(selected.has('h2-b')).toBe(false)
  })

  test('reports partial selection state on parent H2 and grandparent H1 when only leaf P1 is selected', () => {
    const selected = toggleHierarchicalSelection(tree, new Set(), 3) // P1 only
    expect(getSelectionState(tree, selected, 3)).toBe('selected') // P1
    expect(getSelectionState(tree, selected, 2)).toBe('partial')  // H3a
    expect(getSelectionState(tree, selected, 1)).toBe('partial')  // H2a
    expect(getSelectionState(tree, selected, 0)).toBe('partial')  // H1a
    expect(getSelectionState(tree, selected, 5)).toBe('none')     // H3b
    expect(getSelectionState(tree, selected, 7)).toBe('none')     // H2b
    expect(getSelectionState(tree, selected, 9)).toBe('none')     // H1b
  })

  test('combines selected blocks in reading order with earliest startOffset and lastSelectedIndex', () => {
    // Select P4 first, then H3a group (out of order)
    let selected = toggleHierarchicalSelection(tree, new Set(), 8) // P4
    selected = toggleHierarchicalSelection(tree, selected, 2) // H3a, P1, P2

    const combined = combineSelectedBlocks(tree, selected)
    expect(combined.selectedBlocks.map((b) => b.id)).toEqual(['h3-a', 'p1', 'p2', 'p4'])
    expect(combined.startOffset).toBe(50)
    expect(combined.lastSelectedIndex).toBe(8)
    expect(combined.combinedExcerpt).toContain('Append-Only Segments')
    expect(combined.combinedExcerpt).toContain('B-Trees break storage into fixed-size pages.')
    expect(combined.selectionKey).toBe('h3-a|p1|p2|p4')
  })
})
