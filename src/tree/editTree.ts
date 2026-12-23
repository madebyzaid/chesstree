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
