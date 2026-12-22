export type PieceLetter = 'K' | 'Q' | 'R' | 'B' | 'N';

export type SanPart =
  | { kind: 'piece'; piece: PieceLetter }
  | { kind: 'text'; value: string };

/**
 * Splits a SAN move into text and piece-letter figurine tokens,
 * covering both leading piece moves (e.g. Nf6) and promotions (e.g. exf8=Q+).
 */
export function tokenizeSan(san: string): SanPart[] {
  const parts: SanPart[] = [];
  if (!san) return parts;

  // Castling stays pure text
  if (san.startsWith('O-O') || san.startsWith('0-0')) {
    return [{ kind: 'text', value: san }];
  }

  let i = 0;
  const first = san[0];
  if (first === 'K' || first === 'Q' || first === 'R' || first === 'B' || first === 'N') {
    parts.push({ kind: 'piece', piece: first });
    i = 1;
  }

  const eqIdx = san.indexOf('=', i);
  if (eqIdx !== -1 && eqIdx + 1 < san.length) {
    const promo = san[eqIdx + 1];
    if (promo === 'Q' || promo === 'R' || promo === 'B' || promo === 'N') {
      const before = san.slice(i, eqIdx + 1);
      if (before) parts.push({ kind: 'text', value: before });
      parts.push({ kind: 'piece', piece: promo });
      const after = san.slice(eqIdx + 2);
      if (after) parts.push({ kind: 'text', value: after });
      return parts;
    }
  }

  const rest = san.slice(i);
  if (rest) parts.push({ kind: 'text', value: rest });
  return parts;
}
