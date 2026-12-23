import type { MoveEval, NagCode } from '../types/chess';

export interface NagMeta {
  code: NagCode;
  symbol: string;
  label: string;
  className: string;
}

export const NAG_ORDER: NagCode[] = [3, 1, 5, 6, 2, 4];

export const NAG_META: Record<NagCode, NagMeta> = {
  3: { code: 3, symbol: '!!', label: 'Brilliant', className: 'brilliant' },
  1: { code: 1, symbol: '!', label: 'Great', className: 'great' },
  5: { code: 5, symbol: '!?', label: 'Interesting', className: 'interesting' },
  6: { code: 6, symbol: '?!', label: 'Dubious', className: 'dubious' },
  2: { code: 2, symbol: '?', label: 'Mistake', className: 'mistake' },
  4: { code: 4, symbol: '??', label: 'Blunder', className: 'blunder' },
};

export const SYMBOL_TO_NAG: Record<string, NagCode> = {
  '!': 1,
  '?': 2,
  '!!': 3,
  '??': 4,
  '!?': 5,
  '?!': 6,
};

export function isAnnotationNag(n: number): n is NagCode {
  return n >= 1 && n <= 6;
}

export function getPrimaryNag(nags: number[]): NagMeta | null {
  for (const n of nags) {
    if (isAnnotationNag(n)) {
      return NAG_META[n];
    }
  }
  return null;
}

export function setPrimaryNag(nags: number[], code: NagCode | null): number[] {
  const rest = nags.filter((n) => !isAnnotationNag(n));
  if (code === null) return rest;
  return [code, ...rest];
}

const EVAL_TAG_RE = /\[%eval\s+([^\]]+?)\s*\]/i;
const ANY_TAG_RE = /\[%[a-zA-Z]+[^\]]*\]/g;

export function parseEvalToken(raw: string): MoveEval | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) {
    const num = Number(trimmed.slice(1));
    if (Number.isFinite(num)) {
      return { type: 'mate', value: num, raw: trimmed };
    }
    return null;
  }
  const num = Number(trimmed);
  if (Number.isFinite(num)) {
    return { type: 'cp', value: num, raw: trimmed };
  }
  return null;
}

export function parseComment(raw: string): {
  eval: MoveEval | null;
  note: string;
} {
  const evalMatch = raw.match(EVAL_TAG_RE);
  const evalVal = evalMatch ? parseEvalToken(evalMatch[1]) : null;
  const note = raw.replace(ANY_TAG_RE, '').replace(/\s+/g, ' ').trim();
  return { eval: evalVal, note };
}

export function formatEval(ev: MoveEval): string {
  if (ev.type === 'mate') {
    return `#${ev.value}`;
  }
  const sign = ev.value > 0 ? '+' : '';
  return `${sign}${ev.value.toFixed(2)}`;
}

/**
 * Updates the human-readable note inside a raw comment while preserving
 * any existing PGN command tags such as [%eval ...] or [%cal ...].
 */
export function mergeCommentWithNote(existingComment: string, newNote: string): string {
  const tags = existingComment.match(ANY_TAG_RE) ?? [];
  const trimmedNote = newNote.replace(/\{/g, '(').replace(/\}/g, ')').trim();
  const parts = [...tags];
  if (trimmedNote) {
    parts.push(trimmedNote);
  }
  return parts.join(' ');
}
