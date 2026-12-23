import { Chess } from 'chess.js';
import type { MoveNode, RepertoireGame } from '../types/chess';

export type EditKind = 'promote' | 'main' | 'delete';

/** Changes the game in place. Returns false if there was nothing to change. */
export function editTree(game: RepertoireGame, moveId: string, kind: EditKind): boolean {
  let node: MoveNode | undefined = game.nodesById.get(moveId);
  if (!node?.parentId) return false;

  if (kind === 'delete') {
    const siblings = game.nodesById.get(node.parentId)!.children;
    siblings.splice(siblings.indexOf(node), 1);
    const stack = [node];
    while (stack.length) {
      const n = stack.pop()!;
      game.nodesById.delete(n.id);
      game.totalMoves--;
      stack.push(...n.children);
    }
    return true;
  }

  let changed = false;
  while (node?.parentId) {
    const parent: MoveNode = game.nodesById.get(node.parentId)!;
    const i = parent.children.indexOf(node);
    if (i > 0) {
      parent.children.splice(i, 1);
      parent.children.splice(kind === 'main' ? 0 : i - 1, 0, node);
      changed = true;
      if (kind === 'promote') break;
    }
    node = parent;
  }
  return changed;
}

/** Follows the move if it is already there, otherwise adds it as the last variation. */
export function addMove(game: RepertoireGame, parentId: string, from: string, to: string, promotion?: string) {
  const parent = game.nodesById.get(parentId)!;
  const chess = new Chess(parent.fen);
  let played;
  try {
    played = chess.move({ from, to, promotion });
  } catch {
    return null;
  }
  const uci = `${from}${to}${played.promotion ?? ''}`;
  const existing = parent.children.find((c) => c.uci === uci);
  if (existing) return { node: existing, added: false };

  let i = game.nodesById.size;
  while (game.nodesById.has(`u${i}`)) i++;
  const node: MoveNode = {
    id: `u${i}`, parentId, san: played.san, uci, fen: chess.fen(), ply: parent.ply + 1,
    moveNumber: Number(parent.fen.split(' ')[5]) || 1, color: played.color,
    nags: [], comment: '', note: '', eval: null, children: [],
  };
  parent.children.push(node);
  game.nodesById.set(node.id, node);
  game.totalMoves++;
  return { node, added: true };
}
