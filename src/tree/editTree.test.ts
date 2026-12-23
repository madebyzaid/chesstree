import { describe, expect, it } from 'vitest';
import { parsePgn } from '../parser/pgnParser';
import { serializePgn } from '../parser/pgnSerializer';
import { buildVisualTree } from './buildVisualTree';
import { editTree } from './editTree';

const pgn = '1. e4 e5 (1... c5 2. Nf3 d6 (2... Nc6 {Pending})) 2. Nf3 *';
const find = (g: ReturnType<typeof parsePgn>, san: string) =>
  [...g.nodesById.values()].find((n) => n.san === san)!;
const moves = (g: ReturnType<typeof parsePgn>) => serializePgn(g).split('\n\n')[1];

describe('tree editing', () => {
  it('promotes one level, or makes the whole path main', () => {
    const a = parsePgn(pgn);
    editTree(a, find(a, 'Nc6').id, 'promote');
    expect(moves(a)).toContain('1. e4 e5 (1... c5 2. Nf3 Nc6');
    const b = parsePgn(pgn);
    editTree(b, find(b, 'Nc6').id, 'main');
    expect(moves(b)).toContain('1. e4 c5 (1... e5');
    expect(moves(b)).toContain('2. Nf3 Nc6');
  });

  it('deletes a move with everything after it', () => {
    const g = parsePgn(pgn);
    editTree(g, find(g, 'c5').id, 'delete');
    expect(g.totalMoves).toBe(3);
    expect(g.nodesById.size).toBe(4);
  });

  it('counts pending lines', () => {
    expect(buildVisualTree(parsePgn(pgn), new Set()).root.pendingCount).toBe(1);
  });
});
