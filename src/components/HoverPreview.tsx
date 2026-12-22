import { Chessboard } from 'react-chessboard';
import type { BoardOrientation, ThemeMode } from '../types/chess';
import type { HoverMovePayload } from './TreeCanvas';

interface HoverPreviewProps {
  hover: HoverMovePayload | null;
  boardOrientation: BoardOrientation;
  theme: ThemeMode;
}

const PREVIEW_SIZE = 160;
const OFFSET = 18;
const MARGIN = 12;

export function HoverPreview({
  hover,
  boardOrientation,
  theme,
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

  const lightSquare = theme === 'light' ? '#ece8df' : '#d8d4c8';
  const darkSquare = theme === 'light' ? '#9aa7b2' : '#647380';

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
          showAnimations: false,
          lightSquareStyle: { backgroundColor: lightSquare },
          darkSquareStyle: { backgroundColor: darkSquare },
          boardStyle: {
            borderRadius: '4px',
            overflow: 'hidden',
          },
        }}
      />
    </div>
  );
}
