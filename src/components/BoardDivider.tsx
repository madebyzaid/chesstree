import type { PointerEvent } from 'react';

const WIDTH_KEY = 'chesstree:board-width:v1';

export function loadBoardWidth(): number | null {
  try {
    return Number(window.localStorage.getItem(WIDTH_KEY)) || null;
  } catch {
    return null;
  }
}

/** The line between the tree and the board; hold the left button and slide. */
export function BoardDivider({ onResize }: { onResize: (width: number) => void }) {
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    // Stop where the CSS limits do, so dragging back responds at once.
    const max = Math.min(window.innerWidth - 360, window.innerHeight - 140);
    const width = Math.round(Math.max(260, Math.min(max, window.innerWidth - e.clientX)));
    onResize(width);
    try {
      window.localStorage.setItem(WIDTH_KEY, String(width));
    } catch {
      // The size still applies for this session.
    }
  };

  return (
    <div
      className="board-divider"
      role="separator"
      aria-orientation="vertical"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={drag}
    />
  );
}
