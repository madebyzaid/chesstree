import type { MoveNode } from '../types/chess';

export interface Transposition {
  /** The main-est move that reaches the same position. */
  targetId: string;
  /** Moves that still follow this copy. */
  extra: number;
}

const size = (n: MoveNode): number => n.children.reduce((s, c) => s + 1 + size(c), 0);

/** Visits main lines first, so the first copy seen is the main-est one. */
export function findTranspositions(root: MoveNode): Map<string, Transposition> {
  const seen = new Map<string, string>();
  const found = new Map<string, Transposition>();
  const walk = (node: MoveNode, marked: boolean) => {
    const key = node.fen.split(' ').slice(0, 4).join(' ');
    const targetId = seen.get(key);
    if (targetId === undefined) seen.set(key, node.id);
    else if (!marked) found.set(node.id, { targetId, extra: size(node) });
    for (const child of node.children) walk(child, marked || found.has(node.id));
  };
  walk(root, false);
  return found;
}
