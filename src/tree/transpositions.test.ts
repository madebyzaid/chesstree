import { describe, expect, it } from 'vitest';
import { parsePgn } from '../parser/pgnParser';
import { findTranspositions } from './transpositions';

describe('transpositions', () => {
  it('marks only the first meeting move of the sideline', () => {
    const g = parsePgn('1. d4 (1. c4 e6 2. d4 d5) 1... e6 2. c4 *');
    const marks = [...findTranspositions(g.root)];
    expect(marks).toHaveLength(1);
    const [id, mark] = marks[0];
    expect(g.nodesById.get(id)!.san).toBe('d4');
    expect(g.nodesById.get(mark.targetId)!.san).toBe('c4');
    expect(mark.extra).toBe(1);
  });
});
