import { describe, expect, it } from 'vitest';
import { parsePgn } from '../parser/pgnParser';
import { carryView } from './carryView';

describe('carryView', () => {
  const before = parsePgn('1. d4 d5 2. c4 e6 *');
  const e6 = before.root.children[0].children[0].children[0].children[0];

  it('keeps the selected move when moves are added', () => {
    const after = parsePgn('1. d4 d5 (1... Nf6) 2. c4 e6 3. Nc3 *');
    const view = carryView(before, after, e6.id, new Set());
    expect(after.nodesById.get(view.selectedId)!.san).toBe('e6');
  });

  it('falls back to the closest move left when the selected one is deleted', () => {
    const after = parsePgn('1. d4 d5 *');
    const view = carryView(before, after, e6.id, new Set());
    expect(after.nodesById.get(view.selectedId)!.san).toBe('d5');
  });
});
