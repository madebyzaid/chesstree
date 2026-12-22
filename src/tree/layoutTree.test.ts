import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePgn } from '../parser/pgnParser';
import { buildVisualTree, getDefaultCollapsedIds } from './buildVisualTree';
import { layoutTree, type LayoutNode } from './layoutTree';

function hasOverlap(a: LayoutNode, b: LayoutNode): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function assertNoOverlaps(nodes: LayoutNode[]): void {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (hasOverlap(nodes[i], nodes[j])) {
        throw new Error(
          `Overlap detected between ${nodes[i].id} and ${nodes[j].id}`,
        );
      }
    }
  }
}

describe('Visual grouping and d3-hierarchy layout', () => {
  const pgn = readFileSync(
    resolve(__dirname, '../parser/__fixtures__/user-repertoire.pgn'),
    'utf8',
  );
  const game = parsePgn(pgn);

  it('groups forced sequences and opens only the first two levels at start', () => {
    const collapsed = getDefaultCollapsedIds(game);
    const { root } = buildVisualTree(game, collapsed);

    // Depth 0 (Start) is open, Depth 1 (1.d4 d5 2.c4 e6 3.Nc3) is open
    expect(root.collapsed).toBe(false);
    expect(root.children.length).toBe(1);
    const opening = root.children[0];
    expect(opening.moves.map((m) => m.san)).toEqual(['d4', 'd5', 'c4', 'e6', 'Nc3']);
    expect(opening.collapsed).toBe(false);

    // Depth 2 shows all 6 replies after 3. Nc3, and ones with continuations start collapsed
    expect(opening.children.length).toBe(6);
    const nf6 = opening.children.find((c) => c.moves[0].san === 'Nf6')!;
    expect(nf6.hasChildren).toBe(true);
    expect(nf6.collapsed).toBe(true);

    const c6 = opening.children.find((c) => c.moves[0].san === 'c6')!;
    expect(c6.hasChildren).toBe(false);
    expect(c6.collapsed).toBe(false);
  });

  it('produces zero overlapping nodes in both horizontal and vertical layouts (default & fully expanded)', () => {
    const defaultCollapsed = getDefaultCollapsedIds(game);
    const defaultTree = buildVisualTree(game, defaultCollapsed);
    const fullTree = buildVisualTree(game, new Set());

    for (const orientation of ['horizontal', 'vertical'] as const) {
      const lDefault = layoutTree(defaultTree.root, orientation);
      expect(lDefault.nodes.length).toBe(8); // Start + 1.d4..3.Nc3 + 6 replies
      assertNoOverlaps(lDefault.nodes);

      const lFull = layoutTree(fullTree.root, orientation);
      expect(lFull.nodes.length).toBeGreaterThan(50);
      assertNoOverlaps(lFull.nodes);
    }
  });
});
