export type NagCode = 1 | 2 | 3 | 4 | 5 | 6;

export interface MoveEval {
  type: 'cp' | 'mate';
  /** Pawns (e.g. 0.25, -1.4) for 'cp', or mate-in-N (e.g. 7, -3) for 'mate'. */
  value: number;
  /** Exact raw token inside [%eval ...], e.g. "+0.25" or "#7". */
  raw: string;
}

export interface MoveNode {
  id: string;
  parentId: string | null;
  /** Standard algebraic notation; '' for root. */
  san: string;
  /** UCI move string (e.g. "d2d4", "e7e8q"); '' for root. */
  uci: string;
  /** FEN position after this move (starting FEN for root). */
  fen: string;
  /** Half-move index from start position (0 for root). */
  ply: number;
  /** Full move number (1-indexed for moves, 0 for root). */
  moveNumber: number;
  /** Color that made this move ('w' | 'b'). For root, 'b' (so next move is White unless FEN says otherwise). */
  color: 'w' | 'b';
  /** Numeric PGN NAGs (1..6 displayed as move badges; others preserved for export). */
  nags: number[];
  /** Raw comment string including [%eval] / [%cal] tags for lossless export. */
  comment: string;
  /** Comment written before this move at the start of a variation. */
  before?: string;
  /** Human-readable comment text with [%...] tags stripped. */
  note: string;
  /** Parsed [%eval ...] value if present. */
  eval: MoveEval | null;
  /** Equal-weight child moves (no main-line hierarchy). */
  children: MoveNode[];
}

export interface RepertoireGame {
  headers: Record<string, string>;
  headerOrder: string[];
  startFen: string;
  result: string;
  root: MoveNode;
  nodesById: Map<string, MoveNode>;
  totalMoves: number;
  warnings: string[];
}

export type BoardOrientation = 'white' | 'black';

export interface EngineSettings {
  path: string;
  name: string;
  limit: 'infinite' | 'depth' | 'time';
  depth: number;
  seconds: number;
  lines: number;
  threads: number;
  hash: number;
}

export interface AppSettings {
  engine: EngineSettings;
  boardOrientation: BoardOrientation;
}
