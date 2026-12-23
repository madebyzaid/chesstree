import { hierarchy, type HierarchyNode } from 'd3-hierarchy';
import type { LayoutOrientation, MoveNode } from '../types/chess';
import { getPrimaryNag } from '../parser/annotations';
import type { VisualNode } from './buildVisualTree';

export interface LayoutNode {
  id: string;
  data: VisualNode;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
}

export interface LayoutEdge {
  id: string;
  parentId: string;
  childId: string;
  /** Leads to the main line at a branch point. */
  main: boolean;
  /** Target move ID (first move of child visual node) for hover preview. */
  moveId: string;
  /** Target position FEN for hover preview. */
  fen: string;
  /** Exact cubic bezier SVG path string. */
  path: string;
  /** Bounding box of the edge for fast viewport culling. */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface LayoutBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface TreeLayoutResult {
  nodes: LayoutNode[];
  nodesById: Map<string, LayoutNode>;
  edges: LayoutEdge[];
  bounds: LayoutBounds;
}

const NODE_PAD_X = 13;
const NODE_PAD_Y = 9;
const CHIP_HEIGHT = 24;
const ROW_GAP = 4;
const CHIP_GAP = 5;
const MAX_NODE_WIDTH_H = 290;
const MAX_NODE_WIDTH_V = 248;
const ROOT_WIDTH = 74;
const ROOT_HEIGHT = 36;
const LEVEL_GAP_H = 56;
const LEVEL_GAP_V = 44;
const SIBLING_GAP_H = 16;
const SIBLING_GAP_V = 24;
const EXPAND_BADGE_EXTRA = 26;

let measureCtx: CanvasRenderingContext2D | null | undefined;

/** Real text width in the browser; rough per-character fallback for tests (no DOM). */
function textWidth(text: string, size: number, weight: number, mono = false): number {
  if (measureCtx === undefined) {
    measureCtx =
      typeof document === 'undefined'
        ? null
        : document.createElement('canvas').getContext('2d');
  }
  if (!measureCtx) return text.length * size * 0.62;
  const css = getComputedStyle(document.documentElement);
  const family = css.getPropertyValue(mono ? '--font-mono' : '--font-sans').trim();
  measureCtx.font = `${weight} ${size}px ${family || (mono ? 'monospace' : 'sans-serif')}`;
  return measureCtx.measureText(text).width;
}

/** Mirrors the .move-chip styles in styles.css. */
function estimateMoveChipWidth(move: MoveNode, showMoveNum: boolean): number {
  let px = 12; // chip padding

  if (move.color === 'w' || showMoveNum) {
    const num = `${move.moveNumber}${move.color === 'w' ? '.' : '…'}`;
    px += textWidth(num, 11, 500, true) + 3;
  }

  // Piece letters render as 13px icons; a 1px gap separates the SAN parts.
  const parts = move.san.split(/([KQRBN])/).filter(Boolean);
  for (const part of parts) {
    px += /^[KQRBN]$/.test(part) ? 13 : textWidth(part, 13, 600);
  }
  px += parts.length - 1;

  const nag = getPrimaryNag(move.nags);
  if (nag) {
    px += 3 + 2 + Math.max(17, textWidth(nag.symbol, 10, 700) + 8);
  }
  if (move.note) {
    px += 3 + 2 + 5;
  }
  return Math.ceil(px) + 1;
}

export function measureVisualNode(
  node: VisualNode,
  orientation: LayoutOrientation,
): { width: number; height: number } {
  if (node.isRoot) {
    return { width: ROOT_WIDTH, height: ROOT_HEIGHT };
  }

  const maxWidth = orientation === 'horizontal' ? MAX_NODE_WIDTH_H : MAX_NODE_WIDTH_V;
  const innerMax = maxWidth - NODE_PAD_X * 2;
  let lineWidth = 0;
  let maxLineWidth = 0;
  let rows = 1;

  for (let i = 0; i < node.moves.length; i++) {
    const m = node.moves[i];
    const chipW = estimateMoveChipWidth(m, i === 0) + (node.marks[i] ? (node.marks[i]!.extra ? 44 : 24) : 0);
    const needed = lineWidth === 0 ? chipW : lineWidth + CHIP_GAP + chipW;
    if (lineWidth > 0 && needed > innerMax) {
      maxLineWidth = Math.max(maxLineWidth, lineWidth);
      rows++;
      lineWidth = chipW;
    } else {
      lineWidth = needed;
    }
  }
  maxLineWidth = Math.max(maxLineWidth, lineWidth);

  const toggleExtra = node.hasChildren ? EXPAND_BADGE_EXTRA : 0;
  const width = Math.max(
    68,
    Math.min(maxWidth, maxLineWidth + NODE_PAD_X * 2 + (rows === 1 ? toggleExtra : 0)),
  );
  const height = rows * CHIP_HEIGHT + (rows - 1) * ROW_GAP + NODE_PAD_Y * 2;

  return {
    width: Math.ceil(rows > 1 ? Math.max(width, Math.min(maxWidth, maxLineWidth + NODE_PAD_X * 2 + toggleExtra * 0.4)) : width),
    height: Math.ceil(height),
  };
}

function buildEdgePath(
  parent: LayoutNode,
  child: LayoutNode,
  orientation: LayoutOrientation,
): { path: string; minX: number; minY: number; maxX: number; maxY: number } {
  if (orientation === 'horizontal') {
    const x1 = parent.x + parent.width;
    const y1 = parent.y + parent.height / 2;
    const x2 = child.x;
    const y2 = child.y + child.height / 2;
    const dx = Math.max(24, (x2 - x1) * 0.5);
    const path = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    return {
      path,
      minX: Math.min(x1, x2),
      minY: Math.min(y1, y2) - 4,
      maxX: Math.max(x1, x2),
      maxY: Math.max(y1, y2) + 4,
    };
  }

  const x1 = parent.x + parent.width / 2;
  const y1 = parent.y + parent.height;
  const x2 = child.x + child.width / 2;
  const y2 = child.y;
  const dy = Math.max(20, (y2 - y1) * 0.5);
  const path = `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
  return {
    path,
    minX: Math.min(x1, x2) - 4,
    minY: Math.min(y1, y2),
    maxX: Math.max(x1, x2) + 4,
    maxY: Math.max(y1, y2),
  };
}

export function layoutTree(
  root: VisualNode,
  orientation: LayoutOrientation,
): TreeLayoutResult {
  const isHorizontal = orientation === 'horizontal';
  const siblingGap = isHorizontal ? SIBLING_GAP_H : SIBLING_GAP_V;
  const levelGap = isHorizontal ? LEVEL_GAP_H : LEVEL_GAP_V;

  // Pre-measure every visible node once.
  const sizes = new Map<string, { width: number; height: number }>();
  const hRoot = hierarchy<VisualNode>(root, (d) => (d.collapsed ? null : d.children));

  hRoot.each((d) => {
    sizes.set(d.data.id, measureVisualNode(d.data, orientation));
  });

  const breadthOf = (id: string) => (isHorizontal ? sizes.get(id)!.height : sizes.get(id)!.width);
  const thicknessOf = (id: string) => (isHorizontal ? sizes.get(id)!.width : sizes.get(id)!.height);

  // The first child stays level with its parent; each later sibling is packed
  // below (or right of) the ones before it, so main lines run straight.
  type Span = [number, number];
  const offsets = new Map<string, number>(); // from the parent's centre line
  const contour = (d: HierarchyNode<VisualNode>): Span[] => {
    const half = breadthOf(d.data.id) / 2;
    const below: Span[] = [];
    for (const [i, child] of (d.children ?? []).entries()) {
      const spans = contour(child);
      let shift = 0;
      if (i > 0) {
        shift = Math.max(...spans.slice(0, below.length).map(([lo], k) => below[k][1] - lo)) + siblingGap;
      }
      offsets.set(child.data.id, shift);
      spans.forEach(([lo, hi], k) => {
        below[k] = below[k]
          ? [Math.min(below[k][0], lo + shift), Math.max(below[k][1], hi + shift)]
          : [lo + shift, hi + shift];
      });
    }
    return [[-half, half], ...below];
  };
  contour(hRoot);

  const centres = new Map<string, number>();
  hRoot.eachBefore((d) => {
    const base = d.parent ? centres.get(d.parent.data.id)! : 0;
    centres.set(d.data.id, base + (offsets.get(d.data.id) ?? 0));
  });

  // Compute non-overlapping depth-axis offsets based on the thickest node at each depth.
  const maxThickByDepth = new Map<number, number>();
  hRoot.each((d) => {
    const t = thicknessOf(d.data.id);
    maxThickByDepth.set(d.depth, Math.max(maxThickByDepth.get(d.depth) ?? 0, t));
  });

  const depthStart = new Map<number, number>();
  const maxDepth = Math.max(...maxThickByDepth.keys(), 0);
  let cursor = 0;
  for (let depth = 0; depth <= maxDepth; depth++) {
    depthStart.set(depth, cursor);
    cursor += (maxThickByDepth.get(depth) ?? 0) + levelGap;
  }

  // Build LayoutNodes with exact top-left positions.
  const nodes: LayoutNode[] = [];
  const nodesById = new Map<string, LayoutNode>();

  hRoot.each((d) => {
    const size = sizes.get(d.data.id)!;
    const dPos = depthStart.get(d.depth) ?? 0;
    const breadthCenter = centres.get(d.data.id)!;

    const x = isHorizontal ? dPos : breadthCenter - size.width / 2;
    const y = isHorizontal ? breadthCenter - size.height / 2 : dPos;

    const ln: LayoutNode = {
      id: d.data.id,
      data: d.data,
      x,
      y,
      width: size.width,
      height: size.height,
      depth: d.depth,
    };
    nodes.push(ln);
    nodesById.set(ln.id, ln);
  });

  // Final guarantee pass: sort each depth slice along the breadth axis and push apart
  // any nodes whose bounding intervals come closer than `siblingGap`.
  const byDepth = new Map<number, LayoutNode[]>();
  for (const n of nodes) {
    const list = byDepth.get(n.depth);
    if (list) list.push(n);
    else byDepth.set(n.depth, [n]);
  }
  for (const slice of byDepth.values()) {
    if (slice.length < 2) continue;
    if (isHorizontal) {
      slice.sort((a, b) => a.y - b.y);
      for (let i = 1; i < slice.length; i++) {
        const minY = slice[i - 1].y + slice[i - 1].height + siblingGap;
        if (slice[i].y < minY) {
          slice[i].y = minY;
        }
      }
    } else {
      slice.sort((a, b) => a.x - b.x);
      for (let i = 1; i < slice.length; i++) {
        const minX = slice[i - 1].x + slice[i - 1].width + siblingGap;
        if (slice[i].x < minX) {
          slice[i].x = minX;
        }
      }
    }
  }

  // Build edges after any final separation adjustments.
  const edges: LayoutEdge[] = [];
  hRoot.each((d) => {
    if (!d.parent) return;
    const parent = nodesById.get(d.parent.data.id)!;
    const child = nodesById.get(d.data.id)!;
    const firstMove = child.data.moves[0];
    const geo = buildEdgePath(parent, child, orientation);
    edges.push({
      id: `e:${parent.id}->${child.id}`,
      parentId: parent.id,
      childId: child.id,
      main: d.parent.children!.length > 1 && d.parent.children![0] === d,
      moveId: firstMove.id,
      fen: firstMove.fen,
      ...geo,
    });
  });

  // Compute global bounds.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + n.width > maxX) maxX = n.x + n.width;
    if (n.y + n.height > maxY) maxY = n.y + n.height;
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 0;
    maxY = 0;
  }

  return {
    nodes,
    nodesById,
    edges,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
  };
}
