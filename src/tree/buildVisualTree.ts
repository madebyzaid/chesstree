import type { MoveNode, RepertoireGame } from '../types/chess';
import { findTranspositions, type Transposition } from './transpositions';

export interface VisualNode {
  id: string;
  isRoot: boolean;
  /** Consecutive forced moves grouped in this node (empty for Start root). */
  moves: MoveNode[];
  /** Depth in the visual tree (0 = Start root). */
  depth: number;
  parentId: string | null;
  children: VisualNode[];
  /** Whether the underlying tail MoveNode has any replies. */
  hasChildren: boolean;
  /** Total number of MoveNodes strictly inside this node's subtree (used for collapsed badge). */
  descendantMoveCount: number;
  /** Whether this node's children are currently hidden. */
  collapsed: boolean;
  /** This box ends a line whose last comment is "pending". */
  pending: boolean;
  /** Pending lines below this box. */
  pendingCount: number;
  /** Transposition marker for each move, in the same order as moves. */
  marks: (Transposition | undefined)[];
}

export interface VisualTreeResult {
  root: VisualNode;
  visualById: Map<string, VisualNode>;
  moveIdToVisualId: Map<string, string>;
}

/**
 * Returns the initial set of collapsed visual node IDs so only the first
 * two levels (depth 0 and depth 1) are open at start, exposing depth 2.
 */
export function getDefaultCollapsedIds(game: RepertoireGame): Set<string> {
  const collapsed = new Set<string>();
  const { root } = buildVisualTree(game, new Set());

  function walk(node: VisualNode): void {
    if (node.depth >= 2 && node.hasChildren) {
      collapsed.add(node.id);
    }
    for (const child of node.children) {
      walk(child);
    }
  }

  walk(root);
  return collapsed;
}

/**
 * Collects all visual node IDs strictly between `root` and `targetMoveId`
 * (inclusive of ancestors) so callers can auto-expand to reveal a selected move.
 */
export function getAncestorVisualIds(
  visualById: Map<string, VisualNode>,
  visualId: string,
): string[] {
  const ids: string[] = [];
  let curr = visualById.get(visualId);
  while (curr && curr.parentId) {
    ids.push(curr.parentId);
    curr = visualById.get(curr.parentId);
  }
  return ids;
}

/**
 * Groups forced sequences (nodes with exactly 1 child) into single visual nodes.
 * All replies at any branch point remain equal children with zero hierarchy bias.
 */
export function buildVisualTree(
  game: RepertoireGame,
  collapsedIds: ReadonlySet<string>,
): VisualTreeResult {
  const visualById = new Map<string, VisualNode>();
  const moveIdToVisualId = new Map<string, string>();

  const transpositions = findTranspositions(game.root);

  function buildFromMove(
    startMove: MoveNode,
    parentVisualId: string,
    depth: number,
  ): VisualNode {
    const moves: MoveNode[] = [startMove];
    let tail = startMove;

    while (tail.children.length === 1) {
      tail = tail.children[0];
      moves.push(tail);
    }

    const id = `v:${startMove.id}`;
    const hasChildren = tail.children.length > 0;
    const collapsed = hasChildren && collapsedIds.has(id);

    for (const m of moves) {
      moveIdToVisualId.set(m.id, id);
    }

    const children: VisualNode[] = [];
    let descendantMoveCount = 0;

    // Always compute descendant count; build full child objects so callers can
    // inspect all nodes for collapse toggles or expand-all.
    if (hasChildren) {
      for (const reply of tail.children) {
        const childVisual = buildFromMove(reply, id, depth + 1);
        children.push(childVisual);
        descendantMoveCount += childVisual.moves.length + childVisual.descendantMoveCount;
      }
    }

    const pending = !hasChildren && /^[Pp]ending$/.test(tail.note.trim());
    const pendingCount = children.reduce((s, c) => s + c.pendingCount + Number(c.pending), 0);

    const node: VisualNode = {
      pending,
      pendingCount,
      marks: moves.map((m) => transpositions.get(m.id)),
      id,
      isRoot: false,
      moves,
      depth,
      parentId: parentVisualId,
      children,
      hasChildren,
      descendantMoveCount,
      collapsed,
    };

    visualById.set(id, node);
    return node;
  }

  const rootId = `v:${game.root.id}`;
  moveIdToVisualId.set(game.root.id, rootId);

  const rootChildren: VisualNode[] = [];
  let rootDesc = 0;
  for (const child of game.root.children) {
    const v = buildFromMove(child, rootId, 1);
    rootChildren.push(v);
    rootDesc += v.moves.length + v.descendantMoveCount;
  }

  const root: VisualNode = {
    pending: false,
    marks: [],
    pendingCount: rootChildren.reduce((s, c) => s + c.pendingCount + Number(c.pending), 0),
    id: rootId,
    isRoot: true,
    moves: [game.root],
    depth: 0,
    parentId: null,
    children: rootChildren,
    hasChildren: game.root.children.length > 0,
    descendantMoveCount: rootDesc,
    collapsed: game.root.children.length > 0 && collapsedIds.has(rootId),
  };

  visualById.set(rootId, root);
  return { root, visualById, moveIdToVisualId };
}

/**
 * Returns the visual tree node's full list of child IDs in order,
 * respecting collapse state (returns [] if collapsed).
 */
export function getVisibleChildren(node: VisualNode): VisualNode[] {
  return node.collapsed ? [] : node.children;
}
