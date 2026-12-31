import type { ReflowBlock } from '../../lib/api'

export type HierarchicalSelectionState = 'none' | 'partial' | 'selected'

export interface CombinedBlockSelection {
  selectedBlocks: ReflowBlock[]
  combinedExcerpt: string
  startOffset: number
  selectionKey: string
  lastSelectedIndex: number
}

/**
 * Returns the structural hierarchy depth of a block.
 * Headings use their numeric level (1 = highest parent, 2 = child, 3 = grandchild, ...).
 * Leaf content blocks (paragraph, list_item, quote, code) return Infinity.
 */
export function getBlockLevel(block: ReflowBlock): number {
  if (block.kind === 'heading') {
    return typeof block.level === 'number' && Number.isFinite(block.level) ? block.level : 2
  }
  return Number.POSITIVE_INFINITY
}

/**
 * Computes the recursive subtree of block IDs governed by `blocks[index]`.
 * - Leaf blocks return `[block.id]`.
 * - Heading blocks return `[heading.id, ...all nested lower-level headings and leaf blocks]`
 *   until the next sibling or ancestor heading (`level <= parentLevel`).
 */
export function getSubtreeBlockIds(blocks: ReflowBlock[], index: number): string[] {
  const target = blocks[index]
  if (!target) return []
  if (target.kind !== 'heading') return [target.id]

  const parentLevel = getBlockLevel(target)
  const ids: string[] = [target.id]

  for (let j = index + 1; j < blocks.length; j += 1) {
    const candidate = blocks[j]!
    if (candidate.kind === 'heading' && getBlockLevel(candidate) <= parentLevel) {
      break
    }
    ids.push(candidate.id)
  }

  return ids
}

/**
 * Default multi-select toggle with recursive hierarchical grouping:
 * - If every block in the clicked block's subtree is already selected, deselects that subtree.
 * - Otherwise selects every block in that subtree while preserving all selections outside it.
 */
export function toggleHierarchicalSelection(
  blocks: ReflowBlock[],
  currentSelected: ReadonlySet<string>,
  clickedIndex: number,
): Set<string> {
  const subtree = getSubtreeBlockIds(blocks, clickedIndex)
  const next = new Set(currentSelected)
  if (subtree.length === 0) return next

  const allSelected = subtree.every((id) => next.has(id))
  if (allSelected) {
    for (const id of subtree) next.delete(id)
  } else {
    for (const id of subtree) next.add(id)
  }
  return next
}

/**
 * Computes whether a block (or heading subtree) is unselected, partially selected, or fully selected.
 */
export function getSelectionState(
  blocks: ReflowBlock[],
  selected: ReadonlySet<string>,
  index: number,
): HierarchicalSelectionState {
  const subtree = getSubtreeBlockIds(blocks, index)
  if (subtree.length === 0) return 'none'

  let count = 0
  for (const id of subtree) {
    if (selected.has(id)) count += 1
  }

  if (count === 0) return 'none'
  if (count === subtree.length) return 'selected'
  return 'partial'
}

/**
 * Combines all currently selected blocks in page reading order for unified Explain / Save Card actions.
 */
export function combineSelectedBlocks(
  blocks: ReflowBlock[],
  selected: ReadonlySet<string>,
): CombinedBlockSelection {
  const selectedBlocks: ReflowBlock[] = []
  let lastSelectedIndex = -1

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]!
    if (selected.has(block.id)) {
      selectedBlocks.push(block)
      lastSelectedIndex = i
    }
  }

  const combinedExcerpt = selectedBlocks
    .map((block) => (block.sourceExcerpt || block.text).trim())
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 2900)

  return {
    selectedBlocks,
    combinedExcerpt,
    startOffset: selectedBlocks[0]?.startOffset ?? 0,
    selectionKey: selectedBlocks.map((block) => block.id).join('|'),
    lastSelectedIndex,
  }
}
