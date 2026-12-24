import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { ask, message, open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import { parsePgn, splitGames } from './parser/pgnParser';
import { serializePgn } from './parser/pgnSerializer';
import type { RepertoireGame } from './types/chess';

export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export async function confirmBox(text: string): Promise<boolean> {
  return isDesktop ? ask(text, { kind: 'warning' }) : window.confirm(text);
}

export async function warnBox(text: string): Promise<void> {
  if (isDesktop) await message(text, { kind: 'warning' });
  else window.alert(text);
}

const FILE_KEY = 'chesstree:file:v1';
const FILTERS = [{ name: 'PGN', extensions: ['pgn'] }];

/** The open file: its path, its text on disk, and our serialization of that text. */
interface OpenFile {
  path: string | null;
  disk: string;
  clean: string;
}

const blank = (): OpenFile => ({ path: null, disk: '', clean: serializePgn(parsePgn('')) });

function loadOpenFile(): OpenFile {
  try {
    const raw = window.localStorage.getItem(FILE_KEY);
    if (raw) return JSON.parse(raw) as OpenFile;
  } catch {
    // Fall through to an untitled file.
  }
  return blank();
}

export function useDesktopFile(
  game: RepertoireGame,
  revision: number,
  loadPgn: (pgn: string, keepView?: boolean) => Promise<boolean>,
) {
  const [file, setFile] = useState<OpenFile>(() => (isDesktop ? loadOpenFile() : blank()));
  const [dirty, setDirty] = useState(false);
  const busy = useRef(false);
  const seen = useRef('');
  // The disk text we last wrote, so one backup is kept per outside version, not per edit.
  const ours = useRef<string | null>(null);
  const failed = useRef(false);
  const name = file.path?.split(/[\\/]/).pop() ?? 'Untitled';

  const remember = useCallback((next: OpenFile) => {
    setFile(next);
    try {
      window.localStorage.setItem(FILE_KEY, JSON.stringify(next));
    } catch {
      // The file is still open for this session.
    }
  }, []);

  useEffect(() => {
    if (isDesktop) setDirty(serializePgn(game) !== file.clean);
  }, [game, revision, file.clean]);

  const detach = useCallback(() => remember(blank()), [remember]);

  // One dialog or write at a time, so a repeated shortcut cannot overlap.
  const run = useCallback(async (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
    } catch (error) {
      await warnBox(String(error));
    } finally {
      busy.current = false;
    }
  }, []);

  const open = useCallback(() => run(async () => {
    if (dirty && !(await confirmBox('Discard unsaved changes?'))) return;
    const path = await openDialog({ filters: FILTERS, multiple: false });
    if (!path) return;
    const disk = await invoke<string>('read_pgn', { path });
    if (!(await loadPgn(disk))) return;
    remember({ path, disk, clean: serializePgn(parsePgn(disk)) });
  }), [run, dirty, loadPgn, remember]);

  const save = useCallback((saveAs = false) => run(async () => {
    let path = saveAs ? null : file.path;
    if (path) {
      const current = await invoke<string>('read_pgn', { path }).catch(() => null);
      if (current !== null && current !== file.disk
        && !(await confirmBox('This file was changed by another program. Overwrite it?'))) return;
      if (current !== null && splitGames(current).length > 1
        && !(await confirmBox('This file has several games. Saving writes them as one tree, and games from other starting positions are left out. A backup is kept. Continue?'))) return;
    } else {
      path = await saveDialog({ filters: FILTERS, defaultPath: file.path ?? 'repertoire.pgn' });
      if (!path) return;
    }
    const text = serializePgn(game);
    await invoke('save_pgn', { path, content: text, backup: true });
    ours.current = text;
    failed.current = false;
    remember({ path, disk: text, clean: text });
  }), [run, file, game, remember]);

  // Keeps the open file and the tree in step, in both directions.
  const sync = async () => {
    const { path, disk } = file;
    if (!path || busy.current) return;
    busy.current = true;
    try {
      const current = await invoke<string>('read_pgn', { path }).catch(() => null);
      if (current === null) return; // moved or locked: try again later
      const changed = current !== disk;
      if (changed) {
        // Wait for the same text twice, so a half-written file is not loaded.
        if (current !== seen.current) {
          seen.current = current;
          return;
        }
        const parsed = parsePgn(current);
        if (parsed.totalMoves === 0 && !parsed.root.comment) return;
        const unsaved = serializePgn(game) !== file.clean;
        if (!unsaved || await confirmBox('The file changed outside ChessTree. Load it and drop your unsaved edits?')) {
          if (await loadPgn(current, true)) remember({ path, disk: current, clean: serializePgn(parsed) });
          return;
        }
      }
      const text = serializePgn(game);
      // Files with several games are only saved by hand, after a warning.
      if (failed.current || text === file.clean || splitGames(current).length > 1) return;
      await invoke('save_pgn', { path, content: text, backup: current !== ours.current });
      ours.current = text;
      remember({ path, disk: text, clean: text });
    } catch (error) {
      failed.current = true;
      await warnBox(`Auto-save stopped. ${error}`);
    } finally {
      busy.current = false;
    }
  };
  const syncRef = useRef(sync);
  syncRef.current = sync;

  useEffect(() => {
    if (!isDesktop) return;
    const timer = window.setInterval(() => void syncRef.current(), 700);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key !== 's' && key !== 'o') return;
      e.preventDefault();
      void (key === 's' ? save(e.shiftKey) : open());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, open]);

  useEffect(() => {
    if (!isDesktop) return;
    void getCurrentWindow().setTitle(`${dirty ? '• ' : ''}${name} - ChessTree`);
  }, [dirty, name]);

  useEffect(() => {
    if (!isDesktop) return;
    const unlisten = getCurrentWindow().onCloseRequested(async (event) => {
      if (dirty && !(await ask('You have unsaved changes. Close anyway?', { kind: 'warning' }))) {
        event.preventDefault();
      }
    });
    return () => void unlisten.then((stop) => stop());
  }, [dirty]);

  return { name, dirty, open, save, detach };
}
