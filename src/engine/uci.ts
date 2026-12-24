import { Chess } from 'chess.js';
import type { EngineSettings } from '../types/chess';

export interface EngineLine {
  rank: number;
  depth: number;
  /** From White's side, e.g. "+0.35" or "-M3". */
  score: string;
  /** White's share of the eval bar, 0 to 100. */
  white: number;
  /** First move in UCI form. */
  move: string;
  /** The line in SAN with move numbers. */
  text: string;
}

export function parseInfo(line: string, fen: string): EngineLine | null {
  const match = /^info .*?\bdepth (\d+)\b.*?\bscore (cp|mate) (-?\d+)(?!.*bound).*?\bpv (.+)$/.exec(line);
  if (!match) return null;
  const [, depth, type, raw, pv] = match;
  const whiteToMove = fen.split(' ')[1] !== 'b';
  const value = Number(raw) * (whiteToMove ? 1 : -1);
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  const score = type === 'mate' ? `${value < 0 ? '-' : ''}M${Math.abs(value)}` : `${sign}${(Math.abs(value) / 100).toFixed(2)}`;
  const white = type === 'mate' ? (value > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.004 * value));

  const chess = new Chess(fen);
  const moves = pv.trim().split(/\s+/);
  const text: string[] = [];
  for (const uci of moves.slice(0, 12)) {
    const number = chess.moveNumber();
    let move;
    try {
      move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      break;
    }
    const prefix = move.color === 'w' ? `${number}. ` : text.length ? '' : `${number}… `;
    text.push(prefix + move.san);
  }
  if (!text.length) return null;
  const rank = Number(/\bmultipv (\d+)/.exec(line)?.[1] ?? 1);
  return { rank, depth: Number(depth), score, white, move: moves[0], text: text.join(' ') };
}

export function searchCommands(fen: string, s: EngineSettings): string[] {
  const go = s.limit === 'depth' ? `go depth ${s.depth}`
    : s.limit === 'time' ? `go movetime ${s.seconds * 1000}`
      : 'go infinite';
  return [
    `setoption name Threads value ${s.threads}`,
    `setoption name Hash value ${s.hash}`,
    `setoption name MultiPV value ${s.lines}`,
    `position fen ${fen}`,
    go,
  ];
}
