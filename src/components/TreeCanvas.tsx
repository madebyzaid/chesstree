import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ChevronDown, ChevronRight, Hourglass } from 'lucide-react';
import type { LayoutOrientation, MoveNode } from '../types/chess';
import { getPrimaryNag } from '../parser/annotations';
import type { LayoutNode, TreeLayoutResult } from '../tree/layoutTree';
import { MoveNotation } from './MoveNotation';

export interface HoverMovePayload {
  moveId: string;
  fen: string;
  clientX: number;
  clientY: number;
}

export interface ContextMovePayload {
  moveId: string;
  clientX: number;
  clientY: number;
}

interface TransformState {
  x: number;
  y: number;
  k: number;
}

interface TreeCanvasProps {
  layoutResult: TreeLayoutResult;
  orientation: LayoutOrientation;
  selectedMoveId: string;
  /** Visual node IDs along the path from root to selected move. */
  activeVisualIds: Set<string>;
  /** Move IDs along the path from root to selected move. */
  activeMoveIds: Set<string>;
  /** Edge IDs along the path from root to selected move. */
  activeEdgeIds: Set<string>;
  /** Increment to trigger a fit-to-screen camera update. */
  fitTrigger: number;
  onSelectMove: (moveId: string) => void;
  onToggleCollapse: (visualId: string) => void;
  onHoverMove: (payload: HoverMovePayload | null) => void;
  onContextMove: (payload: ContextMovePayload) => void;
  onJump: (moveId: string) => void;
}

const MIN_ZOOM = 0.14;
const MAX_ZOOM = 2.6;
const OVERSCAN = 220;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface TreeNodeCardProps {
  node: LayoutNode;
  orientation: LayoutOrientation;
  isOnActivePath: boolean;
  selectedMoveId: string;
  activeMoveIds: Set<string>;
  isTransitioning: boolean;
  onSelectMove: (moveId: string) => void;
  onToggleCollapse: (visualId: string) => void;
  onHoverMove: (payload: HoverMovePayload | null) => void;
  onContextMove: (payload: ContextMovePayload) => void;
}

const TreeNodeCard = memo(function TreeNodeCard({
  node,
  orientation,
  isOnActivePath,
  selectedMoveId,
  activeMoveIds,
  isTransitioning,
  onSelectMove,
  onToggleCollapse,
  onHoverMove,
  onContextMove,
  onJump,
}: TreeNodeCardProps) {
  const { data } = node;
  const [warnId, setWarnId] = useState<string | null>(null);

  const handleToggle = (e: ReactMouseEvent) => {
    e.stopPropagation();
    onToggleCollapse(data.id);
  };

  return (
    <div
      className={[
        'tree-node',
        data.isRoot ? 'tree-node--root' : 'tree-node--moves',
        isOnActivePath ? 'tree-node--path' : '',
        data.pending ? 'tree-node--pending' : '',
        warnId ? 'tree-node--warn' : '',
        isTransitioning ? 'tree-node--anim' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
        width: `${node.width}px`,
        height: `${node.height}px`,
      }}
      data-node-id={data.id}
    >
      {data.isRoot ? (
        <button
          type="button"
          className={[
            'root-chip',
            selectedMoveId === data.moves[0].id ? 'is-selected' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={(e) => {
            e.stopPropagation();
            onSelectMove(data.moves[0].id);
          }}
          onMouseEnter={(e) =>
            onHoverMove({
              moveId: data.moves[0].id,
              fen: data.moves[0].fen,
              clientX: e.clientX,
              clientY: e.clientY,
            })
          }
          onMouseMove={(e) =>
            onHoverMove({
              moveId: data.moves[0].id,
              fen: data.moves[0].fen,
              clientX: e.clientX,
              clientY: e.clientY,
            })
          }
          onMouseLeave={() => onHoverMove(null)}
        >
          Start
        </button>
      ) : (
        <div className="move-strip">
          {data.moves.map((move: MoveNode, idx: number) => {
            const nag = getPrimaryNag(move.nags);
            const isSelected = move.id === selectedMoveId;
            const isPathMove = activeMoveIds.has(move.id);
            const showMoveNum = move.color === 'w' || idx === 0;
            const numLabel =
              move.color === 'w' ? `${move.moveNumber}.` : `${move.moveNumber}…`;

            const mark = data.marks[idx];

            return (
              <Fragment key={move.id}>
              <button
                type="button"
                className={[
                  'move-chip',
                  isSelected ? 'is-selected' : '',
                  nag ? `move-chip--${nag.className}` : '',
                  !isSelected && isPathMove ? 'is-path' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectMove(move.id);
                }}
                onMouseEnter={(e) =>
                  onHoverMove({
                    moveId: move.id,
                    fen: move.fen,
                    clientX: e.clientX,
                    clientY: e.clientY,
                  })
                }
                onMouseMove={(e) =>
                  onHoverMove({
                    moveId: move.id,
                    fen: move.fen,
                    clientX: e.clientX,
                    clientY: e.clientY,
                  })
                }
                onMouseLeave={() => onHoverMove(null)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onContextMove({
                    moveId: move.id,
                    clientX: e.clientX,
                    clientY: e.clientY,
                  });
                }}
              >
                {showMoveNum && <span className="move-num">{numLabel}</span>}
                <MoveNotation san={move.san} size={13} />
                {nag && <span>{nag.symbol}</span>}
                {move.note && (
                  <span className="note-dot" title={move.note} aria-label="Has comment" />
                )}
              </button>
              {mark && (
                <button type="button" className={mark.extra ? 'transpose is-red' : 'transpose'}
                  title="Go to main copy" onClick={() => onJump(mark.targetId)}>⇄</button>
              )}
              {mark && mark.extra > 0 && (
                <button type="button" className="transpose is-red" aria-label="Transposition warning"
                  onClick={() => setWarnId(warnId ? null : move.id)}>⚠</button>
              )}
              {mark && warnId === move.id && (
                <div className="transpose-pop">
                  {mark.extra} move(s) continue after this transposition. Nothing has been removed.
                  <button type="button" onClick={() => { setWarnId(null); onJump(mark.targetId); }}>
                    Go to main copy
                  </button>
                </div>
              )}
              </Fragment>
            );
          })}
        </div>
      )}

      {data.pending && <Hourglass className="pending-icon" size={12} aria-label="Pending" />}

      {data.hasChildren && !data.isRoot && (
        <button
          type="button"
          className={[
            'collapse-toggle',
            orientation === 'vertical'
              ? 'collapse-toggle--vertical'
              : 'collapse-toggle--horizontal',
            data.collapsed ? 'is-collapsed' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={handleToggle}
          title={
            data.collapsed
              ? `Expand (${data.descendantMoveCount} moves)`
              : 'Collapse branch'
          }
          aria-label={data.collapsed ? 'Expand node' : 'Collapse node'}
        >
          {data.collapsed ? (
            <span className="collapse-count">
              <ChevronRight size={11} strokeWidth={2.5} />
              {data.descendantMoveCount}
              {data.pendingCount > 0 && ` ⏳ ${data.pendingCount}`}
            </span>
          ) : (
            <ChevronDown size={11} strokeWidth={2.5} />
          )}
        </button>
      )}
    </div>
  );
});

export function TreeCanvas({
  layoutResult,
  orientation,
  selectedMoveId,
  activeVisualIds,
  activeMoveIds,
  activeEdgeIds,
  fitTrigger,
  onSelectMove,
  onToggleCollapse,
  onHoverMove,
  onContextMove,
}: TreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const transformRef = useRef<TransformState>({ x: 80, y: 80, k: 1 });
  const rafRef = useRef<number | null>(null);
  const [viewTransform, setViewTransform] = useState<TransformState>({
    x: 80,
    y: 80,
    k: 1,
  });
  const [viewport, setViewport] = useState({ width: 1000, height: 700 });
  const [isDragging, setIsDragging] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);

  const prevOrientationRef = useRef<LayoutOrientation>(orientation);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    tx: number;
    ty: number;
    moved: boolean;
  } | null>(null);
  const pinchStartRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    k: number;
    x: number;
    y: number;
  } | null>(null);

  const applyTransformImmediate = useCallback((next: TransformState) => {
    transformRef.current = next;
    if (worldRef.current) {
      worldRef.current.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.k})`;
    }
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        setViewTransform({ ...transformRef.current });
      });
    }
  }, []);

  // Measure canvas container size.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setViewport({ width: el.clientWidth || 1000, height: el.clientHeight || 700 });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit tree neatly into viewport.
  const fitToScreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const vw = el.clientWidth || 1000;
    const vh = el.clientHeight || 700;
    const { bounds } = layoutResult;
    const bw = Math.max(120, bounds.width);
    const bh = Math.max(80, bounds.height);
    const padX = 72;
    const padY = 64;
    const k = clamp(Math.min((vw - padX * 2) / bw, (vh - padY * 2) / bh), 0.25, 1.15);
    const x = (vw - bw * k) / 2 - bounds.minX * k;
    const y = (vh - bh * k) / 2 - bounds.minY * k;
    applyTransformImmediate({ x, y, k });
  }, [layoutResult, applyTransformImmediate]);

  // Fit on explicit trigger or initial mount.
  const didInitialFitRef = useRef(false);
  useEffect(() => {
    if (!didInitialFitRef.current && viewport.width > 0 && layoutResult.nodes.length > 0) {
      didInitialFitRef.current = true;
      fitToScreen();
    }
  }, [viewport.width, layoutResult.nodes.length, fitToScreen]);

  const lastFitTriggerRef = useRef(fitTrigger);
  useEffect(() => {
    if (fitTrigger !== lastFitTriggerRef.current) {
      lastFitTriggerRef.current = fitTrigger;
      fitToScreen();
    }
  }, [fitTrigger, fitToScreen]);

  // Smooth layout transition when toggling horizontal / vertical orientation.
  useEffect(() => {
    if (prevOrientationRef.current !== orientation) {
      prevOrientationRef.current = orientation;
      setIsTransitioning(true);
      fitToScreen();
      const timer = window.setTimeout(() => setIsTransitioning(false), 380);
      return () => window.clearTimeout(timer);
    }
  }, [orientation, fitToScreen]);

  // After a ⇄ jump, centre the target once its branch is open.
  const jumpRef = useRef<string | null>(null);
  const handleJump = useCallback((moveId: string) => {
    jumpRef.current = moveId;
    onSelectMove(moveId);
  }, [onSelectMove]);
  useEffect(() => {
    const id = jumpRef.current;
    const el = containerRef.current;
    const target = layoutResult.nodes.find((n) => n.data.moves.some((m) => m.id === id));
    if (!id || !el || !target || selectedMoveId !== id) return;
    jumpRef.current = null;
    const { k } = transformRef.current;
    applyTransformImmediate({
      x: el.clientWidth / 2 - (target.x + target.width / 2) * k,
      y: el.clientHeight / 2 - (target.y + target.height / 2) * k,
      k,
    });
  }, [layoutResult, selectedMoveId, applyTransformImmediate]);

  // Wheel / trackpad zoom toward cursor.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      onHoverMove(null);

      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const prev = transformRef.current;

      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : 0.0014));
      const nextK = clamp(prev.k * factor, MIN_ZOOM, MAX_ZOOM);
      const scaleRatio = nextK / prev.k;

      const nextX = cx - (cx - prev.x) * scaleRatio;
      const nextY = cy - (cy - prev.y) * scaleRatio;
      applyTransformImmediate({ x: nextX, y: nextY, k: nextK });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [applyTransformImmediate, onHoverMove]);

  // Keep world CSS transform synced when viewTransform updates.
  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.style.transform = `translate(${viewTransform.x}px, ${viewTransform.y}px) scale(${viewTransform.k})`;
    }
  }, [viewTransform]);

  // Clean up any queued rAF on unmount.
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
        didInitialFitRef.current = false;
      }
    };
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Let clicks on interactive buttons inside nodes handle themselves.
    if ((e.target as HTMLElement).closest('button')) return;

    const el = containerRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 1) {
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        tx: transformRef.current.x,
        ty: transformRef.current.y,
        moved: false,
      };
      pinchStartRef.current = null;
      setIsDragging(true);
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const rect = el.getBoundingClientRect();
      pinchStartRef.current = {
        dist,
        midX: (pts[0].x + pts[1].x) / 2 - rect.left,
        midY: (pts[0].y + pts[1].y) / 2 - rect.top,
        k: transformRef.current.k,
        x: transformRef.current.x,
        y: transformRef.current.y,
      };
      dragStartRef.current = null;
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const ps = pinchStartRef.current;
      const nextK = clamp(ps.k * (dist / ps.dist), MIN_ZOOM, MAX_ZOOM);
      const ratio = nextK / ps.k;
      applyTransformImmediate({
        x: ps.midX - (ps.midX - ps.x) * ratio,
        y: ps.midY - (ps.midY - ps.y) * ratio,
        k: nextK,
      });
      return;
    }

    const ds = dragStartRef.current;
    if (!ds) return;
    const dx = e.clientX - ds.clientX;
    const dy = e.clientY - ds.clientY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      ds.moved = true;
      onHoverMove(null);
    }
    applyTransformImmediate({ x: ds.tx + dx, y: ds.ty + dy, k: transformRef.current.k });
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      dragStartRef.current = null;
      setIsDragging(false);
    }
  };

  // Viewport culling: render ONLY nodes and edges intersecting visible world rect + overscan.
  const { visibleNodes, visibleEdges, svgBounds } = useMemo(() => {
    const k = viewTransform.k || 1;
    const worldLeft = -viewTransform.x / k - OVERSCAN;
    const worldTop = -viewTransform.y / k - OVERSCAN;
    const worldRight = (viewport.width - viewTransform.x) / k + OVERSCAN;
    const worldBottom = (viewport.height - viewTransform.y) / k + OVERSCAN;

    const vNodes = layoutResult.nodes.filter(
      (n) =>
        n.x + n.width >= worldLeft &&
        n.x <= worldRight &&
        n.y + n.height >= worldTop &&
        n.y <= worldBottom,
    );

    const vEdges = layoutResult.edges.filter(
      (e) =>
        e.maxX >= worldLeft &&
        e.minX <= worldRight &&
        e.maxY >= worldTop &&
        e.minY <= worldBottom,
    );

    const pad = 60;
    const minX = layoutResult.bounds.minX - pad;
    const minY = layoutResult.bounds.minY - pad;
    const width = Math.max(1, layoutResult.bounds.width + pad * 2);
    const height = Math.max(1, layoutResult.bounds.height + pad * 2);

    return {
      visibleNodes: vNodes,
      visibleEdges: vEdges,
      svgBounds: { minX, minY, width, height },
    };
  }, [layoutResult, viewTransform, viewport]);

  return (
    <div
      ref={containerRef}
      className={['tree-canvas', isDragging ? 'is-dragging' : ''].filter(Boolean).join(' ')}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={worldRef} className="canvas-world">
        <svg
          className="edges-layer"
          style={{
            left: `${svgBounds.minX}px`,
            top: `${svgBounds.minY}px`,
            width: `${svgBounds.width}px`,
            height: `${svgBounds.height}px`,
          }}
          viewBox={`${svgBounds.minX} ${svgBounds.minY} ${svgBounds.width} ${svgBounds.height}`}
        >
          {visibleEdges.map((edge) => {
            const isActive = activeEdgeIds.has(edge.id);
            const isHovered = hoveredEdgeId === edge.id;
            return (
              <g key={edge.id}>
                <path
                  d={edge.path}
                  className={[
                    'tree-edge',
                    edge.main ? 'tree-edge--main' : '',
                    isActive ? 'tree-edge--active' : '',
                    isHovered ? 'tree-edge--hover' : '',
                    isTransitioning ? 'tree-edge--anim' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                />
                {/* Wide invisible hit target for easy edge hovering and clicking */}
                <path
                  d={edge.path}
                  className="tree-edge-hit"
                  onMouseEnter={(e) => {
                    setHoveredEdgeId(edge.id);
                    onHoverMove({
                      moveId: edge.moveId,
                      fen: edge.fen,
                      clientX: e.clientX,
                      clientY: e.clientY,
                    });
                  }}
                  onMouseMove={(e) =>
                    onHoverMove({
                      moveId: edge.moveId,
                      fen: edge.fen,
                      clientX: e.clientX,
                      clientY: e.clientY,
                    })
                  }
                  onMouseLeave={() => {
                    setHoveredEdgeId(null);
                    onHoverMove(null);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectMove(edge.moveId);
                  }}
                />
              </g>
            );
          })}
        </svg>

        <div className="nodes-layer">
          {visibleNodes.map((node) => (
            <TreeNodeCard
              key={node.id}
              node={node}
              orientation={orientation}
              isOnActivePath={activeVisualIds.has(node.id)}
              selectedMoveId={selectedMoveId}
              activeMoveIds={activeMoveIds}
              isTransitioning={isTransitioning}
              onSelectMove={onSelectMove}
              onToggleCollapse={onToggleCollapse}
              onHoverMove={onHoverMove}
              onContextMove={onContextMove}
              onJump={handleJump}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
