import type { BoardOrientation, MoveNode } from '../types/chess';
import type { EngineLine } from '../engine/uci';

interface Props {
  lines: EngineLine[];
  moves: MoveNode[];
  orientation: BoardOrientation;
}

/** One straight arrow in board units (a square is 1). `gap` stops it short of the target's centre. */
function Arrow({ uci, width, color, opacity, gap = 0 }: { uci: string; width: number; color: string; opacity: number; gap?: number }) {
  const [x1, y1, x2, y2] = [0, 1, 2, 3].map((i) => (i % 2 ? 8 - Number(uci[i]) : uci.charCodeAt(i) - 97) + 0.5);
  const length = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const tip = length - gap;
  const base = tip - width * 1.7;
  const half = width / 2;
  const head = width * 1.15;
  // A single shape, so a translucent arrow has no darker overlap at its head.
  const points = `0.2,${-half} ${base},${-half} ${base},${-head} ${tip},0 ${base},${head} ${base},${half} 0.2,${half}`;
  return <polygon points={points} fill={color} opacity={opacity} transform={`translate(${x1} ${y1}) rotate(${angle})`} />;
}

/** Thick blue engine arrows, weaker lines thinner, with thin green repertoire arrows on top. */
export function BoardArrows({ lines, moves, orientation }: Props) {
  const best = lines[0];
  return (
    <svg className="board-arrows" viewBox="0 0 8 8" aria-hidden="true" style={orientation === 'black' ? { transform: 'rotate(180deg)' } : undefined}>
      {[...lines].reverse().map((l) => (
        <Arrow
          key={l.rank}
          uci={l.move}
          width={l === best ? 0.28 : Math.max(0.17, 0.23 - Math.abs(best.white - l.white) * 0.006)}
          color="#2563eb"
          opacity={l === best ? 0.75 : 0.5}
        />
      ))}
      {moves.map((m, i) => (
        <Arrow key={m.id} uci={m.uci} width={i === 0 ? 0.11 : 0.09} color={i === 0 ? '#15803d' : '#22c55e'} opacity={i === 0 ? 1 : 0.85} gap={0.1} />
      )).reverse()}
    </svg>
  );
}
