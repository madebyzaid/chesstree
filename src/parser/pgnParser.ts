import { Chess } from 'chess.js';
import type { MoveNode, RepertoireGame } from '../types/chess';
import { parseComment, SYMBOL_TO_NAG } from './annotations';

export const STANDARD_START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

type Token =
  | { type: 'comment'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'nag'; value: number }
  | { type: 'movenum'; value: string }
  | { type: 'result'; value: string }
  | { type: 'move'; san: string; suffixNags: number[] };

const RESULT_TOKENS = new Set(['1-0', '0-1', '1/2-1/2', '*']);

export function parseHeaders(pgn: string): {
  headers: Record<string, string>;
  headerOrder: string[];
  body: string;
} {
  const headers: Record<string, string> = {};
  const headerOrder: string[] = [];
  const lines = pgn.replace(/\r\n?/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }
    const m = trimmed.match(/^\[([A-Za-z0-9_]+)\s+"((?:\\.|[^"\\])*)"\]$/);
    if (m) {
      const key = m[1];
      const val = m[2].replace(/\\(["\\])/g, '$1');
      if (!(key in headers)) {
        headerOrder.push(key);
      }
      headers[key] = val;
      i++;
      continue;
    }
    break;
  }

  return {
    headers,
    headerOrder,
    body: lines.slice(i).join('\n'),
  };
}

export function tokenizeMovetext(text: string): Token[] {
  const tokens: Token[] = [];
  const len = text.length;
  let i = 0;

  while (i < len) {
    const ch = text[i];

    // Whitespace
    if (ch <= ' ') {
      i++;
      continue;
    }

    // Brace comment {...}
    if (ch === '{') {
      const end = text.indexOf('}', i + 1);
      if (end === -1) {
        tokens.push({ type: 'comment', value: text.slice(i + 1).trim() });
        break;
      }
      tokens.push({ type: 'comment', value: text.slice(i + 1, end).trim() });
      i = end + 1;
      continue;
    }

    // Semicolon line comment ;...\n
    if (ch === ';') {
      const end = text.indexOf('\n', i + 1);
      if (end === -1) {
        tokens.push({ type: 'comment', value: text.slice(i + 1).trim() });
        break;
      }
      tokens.push({ type: 'comment', value: text.slice(i + 1, end).trim() });
      i = end + 1;
      continue;
    }

    // Variation delimiters
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    // Stray closing brace: skip it, otherwise the scan never advances
    if (ch === '}') {
      i++;
      continue;
    }

    // Numeric NAG $N
    if (ch === '$') {
      let j = i + 1;
      while (j < len && text[j] >= '0' && text[j] <= '9') j++;
      if (j > i + 1) {
        tokens.push({ type: 'nag', value: Number(text.slice(i + 1, j)) });
        i = j;
        continue;
      }
      i++;
      continue;
    }

    // Read contiguous non-delimiter atom
    let j = i;
    while (
      j < len &&
      text[j] > ' ' &&
      text[j] !== '(' &&
      text[j] !== ')' &&
      text[j] !== '{' &&
      text[j] !== '}' &&
      text[j] !== ';' &&
      text[j] !== '$'
    ) {
      j++;
    }
    const raw = text.slice(i, j);
    i = j;

    if (!raw) continue;

    // Result
    if (RESULT_TOKENS.has(raw)) {
      tokens.push({ type: 'result', value: raw });
      continue;
    }

    // Pure move number token (e.g. "1.", "3...", "12.")
    if (/^\d+\.+$/.test(raw)) {
      tokens.push({ type: 'movenum', value: raw });
      continue;
    }

    // Handle attached move number like "1.d4" or "3...dxc4"
    const attachedNum = raw.match(/^(\d+\.+)(.+)$/);
    const moveRaw = attachedNum ? attachedNum[2] : raw;
    if (attachedNum) {
      tokens.push({ type: 'movenum', value: attachedNum[1] });
    }

    // Pure ellipsis
    if (/^\.+$/.test(moveRaw)) continue;

    // Trailing symbolic annotation (!, ?, !!, ??, !?, ?!)
    const suffixMatch = moveRaw.match(/^(.+?)([!?]+)$/);
    if (suffixMatch) {
      const san = normalizeCastling(suffixMatch[1]);
      const sym = suffixMatch[2];
      const suffixNags: number[] = [];
      const mapped = SYMBOL_TO_NAG[sym];
      if (mapped !== undefined) {
        suffixNags.push(mapped);
      } else {
        for (const c of sym) {
          const code = SYMBOL_TO_NAG[c];
          if (code !== undefined) suffixNags.push(code);
        }
      }
      tokens.push({ type: 'move', san, suffixNags });
    } else {
      tokens.push({ type: 'move', san: normalizeCastling(moveRaw), suffixNags: [] });
    }
  }

  return tokens;
}

function normalizeCastling(san: string): string {
  if (san === '0-0-0' || san === '0-0-0+' || san === '0-0-0#') {
    return san.replace('0-0-0', 'O-O-O');
  }
  if (san === '0-0' || san === '0-0+' || san === '0-0#') {
    return san.replace('0-0', 'O-O');
  }
  return san;
}

// A header line that follows movetext (outside a {comment}) starts a new game.
export function splitGames(pgn: string): string[] {
  const games: string[] = [];
  let lines: string[] = [];
  let hasMoves = false;
  let inComment = false;

  for (const line of pgn.replace(/\r\n?/g, '\n').split('\n')) {
    const isHeader = !inComment && /^\s*\[[A-Za-z0-9_]+\s+"/.test(line);
    if (isHeader && hasMoves) {
      games.push(lines.join('\n'));
      lines = [];
      hasMoves = false;
    }
    lines.push(line);
    if (isHeader || !line.trim()) continue;
    hasMoves = true;
    for (const c of line) {
      if (inComment) inComment = c !== '}';
      else if (c === '{') inComment = true;
      else if (c === ';') break;
    }
  }

  games.push(lines.join('\n'));
  return games;
}

function getMoveNumberFromFen(fen: string): { moveNumber: number; turn: 'w' | 'b' } {
  const parts = fen.split(' ');
  const turn = parts[1] === 'b' ? 'b' : 'w';
  const moveNumber = Number(parts[5]) || 1;
  return { moveNumber, turn };
}

function createNode(params: {
  id: string;
  parentId: string | null;
  san: string;
  uci: string;
  fen: string;
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
}): MoveNode {
  return {
    ...params,
    nags: [],
    comment: '',
    note: '',
    eval: null,
    children: [],
  };
}

function appendComment(node: MoveNode, rawComment: string): void {
  const trimmed = rawComment.trim();
  // Merged lines often repeat the same comment
  if (!trimmed || node.comment.includes(trimmed)) return;
  node.comment = node.comment ? `${node.comment} ${trimmed}` : trimmed;
  const parsed = parseComment(node.comment);
  node.eval = parsed.eval;
  node.note = parsed.note;
}

function addNag(node: MoveNode, code: number): void {
  if (!node.nags.includes(code)) {
    node.nags.push(code);
  }
}

export function parsePgn(pgn: string): RepertoireGame {
  const warnings: string[] = [];
  const [firstGame, ...otherGames] = splitGames(pgn);
  const { headers, headerOrder, body } = parseHeaders(firstGame);
  const startFen =
    headers.SetUp === '1' && headers.FEN ? headers.FEN.trim() : STANDARD_START_FEN;

  // Validate starting FEN with chess.js
  let validStartFen = startFen;
  try {
    const check = new Chess(startFen);
    validStartFen = check.fen();
  } catch {
    warnings.push(`Invalid FEN header "${startFen}", falling back to standard start.`);
    validStartFen = STANDARD_START_FEN;
  }

  const startMeta = getMoveNumberFromFen(validStartFen);
  const root = createNode({
    id: 'n0',
    parentId: null,
    san: '',
    uci: '',
    fen: validStartFen,
    ply: 0,
    moveNumber: Math.max(0, startMeta.moveNumber - 1),
    color: startMeta.turn === 'w' ? 'b' : 'w',
  });

  const nodesById = new Map<string, MoveNode>();
  nodesById.set(root.id, root);

  let nextId = 1;
  let totalMoves = 0;
  let result = headers.Result || '*';

  let tokens = tokenizeMovetext(body);
  const firstTokens = tokens;
  let cursor = 0;

  // Later moves depend on the illegal one, so drop everything up to this line's ")"
  function skipRestOfLine(): void {
    let depth = 0;
    for (; cursor < tokens.length; cursor++) {
      const { type } = tokens[cursor];
      if (type === 'lparen') depth++;
      else if (type === 'rparen') {
        if (depth === 0) return;
        depth--;
      }
    }
  }

  function parseSequence(parentStart: MoveNode, isVariation: boolean): void {
    let current = parentStart;
    // Comments before a variation's first move belong to that move
    let before = '';

    while (cursor < tokens.length) {
      const tok = tokens[cursor];

      if (tok.type === 'rparen') {
        if (isVariation) {
          cursor++;
        } else {
          warnings.push('Unexpected closing parenthesis ")" in movetext.');
          cursor++;
        }
        return;
      }

      if (tok.type === 'lparen') {
        cursor++;
        const branchParent =
          current.parentId !== null ? nodesById.get(current.parentId) ?? root : root;
        parseSequence(branchParent, true);
        continue;
      }

      if (tok.type === 'comment') {
        if (isVariation && current === parentStart) before = `${before} ${tok.value}`.trim();
        else appendComment(current, tok.value);
        cursor++;
        continue;
      }

      if (tok.type === 'nag') {
        addNag(current, tok.value);
        cursor++;
        continue;
      }

      if (tok.type === 'movenum') {
        cursor++;
        continue;
      }

      if (tok.type === 'result') {
        if (!isVariation && tokens === firstTokens) {
          result = tok.value;
        }
        cursor++;
        continue;
      }

      if (tok.type === 'move') {
        cursor++;
        const existing = current.children.find((c) => c.san === tok.san);
        if (existing) {
          current = existing;
          if (before && !current.before?.includes(before)) current.before = `${current.before ?? ''} ${before}`.trim();
          before = '';
          for (const n of tok.suffixNags) addNag(current, n);
          continue;
        }

        const fenInfo = getMoveNumberFromFen(current.fen);
        const chess = new Chess(current.fen);
        let played;
        try {
          played = chess.move(tok.san, { strict: false });
        } catch {
          played = null;
        }

        if (!played) {
          warnings.push(
            `Illegal move "${tok.san}" at ply ${current.ply + 1} (${current.fen}).`,
          );
          skipRestOfLine();
          continue;
        }

        const id = `n${nextId++}`;
        const node = createNode({
          id,
          parentId: current.id,
          san: played.san,
          uci: `${played.from}${played.to}${played.promotion ?? ''}`,
          fen: chess.fen(),
          ply: current.ply + 1,
          moveNumber: fenInfo.moveNumber,
          color: played.color,
        });
        for (const n of tok.suffixNags) addNag(node, n);

        if (before) node.before = before;
        before = '';
        current.children.push(node);
        nodesById.set(id, node);
        totalMoves++;
        current = node;
      }
    }

    if (isVariation) {
      warnings.push('Unclosed variation "(" in movetext.');
    }
  }

  parseSequence(root, false);

  // Merge the remaining games into the same tree
  otherGames.forEach((text, index) => {
    const game = parseHeaders(text);
    let fen = STANDARD_START_FEN;
    if (game.headers.SetUp === '1' && game.headers.FEN) {
      try {
        fen = new Chess(game.headers.FEN.trim()).fen();
      } catch {
        fen = '';
      }
    }
    if (fen !== validStartFen) {
      warnings.push(`Skipped game ${index + 2}: it starts from a different position.`);
      return;
    }
    tokens = tokenizeMovetext(game.body);
    cursor = 0;
    // A stray ")" returns early, so keep going until the game is consumed
    while (cursor < tokens.length) parseSequence(root, false);
  });

  return {
    headers,
    headerOrder,
    startFen: validStartFen,
    result,
    root,
    nodesById,
    totalMoves,
    warnings,
  };
}
