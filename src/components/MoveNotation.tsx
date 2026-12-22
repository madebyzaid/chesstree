import { memo } from 'react';
import { tokenizeSan, type PieceLetter } from '../utils/figurines';

const PIECE_PATHS: Record<PieceLetter, string> = {
  // Crisp minimalist chess piece silhouettes sized for a 24x24 viewBox
  K: 'M11 2h2v2h2v2h-2v2.2c1.8.4 3.2 1.8 3.6 3.7.2 1 .2 2-.2 3L15.3 18H8.7l-1.1-3.1c-.4-1-.4-2-.2-3 .4-1.9 1.8-3.3 3.6-3.7V6H9V4h2V2zm-4 17h10v2H7v-2z',
  Q: 'M3 8l3.5 5L12 5l5.5 8L21 8l-2.2 10H5.2L3 8zm2 11h14v2H5v-2zM3 6.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zm7.5-3a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zm7.5 3a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0z',
  R: 'M6 4h3v2.5h2V4h2v2.5h2V4h3v5.5l-2 1.5v6l1.5 2H6.5L8 17v-6L6 9.5V4zm-1 16h14v2H5v-2z',
  B: 'M12 2.5a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zm0 3.6c2.6 2 4.2 4.5 4.2 7 0 1.9-.9 3.6-2.2 4.7H10c-1.3-1.1-2.2-2.8-2.2-4.7 0-2.5 1.6-5 4.2-7zm-1.1 4.4l2.2 2.2 1-1-2.2-2.2-1 1zM7 19h10v2H7v-2z',
  N: 'M15.8 4.2c1.6.9 2.9 2.7 3.2 5.2.3 2.5.3 5.2.3 8.6H6.2l.8-2.8c.5-1.6 1.8-2.8 3.2-3.9l1.2-1-2.8 1.2-2-1.8 1.6-2.5c.6-1 1.6-1.8 2.8-2.1L12.6 3l3.2 1.2zM5 19.2h14.5v2H5v-2zm6.8-12.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
};

interface FigurineIconProps {
  piece: PieceLetter;
  size?: number;
}

export function FigurineIcon({ piece, size = 14 }: FigurineIconProps) {
  return (
    <svg
      className="figurine-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-label={piece}
    >
      <path d={PIECE_PATHS[piece]} />
    </svg>
  );
}

interface MoveNotationProps {
  san: string;
  size?: number;
}

export const MoveNotation = memo(function MoveNotation({
  san,
  size = 13,
}: MoveNotationProps) {
  const parts = tokenizeSan(san);
  return (
    <span className="san-text">
      {parts.map((part, idx) =>
        part.kind === 'piece' ? (
          <FigurineIcon key={idx} piece={part.piece} size={size} />
        ) : (
          <span key={idx}>{part.value}</span>
        ),
      )}
    </span>
  );
});
