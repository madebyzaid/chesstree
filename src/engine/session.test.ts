import { describe, expect, it } from 'vitest';
import { DEFAULT_ENGINE } from '../utils/storage';
import { createSession } from './session';
import { parseInfo, type EngineLine } from './uci';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

describe('engine', () => {
  it('reads a line from White\'s side', () => {
    const info = parseInfo('info depth 20 seldepth 28 multipv 2 score cp -30 nodes 1 pv e7e5 g1f3', AFTER_E4);
    expect(info).toMatchObject({ rank: 2, depth: 20, score: '+0.30', move: 'e7e5', text: '1… e5 2. Nf3' });
    expect(parseInfo('info depth 9 score mate 3 pv e7e5', AFTER_E4)).toMatchObject({ score: '-M3', white: 0 });
    expect(parseInfo('info depth 9 score cp 12 lowerbound pv e2e4', START)).toBeNull();
  });

  it('stops the old search before starting the next, and drops its late lines', () => {
    const sent: string[] = [];
    const got: [string, EngineLine[]][] = [];
    const session = createSession((l) => sent.push(l), (fen, lines) => got.push([fen, lines]));
    session.search(START, DEFAULT_ENGINE);
    session.receive('uciok');
    expect(sent.at(-1)).toBe('go infinite');
    session.search(AFTER_E4, DEFAULT_ENGINE);
    session.receive('info depth 5 score cp 10 pv e2e4');
    expect(sent.at(-1)).toBe('stop');
    expect(got).toHaveLength(0);
    session.receive('bestmove e2e4');
    expect(sent.at(-2)).toBe(`position fen ${AFTER_E4}`);
  });
});
