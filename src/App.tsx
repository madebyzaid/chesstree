import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsDownUp, ChevronsUpDown, FolderOpen, Redo2, Save, Settings, Undo2 } from 'lucide-react';
import { parsePgn } from './parser/pgnParser';
import { serializePgn } from './parser/pgnSerializer';
import { mergeCommentWithNote, parseComment, setPrimaryNag } from './parser/annotations';
import type { AppSettings, MoveNode, NagCode, RepertoireGame } from './types/chess';
import {
  buildVisualTree,
  getAncestorVisualIds,
  getDefaultCollapsedIds,
} from './tree/buildVisualTree';
import { carryView } from './tree/carryView';
import { addMove, editTree, type EditKind } from './tree/editTree';
import { layoutTree } from './tree/layoutTree';
import { TreeCanvas, type ContextMovePayload, type HoverMovePayload } from './components/TreeCanvas';
import { BoardDivider, loadBoardWidth } from './components/BoardDivider';
import { BoardPanel, type Step } from './components/BoardPanel';
import { HoverPreview } from './components/HoverPreview';
import { ContextMenu } from './components/ContextMenu';
import { SettingsDrawer } from './components/SettingsDrawer';
import { confirmBox, isDesktop, useDesktopFile, warnBox } from './desktop';
import { useEngine } from './engine/useEngine';
import { loadSavedPgn, loadSettings, savePgn, saveSettings } from './utils/storage';

function loadInitialGame(): RepertoireGame {
  const saved = loadSavedPgn();
  if (saved && saved.trim()) {
    const parsed = parsePgn(saved);
    if (parsed.totalMoves > 0 || parsed.root.comment) {
      return parsed;
    }
  }
  return parsePgn('');
}

const ARROW_STEPS: Record<string, Step> = {
  ArrowLeft: 'back',
  ArrowRight: 'forward',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [initial] = useState(() => {
    const loaded = loadInitialGame();
    return { game: loaded, collapsed: getDefaultCollapsedIds(loaded) };
  });
  const [game, setGame] = useState<RepertoireGame>(initial.game);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(initial.collapsed);
  const [selectedMoveId, setSelectedMoveId] = useState<string>(initial.game.root.id);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState<RepertoireGame[]>([]);
  const [future, setFuture] = useState<RepertoireGame[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [boardWidth, setBoardWidth] = useState(loadBoardWidth);
  const [hoverMove, setHoverMove] = useState<HoverMovePayload | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMovePayload | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);

  const [engineOn, setEngineOn] = useState(false);

  // Autosave settings.
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Rebuild visual tree whenever game, annotations revision, or collapse state changes.
  const visualTree = useMemo(
    () => buildVisualTree(game, collapsedIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, collapsedIds, revision],
  );

  const layoutResult = useMemo(
    () => layoutTree(visualTree.root),
    [visualTree.root],
  );

  const selectedMove: MoveNode =
    game.nodesById.get(selectedMoveId) ?? game.root;

  const engine = useEngine(engineOn, selectedMove.fen, settings.engine);
  const toggleEngine = () => {
    if (!settings.engine.path) setDrawerOpen(true); // choose the file first
    else setEngineOn((value) => !value);
  };

  // Highlight active path from root to selected move (moves, visual nodes, and edges).
  const { activeMoveIds, activeVisualIds, activeEdgeIds } = useMemo(() => {
    const mIds = new Set<string>();
    const vIds = new Set<string>();
    const eIds = new Set<string>();

    let curr: MoveNode | undefined = selectedMove;
    while (curr) {
      mIds.add(curr.id);
      const vId = visualTree.moveIdToVisualId.get(curr.id);
      if (vId) vIds.add(vId);
      if (!curr.parentId) break;
      const parent = game.nodesById.get(curr.parentId);
      if (!parent) break;
      const parentVId = visualTree.moveIdToVisualId.get(parent.id);
      if (vId && parentVId && vId !== parentVId) {
        eIds.add(`e:${parentVId}->${vId}`);
      }
      curr = parent;
    }

    return { activeMoveIds: mIds, activeVisualIds: vIds, activeEdgeIds: eIds };
  }, [selectedMove, game.nodesById, visualTree.moveIdToVisualId]);

  const revealMove = useCallback(
    (moveId: string) => {
      const targetVisualId = visualTree.moveIdToVisualId.get(moveId);
      if (!targetVisualId) return;
      const ancestors = getAncestorVisualIds(visualTree.visualById, targetVisualId);
      setCollapsedIds((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const id of ancestors) {
          if (next.delete(id)) changed = true;
        }
        return changed ? next : prev;
      });
    },
    [visualTree.moveIdToVisualId, visualTree.visualById],
  );

  const handleSelectMove = useCallback(
    (moveId: string) => {
      setSelectedMoveId(moveId);
      setContextMenu(null);
      revealMove(moveId);
    },
    [revealMove],
  );

  const handleToggleCollapse = useCallback((visualId: string) => {
    setHoverMove(null);
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(visualId)) {
        next.delete(visualId);
      } else {
        next.add(visualId);
      }
      return next;
    });
  }, []);

  const viewRef = useRef({ game, selectedMoveId, collapsedIds });
  viewRef.current = { game, selectedMoveId, collapsedIds };

  const loadPgn = useCallback(async (pgn: string, keepView = false) => {
    const parsed = parsePgn(pgn);
    if (parsed.totalMoves === 0 && !parsed.root.comment) {
      await warnBox('No moves found in that PGN. Your repertoire is unchanged.');
      return false;
    }
    setGame(parsed);
    setHistory([]);
    setFuture([]);
    const old = viewRef.current;
    const view = keepView
      ? carryView(old.game, parsed, old.selectedMoveId, old.collapsedIds)
      : { selectedId: parsed.root.id, collapsed: getDefaultCollapsedIds(parsed) };
    setCollapsedIds(view.collapsed);
    setSelectedMoveId(view.selectedId);
    setHoverMove(null);
    setContextMenu(null);
    setRevision((r) => r + 1);
    savePgn(serializePgn(parsed));
    if (!keepView) window.setTimeout(() => setFitTrigger((t) => t + 1), 30);
    return true;
  }, []);

  const file = useDesktopFile(game, revision, loadPgn);

  const handleImportPgn = useCallback(async (pgn: string) => {
    if (game.totalMoves > 0 && !(await confirmBox('Replace your current repertoire?'))) {
      return false;
    }
    if (!(await loadPgn(pgn))) return false;
    file.detach(); // pasted text must not overwrite the open file
    return true;
  }, [game, loadPgn, file.detach]);

  const handleExportPgn = useCallback(() => {
    return serializePgn(game);
  }, [game]);

  const remember = useCallback((snapshot: RepertoireGame) => {
    setHistory((h) => [...h.slice(-49), snapshot]);
    setFuture([]);
  }, []);

  const handleSetNag = useCallback(
    (moveId: string, nag: NagCode | null) => {
      const target = game.nodesById.get(moveId);
      if (!target || target.ply === 0) return;
      remember(structuredClone(game));
      target.nags = setPrimaryNag(target.nags, nag);
      setRevision((r) => r + 1);
      savePgn(serializePgn(game));
    },
    [game, remember],
  );

  const handleSetNote = useCallback(
    (moveId: string, note: string) => {
      const target = game.nodesById.get(moveId);
      if (!target) return;
      remember(structuredClone(game));
      const merged = mergeCommentWithNote(target.comment, note);
      target.comment = merged;
      const parsed = parseComment(merged);
      target.note = parsed.note;
      target.eval = parsed.eval;
      setRevision((r) => r + 1);
      savePgn(serializePgn(game));
    },
    [game, remember],
  );

  const handleEdit = useCallback(
    (moveId: string, kind: EditKind) => {
      setContextMenu(null);
      setHoverMove(null);
      const snapshot = structuredClone(game);
      if (!editTree(game, moveId, kind)) return;
      remember(snapshot);
      if (!game.nodesById.has(selectedMoveId)) {
        setSelectedMoveId(snapshot.nodesById.get(moveId)!.parentId!);
      }
      setRevision((r) => r + 1);
      savePgn(serializePgn(game));
    },
    [game, selectedMoveId, remember],
  );

  // Undo and redo swap the current tree with a saved copy.
  const stepHistory = useCallback((direction: 'undo' | 'redo') => {
    const [from, setFrom, setTo] = direction === 'undo'
      ? [history, setHistory, setFuture] as const
      : [future, setFuture, setHistory] as const;
    const next = from[from.length - 1];
    if (!next) return;
    const current = structuredClone(game);
    setFrom((list) => list.slice(0, -1));
    setTo((list) => [...list, current]);
    setGame(next);
    setContextMenu(null);
    savePgn(serializePgn(next));
  }, [game, history, future]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const typing = (e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT';
      if (typing || !(e.ctrlKey || e.metaKey) || (key !== 'z' && key !== 'y')) return;
      e.preventDefault();
      stepHistory(key === 'y' || e.shiftKey ? 'redo' : 'undo');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stepHistory]);

  const handlePlay = (from: string, to: string, promotion?: string) => {
    const snapshot = structuredClone(game);
    const result = addMove(game, selectedMove.id, from, to, promotion);
    if (!result) return false;
    if (result.added) {
      remember(snapshot);
      setRevision((r) => r + 1);
      savePgn(serializePgn(game));
    }
    // Open every box on the way to the new move
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      for (let n: MoveNode | undefined = result.node; n; n = game.nodesById.get(n.parentId ?? '')) {
        next.delete(`v:${n.id}`);
      }
      return next;
    });
    setSelectedMoveId(result.node.id);
    return true;
  };

  const anyCollapsed = [...visualTree.visualById.values()].some((n) => n.collapsed);

  const toggleAll = () => {
    const next = new Set<string>();
    if (!anyCollapsed) {
      const selected = visualTree.moveIdToVisualId.get(selectedMove.id)!;
      const open = new Set(getAncestorVisualIds(visualTree.visualById, selected));
      for (const n of visualTree.visualById.values()) {
        if (!n.isRoot && n.hasChildren && !open.has(n.id)) next.add(n.id);
      }
    }
    setCollapsedIds(next);
    window.setTimeout(() => setFitTrigger((t) => t + 1), 30);
  };

  const handleChangeSettings = useCallback((next: AppSettings) => {
    setSettings(next);
  }, []);

  // One step through the tree, shared by the arrow keys and the buttons under the board.
  const navigate = (step: Step) => {
    if (step === 'forward') {
      if (selectedMove.children.length === 0) return;
      const currVId = visualTree.moveIdToVisualId.get(selectedMove.id);
      if (currVId && collapsedIds.has(currVId)) {
        setCollapsedIds((prev) => {
          const next = new Set(prev);
          next.delete(currVId);
          return next;
        });
      }
      setSelectedMoveId(selectedMove.children[0].id);
      return;
    }

    if (step === 'back') {
      if (selectedMove.parentId) setSelectedMoveId(selectedMove.parentId);
      return;
    }

    const delta = step === 'down' ? 1 : -1;
    const tryStepSibling = (node: MoveNode): boolean => {
      if (!node.parentId) return false;
      const parent = game.nodesById.get(node.parentId);
      if (!parent || parent.children.length < 2) return false;
      const sib = parent.children[parent.children.findIndex((c) => c.id === node.id) + delta];
      if (!sib) return false;
      setSelectedMoveId(sib.id);
      revealMove(sib.id);
      return true;
    };

    if (!tryStepSibling(selectedMove)) {
      // If inside a grouped forced sequence, step from the branch's first move.
      const vId = visualTree.moveIdToVisualId.get(selectedMove.id);
      const vNode = vId ? visualTree.visualById.get(vId) : undefined;
      if (vNode && !vNode.isRoot && vNode.moves[0].id !== selectedMove.id) {
        tryStepSibling(vNode.moves[0]);
      }
    }
  };

  // Keyboard shortcuts: arrow keys walk the tree , F fits to screen.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (contextMenu) setContextMenu(null);
        else if (drawerOpen) setDrawerOpen(false);
        return;
      }

      if (isEditing) return;

      if (e.key === 'f' || e.key === 'F' || e.key === '0') {
        e.preventDefault();
        setFitTrigger((t) => t + 1);
        return;
      }

      const step = ARROW_STEPS[e.key];
      if (step) {
        e.preventDefault();
        navigate(step);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const contextMove = contextMenu
    ? game.nodesById.get(contextMenu.moveId) ?? null
    : null;

  return (
    <div className="app-shell">
      <BoardPanel
        width={boardWidth}
        onStep={navigate}
        onPlay={handlePlay}
        engine={isDesktop ? { on: engineOn && !!settings.engine.path, name: settings.engine.name.trim(), count: settings.engine.lines, ...engine, toggle: toggleEngine } : null}
        move={selectedMove}
        boardOrientation={settings.boardOrientation}
      />

      <BoardDivider onResize={setBoardWidth} />

      <main className="canvas-stage">
        <TreeCanvas
          layoutResult={layoutResult}
          selectedMoveId={selectedMove.id}
          activeVisualIds={activeVisualIds}
          activeMoveIds={activeMoveIds}
          activeEdgeIds={activeEdgeIds}
          fitTrigger={fitTrigger}
          onSelectMove={handleSelectMove}
          onToggleCollapse={handleToggleCollapse}
          onHoverMove={setHoverMove}
          onContextMove={setContextMenu}
        />

        <button
          type="button"
          className="settings-trigger"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open settings"
          title="Settings"
        >
          <Settings size={18} strokeWidth={1.9} />
        </button>
        {isDesktop && (
          <div className="file-bar">
            <button type="button" onClick={file.open} title="Open (Ctrl+O)"><FolderOpen size={16} /></button>
            <button type="button" onClick={() => file.save()} title="Save (Ctrl+S, Ctrl+Shift+S: save as)"><Save size={16} /></button>
            <span>{file.name}{file.dirty && ' •'}</span>
          </div>
        )}
        <div className="tree-tools">
          <button type="button" className="settings-trigger" onClick={toggleAll}
            title={anyCollapsed ? 'Expand all variations' : 'Collapse all variations'}>
            {anyCollapsed ? <ChevronsUpDown size={18} /> : <ChevronsDownUp size={18} />}
          </button>
          <button type="button" className="settings-trigger" onClick={() => stepHistory('undo')}
            disabled={history.length === 0} title="Undo">
            <Undo2 size={18} />
          </button>
          <button type="button" className="settings-trigger" onClick={() => stepHistory('redo')}
            disabled={future.length === 0} title="Redo">
            <Redo2 size={18} />
          </button>
        </div>
      </main>

      <HoverPreview
        hover={contextMenu ? null : hoverMove}
        boardOrientation={settings.boardOrientation}
      />

      {contextMove && contextMenu && contextMove.ply > 0 && (
        <ContextMenu
          move={contextMove}
          clientX={contextMenu.clientX}
          clientY={contextMenu.clientY}
          onSetNag={handleSetNag}
          onSetNote={handleSetNote}
          onEdit={handleEdit}
          onClose={() => setContextMenu(null)}
        />
      )}

      <SettingsDrawer
        open={drawerOpen}
        settings={settings}
        parseWarnings={game.warnings}
        onClose={() => setDrawerOpen(false)}
        onChangeSettings={handleChangeSettings}
        onImportPgn={handleImportPgn}
        onExportPgn={handleExportPgn}
      />
    </div>
  );
}

export default App;
