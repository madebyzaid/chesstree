import { useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import type { BoardOrientation, MoveNode, ThemeMode } from '../types/chess';
import { formatEval, getPrimaryNag } from '../parser/annotations';
import { MoveNotation } from './MoveNotation';

interface BoardPanelProps {
  move: MoveNode;
  boardOrientation: BoardOrientation;
  theme: ThemeMode;
}

const BOARD_COLORS = {
  light: {
    lightSquare: '#ece8df',
    darkSquare: '#9aa7b2',
    highlight: 'rgba(56, 130, 200, 0.28)',
  },
  dark: {
    lightSquare: '#d8d4c8',
    darkSquare: '#647380',
    highlight: 'rgba(94, 179, 255, 0.30)',
  },
};

export function BoardPanel({ move, boardOrientation, theme }: BoardPanelProps) {
  const palette = BOARD_COLORS[theme];
  const nag = getPrimaryNag(move.nags);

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
    <aside className="board-panel" aria-label="Selected position">
      <div className="board-frame">
        <Chessboard
          options={{
            id: 'main-position-board',
            position: move.fen,
            boardOrientation,
            allowDragging: false,
            allowDrawingArrows: false,
            showNotation: true,
            showAnimations: true,
            animationDurationInMs: 140,
            alphaNotationStyle: {
              fontSize: '9px',
              fontWeight: 600,
              lineHeight: 1,
              opacity: 0.78,
            },
            numericNotationStyle: {
              fontSize: '9px',
              fontWeight: 600,
              lineHeight: 1,
              opacity: 0.78,
            },
            lightSquareStyle: { backgroundColor: palette.lightSquare },
            darkSquareStyle: { backgroundColor: palette.darkSquare },
            squareStyles,
            boardStyle: {
              borderRadius: '6px',
              overflow: 'hidden',
            },
          }}
        />
        {nag && move.uci && (
          <span
            className={`board-nag nag-badge--${nag.className}`}
            style={{ left: `${column * 12.5 + 7}%`, top: `${row * 12.5 + 0.5}%` }}
            aria-label={nag.label}
          >
            {nag.symbol}
          </span>
        )}
      </div>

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

        {move.note && <p className="board-meta__note">{move.note}</p>}
      </div>
    </aside>
  );
}
