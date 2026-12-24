import type { MoveNode, RepertoireGame } from '../types/chess';
import { getDefaultCollapsedIds } from './buildVisualTree';

/** Carries the selection and open branches over to a freshly read copy of the same file. */
export function carryView(
  from: RepertoireGame,
  to: RepertoireGame,
  selectedId: string,
  collapsed: Set<string>,
): { selectedId: string; collapsed: Set<string> } {
  const next = getDefaultCollapsedIds(to);
  let selected = to.root.id;
  let deepest = 0;

  // Match moves by the line that leads to them; ids differ between parses.
  const stack: [MoveNode, MoveNode][] = [[from.root, to.root]];
  const onPath = new Set<string>();
  for (let n: MoveNode | undefined = from.nodesById.get(selectedId); n; n = from.nodesById.get(n.parentId ?? '')) {
    onPath.add(n.id);
  }

  while (stack.length) {
    const [a, b] = stack.pop()!;
    if (collapsed.has(`v:${a.id}`)) next.add(`v:${b.id}`);
    else next.delete(`v:${b.id}`);
    // If the selected move is gone, stay on the closest one that is left.
    if (onPath.has(a.id) && a.ply >= deepest) {
      selected = b.id;
      deepest = a.ply;
    }
    for (const child of a.children) {
      const match = b.children.find((c) => c.san === child.san);
      if (match) stack.push([child, match]);
    }
  }

  return { selectedId: selected, collapsed: next };
}
