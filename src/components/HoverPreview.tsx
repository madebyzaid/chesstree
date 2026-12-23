import { Chessboard } from 'react-chessboard';
import type { BoardOrientation } from '../types/chess';
import type { HoverMovePayload } from './TreeCanvas';
import { DARK_SQUARE, LIGHT_SQUARE, STAUNTY } from './boardTheme';

interface HoverPreviewProps {
  hover: HoverMovePayload | null;
  boardOrientation: BoardOrientation;
}

const PREVIEW_SIZE = 160;
const OFFSET = 18;
const MARGIN = 12;

export function HoverPreview({
  hover,
  boardOrientation,
}: HoverPreviewProps) {
  if (!hover) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  let left = hover.clientX + OFFSET;
  let top = hover.clientY + OFFSET;

  if (left + PREVIEW_SIZE + MARGIN > vw) {
    left = hover.clientX - PREVIEW_SIZE - OFFSET;
  }
  if (top + PREVIEW_SIZE + MARGIN > vh) {
    top = hover.clientY - PREVIEW_SIZE - OFFSET;
  }
  left = Math.max(MARGIN, Math.min(vw - PREVIEW_SIZE - MARGIN, left));
  top = Math.max(MARGIN, Math.min(vh - PREVIEW_SIZE - MARGIN, top));

  return (
    <div
      className="hover-preview"
      style={{
        left: `${left}px`,
        top: `${top}px`,
        width: `${PREVIEW_SIZE}px`,
        height: `${PREVIEW_SIZE}px`,
      }}
      aria-hidden="true"
    >
      <Chessboard
        options={{
          id: 'hover-preview-board',
          position: hover.fen,
          boardOrientation,
          allowDragging: false,
          allowDrawingArrows: false,
          showNotation: false,
          pieces: STAUNTY,
          showAnimations: false,
          lightSquareStyle: { backgroundColor: LIGHT_SQUARE },
          darkSquareStyle: { backgroundColor: DARK_SQUARE },
          boardStyle: {
            borderRadius: '4px',
            overflow: 'hidden',
          },
        }}
      />
    </div>
  );
}
