import { describe, expect, it } from 'vitest';
import { parsePgn } from './pgnParser';
import { serializePgn } from './pgnSerializer';

describe('PGN import edge cases', () => {
  it('survives a stray closing brace', () => {
    expect(parsePgn('1. e4 } e5 *').totalMoves).toBe(2);
  });

  it('round-trips a comment with braces', () => {
    const game = parsePgn('1. e4 *');
    game.root.children[0].comment = 'plan {d4} next';
    const again = parsePgn(serializePgn(game));
    expect(again.warnings).toEqual([]);
    expect(again.root.children[0].comment).toBe('plan (d4) next');
  });

  it('merges multiple games from the root', () => {
    const game = parsePgn('[Event "A"]\n\n1. e4 {main} e5 *\n\n[Event "B"]\n\n1. d4 d5 *\n\n[Event "C"]\n\n1. e4 {main} c5 *');
    expect(game.warnings).toEqual([]);
    expect(game.root.children.map((c) => c.san)).toEqual(['e4', 'd4']);
    expect(game.root.children[0].children.map((c) => c.san)).toEqual(['e5', 'c5']);
    expect(game.root.children[0].comment).toBe('main');
  });

  it('drops the rest of a line after an illegal move', () => {
    const game = parsePgn('1. e4 e5 (1... c5 2. Ke3 Nc6 (2... d6) 3. d4) 2. Nf3 *');
    expect(game.warnings).toHaveLength(1);
    expect(game.totalMoves).toBe(4);
  });
});
