import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Chessboard, defaultArrowOptions } from 'react-chessboard';
import type { BoardOrientation, MoveNode } from '../types/chess';
import { formatEval, getPrimaryNag } from '../parser/annotations';
import { Chess } from 'chess.js';
import { MoveNotation } from './MoveNotation';
import { GLYPHS } from './enCroissantAssets';
import { STAUNTY } from './boardTheme';
import type { EngineLine } from '../engine/uci';


export type Step = 'back' | 'up' | 'down' | 'forward';

const STEPS = [
  { step: 'back', Icon: ArrowLeft, label: 'Previous move' },
  { step: 'up', Icon: ArrowUp, label: 'Variation above' },
  { step: 'down', Icon: ArrowDown, label: 'Variation below' },
  { step: 'forward', Icon: ArrowRight, label: 'Next move' },
] as const;

interface BoardPanelProps {
  engine: { on: boolean; lines: EngineLine[]; error: string; toggle: () => void } | null;
  width: number | null;
  onStep: (step: Step) => void;
  move: MoveNode;
  boardOrientation: BoardOrientation;
  onPlay: (from: string, to: string, promotion?: string) => boolean;
}

const PALETTE = {
  lightSquare: '#e9ecef',
  darkSquare: '#868e96',
  highlight: 'rgba(16, 152, 173, 0.45)',
};

export function BoardPanel({ move, width, onStep, boardOrientation, onPlay, engine }: BoardPanelProps) {
  const palette = PALETTE;
  const nag = getPrimaryNag(move.nags);

  // Click a piece then a square, or drag it.
  const [picked, setPicked] = useState<string | null>(null);
  const [promoting, setPromoting] = useState<[string, string] | null>(null);
  useEffect(() => {
    setPicked(null);
    setPromoting(null);
  }, [move.id]);

  const attempt = (from: string, to: string) => {
    const legal = new Chess(move.fen).moves({ verbose: true }).filter((m) => m.from === from && m.to === to);
    if (!legal.length) return false;
    setPicked(null);
    if (legal[0].promotion) {
      setPromoting([from, to]);
      return false;
    }
    return onPlay(from, to);
  };

  // One green arrow per next move in the PGN; the main line is the stronger one.
  // Blue arrows are the engine's choices; a move already in the PGN stays green.
  const toArrow = (uci: string, color: string) =>
    [uci.slice(0, 4), { startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color }] as const;
  const arrows = [...new Map([
    ...(engine?.lines ?? []).map((l, i) => toArrow(l.move, i === 0 ? 'rgba(37, 99, 235, 0.95)' : 'rgba(96, 165, 250, 0.6)')),
    ...move.children.map((c, i) => toArrow(c.uci, i === 0 ? 'rgba(21, 128, 61, 0.95)' : 'rgba(34, 197, 94, 0.6)')),
  ]).values()];
  const best = engine?.lines[0];

  const squareStyles = useMemo(() => {
    if (!move.uci || move.uci.length < 4) return undefined;
    const from = move.uci.slice(0, 2);
    const to = move.uci.slice(2, 4);
    return {
      [from]: { backgroundColor: palette.highlight },
      [to]: { backgroundColor: palette.highlight },
    };
  }, [move.uci, palette.highlight]);

  // Square of the piece that just moved, counted from the top-left corner.
  const file = move.uci.charCodeAt(2) - 97;
  const rank = Number(move.uci[3]);
  const column = boardOrientation === 'white' ? file : 7 - file;
  const row = boardOrientation === 'white' ? 8 - rank : rank - 1;

  const moveLabel = move.ply === 0
    ? 'Starting position'
    : move.color === 'w'
      ? `${move.moveNumber}.`
      : `${move.moveNumber}…`;

  return (
    <aside
      className="board-panel"
      aria-label="Selected position"
      style={width ? ({ '--board-width': `${width}px` } as CSSProperties) : undefined}
    >
      <div className="board-row">
      {engine?.on && (
        <div className={`eval-bar eval-bar--${boardOrientation}`} role="img" aria-label={`Evaluation ${best?.score ?? 'unknown'}`}>
          <div style={{ height: `${best?.white ?? 50}%` }} />
        </div>
      )}
      <div className="board-frame">
        <Chessboard
          options={{
            id: 'main-position-board',
            position: move.fen,
            boardOrientation,
            allowDragging: true,
            arrows,
            arrowOptions: { ...defaultArrowOptions, arrowWidthDenominator: 10, activeArrowWidthMultiplier: 1, opacity: 1 },
            onPieceDrop: ({ sourceSquare, targetSquare }) =>
              targetSquare ? attempt(sourceSquare, targetSquare) : false,
            onSquareClick: ({ square }) => {
              if (!picked || !attempt(picked, square)) setPicked(picked === square ? null : square);
            },
            allowDrawingArrows: false,
            showNotation: true,
            pieces: STAUNTY,
            lightSquareNotationStyle: { color: '#868e96' },
            darkSquareNotationStyle: { color: '#e9ecef' },
            showAnimations: true,
            animationDurationInMs: 140,
            alphaNotationStyle: {
              fontSize: '12px',
              fontWeight: 700,
              lineHeight: 1,
              opacity: 1,
            },
            numericNotationStyle: {
              fontSize: '12px',
              fontWeight: 700,
              lineHeight: 1,
              opacity: 1,
            },
            lightSquareStyle: { backgroundColor: palette.lightSquare },
            darkSquareStyle: { backgroundColor: palette.darkSquare },
            squareStyles: picked
              ? { ...squareStyles, [picked]: { backgroundColor: 'rgba(245, 158, 11, 0.55)' } }
              : squareStyles,
            boardStyle: {
              borderRadius: '6px',
              overflow: 'hidden',
            },
          }}
        />
        {nag && move.uci && (
          <svg
            className={`board-nag nag-badge--${nag.className}`}
            style={{ left: `${column * 12.5 + 11.25}%`, top: `${row * 12.5 + 0.5}%` }}
            viewBox="0 0 100 100"
            role="img"
            aria-label={nag.label}
          >
            {GLYPHS[nag.symbol].map((d) => <path key={d} d={d} fill="#fff" />)}
          </svg>
        )}
      </div>
      </div>

      {promoting && (
        <div className="promo-picker">
          Promote to
          {(['q', 'r', 'b', 'n'] as const).map((p) => (
            <button key={p} type="button" onClick={() => { onPlay(...promoting, p); setPromoting(null); }}>
              {p.toUpperCase()}
            </button>
          ))}
        </div>
      )}

      <div className="board-steps">
        {STEPS.map(({ step, Icon, label }) => (
          <button key={step} type="button" onClick={() => onStep(step)} title={label} aria-label={label}>
            <Icon size={18} />
          </button>
        ))}
      </div>

      {engine && (
        <div className="engine">
          <button type="button" className="secondary-btn" onClick={engine.toggle} aria-pressed={engine.on}>
            {engine.on ? 'Stop engine' : 'Start engine'}
          </button>
          {best && <span className="engine__depth">Depth {best.depth}</span>}
          {engine.error && <p className="drawer__warning">{engine.error}</p>}
          {engine.lines.map((l) => (
            <p key={l.rank} className="engine__line" title={l.text}>
              <span className="eval-pill">{l.score}</span> {l.text}
            </p>
          ))}
        </div>
      )}

      <div className="board-meta">
        <div className="board-meta__row">
          <div className="board-meta__move">
            {move.ply === 0 ? (
              <span className="board-meta__start">{moveLabel}</span>
            ) : (
              <>
                <span className="move-num">{moveLabel}</span>
                <MoveNotation san={move.san} size={15} />
              </>
            )}
          </div>
          {move.eval && (
            <span className="eval-pill">{formatEval(move.eval)}</span>
          )}
        </div>

        {move.before && <p className="board-meta__note">{move.before}</p>}
        {move.note && <p className="board-meta__note">{move.note}</p>}
      </div>
    </aside>
  );
}
