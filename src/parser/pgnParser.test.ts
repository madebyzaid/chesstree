import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePgn } from './pgnParser';
import { serializePgn } from './pgnSerializer';
import { mergeCommentWithNote, parseComment, setPrimaryNag } from './annotations';
import type { MoveNode, RepertoireGame } from '../types/chess';

function findPath(game: RepertoireGame, sans: string[]): MoveNode | null {
  let curr = game.root;
  for (const san of sans) {
    const next = curr.children.find((c) => c.san === san);
    if (!next) return null;
    curr = next;
  }
  return curr;
}

function collectSignature(node: MoveNode): string {
  const kids = node.children.map((c) => collectSignature(c)).join('|');
  return `${node.san}[${node.nags.join(',')}]<${node.comment}>(${kids})`;
}

describe('PGN recursive parser', () => {
  it('parses headers, root comments, nested variations, NAGs, and evals', () => {
    const sample = `[Event "Test"]
[White "A"]
[Black "B"]
[Result "*"]

{[%eval +0.10] Start note} 1. e4 {[%eval +0.25]} e5 (1... c5 $1 {[%eval +0.20] Sicilian} 2. Nf3 (2. Nc3 $5 Nc6) 2... d6) 2. Nf3 Nc6 3. Bb5! *`;

    const game = parsePgn(sample);
    expect(game.warnings).toEqual([]);
    expect(game.headers.Event).toBe('Test');
    expect(game.root.eval?.value).toBeCloseTo(0.1);
    expect(game.root.note).toBe('Start note');

    const e4 = findPath(game, ['e4']);
    expect(e4?.children.map((c) => c.san)).toEqual(['e5', 'c5']);

    const c5 = findPath(game, ['e4', 'c5']);
    expect(c5?.nags).toEqual([1]);
    expect(c5?.note).toBe('Sicilian');
    expect(c5?.eval?.raw).toBe('+0.20');
    expect(c5?.children.map((c) => c.san)).toEqual(['Nf3', 'Nc3']);

    const bb5 = findPath(game, ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);
    expect(bb5?.nags).toEqual([1]);

    // Round-trip preserves full structure, comments, and NAGs
    const exported = serializePgn(game);
    const reparsed = parsePgn(exported);
    expect(reparsed.warnings).toEqual([]);
    expect(collectSignature(reparsed.root)).toBe(collectSignature(game.root));
  });

  it('handles symbolic NAGs and mate evals', () => {
    const game = parsePgn('1. f3 e5 2. g4?? {[%eval #-1]} Qh4#!! {[%eval #0]} 0-1');
    expect(game.warnings).toEqual([]);
    const g4 = findPath(game, ['f3', 'e5', 'g4']);
    expect(g4?.nags).toEqual([4]);
    expect(g4?.eval).toEqual({ type: 'mate', value: -1, raw: '#-1' });
    const qh4 = findPath(game, ['f3', 'e5', 'g4', 'Qh4#']);
    expect(qh4?.nags).toEqual([3]);
    expect(game.result).toBe('0-1');
  });

  it('handles annotation helpers without losing command tags', () => {
    const raw = '{[%eval +0.20] [%cal Gg5f6,Ge7f6]pending}'.slice(1, -1);
    const parsed = parseComment(raw);
    expect(parsed.eval?.value).toBeCloseTo(0.2);
    expect(parsed.note).toBe('pending');

    const updated = mergeCommentWithNote(raw, 'Review this idea');
    expect(updated).toContain('[%eval +0.20]');
    expect(updated).toContain('[%cal Gg5f6,Ge7f6]');
    expect(updated).toContain('Review this idea');
    expect(updated).not.toContain('pending');

    expect(setPrimaryNag([1, 14], 3)).toEqual([3, 14]);
    expect(setPrimaryNag([3, 14], null)).toEqual([14]);
  });

  it("parses and round-trips Zaid's full repertoire PGN cleanly", () => {
    const pgnPath = resolve(__dirname, '__fixtures__/user-repertoire.pgn');
    const pgn = readFileSync(pgnPath, 'utf8');
    const game = parsePgn(pgn);

    expect(game.warnings).toEqual([]);
    expect(game.headers.Orientation).toBe('white');
    expect(game.headers.Start).toBe('[0,0,0,0,0]');
    expect(game.root.eval).toEqual({ type: 'cp', value: 0.28, raw: '+0.28' });
    expect(game.totalMoves).toBeGreaterThan(200);

    // Check key branch after 3. Nc3
    const nc3 = findPath(game, ['d4', 'd5', 'c4', 'e6', 'Nc3']);
    expect(nc3).not.toBeNull();
    expect(nc3?.children.map((c) => c.san)).toEqual([
      'Nf6',
      'dxc4',
      'c6',
      'Bb4',
      'a6',
      'c5',
    ]);

    // Check deep tactical line with mate evals & $3 NAGs
    const g7 = findPath(game, [
      'd4',
      'd5',
      'c4',
      'e6',
      'Nc3',
      'dxc4',
      'e4',
      'Bb4',
      'Bxc4',
      'c5',
      'Nf3',
      'Nf6',
      'O-O',
    ]);
    expect(g7?.nags).toEqual([3]);

    // Check [%cal ...] + pending tag parsing
    const re8 = findPath(game, [
      'd4',
      'd5',
      'c4',
      'e6',
      'Nc3',
      'Nf6',
      'cxd5',
      'exd5',
      'Bg5',
      'Be7',
      'e3',
      'O-O',
      'Bd3',
      'Re8',
    ]);
    expect(re8?.note).toBe('pending');
    expect(re8?.comment).toContain('[%cal Gg5f6,Ge7f6]');

    // Export and re-parse must be structurally identical with zero warnings
    const exported = serializePgn(game);
    const reparsed = parsePgn(exported);
    expect(reparsed.warnings).toEqual([]);
    expect(reparsed.totalMoves).toBe(game.totalMoves);
    expect(collectSignature(reparsed.root)).toBe(collectSignature(game.root));
  });
});
