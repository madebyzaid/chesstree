import { describe, expect, it } from 'vitest';
import { parsePgn } from '../parser/pgnParser';
import { serializePgn } from '../parser/pgnSerializer';
import { addMove } from './editTree';

describe('playing moves and variation comments', () => {
  it('adds a new move once and follows it afterwards', () => {
    const g = parsePgn('1. e4 *');
    expect(addMove(g, g.root.id, 'd2', 'd4')!.added).toBe(true);
    expect(addMove(g, g.root.id, 'd2', 'd4')!.added).toBe(false);
    expect(addMove(g, g.root.id, 'e2', 'e5')).toBeNull();
    expect(serializePgn(g)).toContain('1. e4 (1. d4)');
  });

  it('keeps a comment at the start of a variation with its move', () => {
    const g = parsePgn('1. e4 e5 ({idea} 1... c5) *');
    expect(serializePgn(g)).toContain('({idea} 1... c5)');
    expect(g.root.children[0].comment).toBe('');
  });
});
