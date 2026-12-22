import { describe, expect, it } from 'vitest';
import { buildVisualTree } from './buildVisualTree';
import { layoutTree } from './layoutTree';
import type { MoveNode, RepertoireGame } from '../types/chess';

function buildSyntheticTree(targetMoves: number): RepertoireGame {
  const nodesById = new Map<string, MoveNode>();
  let nextId = 1;

  const root: MoveNode = {
    id: 'n0',
    parentId: null,
    san: '',
    uci: '',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    ply: 0,
    moveNumber: 0,
    color: 'b',
    nags: [],
    comment: '',
    note: '',
    eval: null,
    children: [],
  };
  nodesById.set(root.id, root);

  const queue: MoveNode[] = [root];
  const sampleSans = ['e4', 'd4', 'c4', 'Nf3', 'g3', 'b3'];

  while (nextId <= targetMoves && queue.length > 0) {
    const parent = queue.shift()!;
    const branchCount = parent.ply % 4 === 0 ? 3 : parent.ply % 2 === 0 ? 2 : 1;

    for (let i = 0; i < branchCount && nextId <= targetMoves; i++) {
      const id = `n${nextId++}`;
      const child: MoveNode = {
        id,
        parentId: parent.id,
        san: sampleSans[(nextId + i) % sampleSans.length],
        uci: 'e2e4',
        fen: root.fen,
        ply: parent.ply + 1,
        moveNumber: Math.floor(parent.ply / 2) + 1,
        color: parent.ply % 2 === 0 ? 'w' : 'b',
        nags: nextId % 11 === 0 ? [1] : nextId % 17 === 0 ? [3] : [],
        comment: '',
        note: '',
        eval: null,
        children: [],
      };
      parent.children.push(child);
      nodesById.set(id, child);
      queue.push(child);
    }
  }

  return {
    headers: {},
    headerOrder: [],
    startFen: root.fen,
    result: '*',
    root,
    nodesById,
    totalMoves: nextId - 1,
    warnings: [],
  };
}

describe('2000+ move performance', () => {
  it('groups and lays out 2500 moves cleanly in well under a second', () => {
    const game = buildSyntheticTree(2500);
    expect(game.totalMoves).toBe(2500);

    const t0 = performance.now();
    const visual = buildVisualTree(game, new Set());
    const layoutH = layoutTree(visual.root, 'horizontal');
    const layoutV = layoutTree(visual.root, 'vertical');
    const elapsed = performance.now() - t0;

    expect(layoutH.nodes.length).toBeGreaterThan(1000);
    expect(layoutV.nodes.length).toBe(layoutH.nodes.length);
    expect(elapsed).toBeLessThan(1000);
  });
});
