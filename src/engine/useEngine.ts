import { useEffect, useRef, useState } from 'react';
import { Channel, invoke } from '@tauri-apps/api/core';
import type { EngineSettings } from '../types/chess';
import { createSession } from './session';
import type { EngineLine } from './uci';

export function useEngine(on: boolean, fen: string, settings: EngineSettings) {
  const [result, setResult] = useState<{ fen: string; lines: EngineLine[] }>({ fen: '', lines: [] });
  const [error, setError] = useState('');
  const session = useRef<ReturnType<typeof createSession> | null>(null);
  const { path } = settings;

  useEffect(() => {
    if (!on || !path) return;
    let live = true;
    const fail = (reason: unknown) => { if (live) setError(String(reason)); };
    const channel = new Channel<string>();
    setError('');
    setResult({ fen: '', lines: [] });
    // Commands are sent one after another so they reach the engine in order.
    let queue: Promise<unknown> = invoke('engine_start', { path, onLine: channel });
    const next = createSession(
      (line) => { queue = queue.then(() => invoke('engine_send', { line })); queue.catch(fail); },
      (at, lines) => setResult({ fen: at, lines }),
    );
    channel.onmessage = (line) => {
      if (!live) return;
      if (line === 'exit') fail('The engine stopped. Check that the chosen file is a UCI engine.');
      else next.receive(line);
    };
    session.current = next;
    return () => {
      live = false;
      session.current = null;
      void queue.catch(() => {}).then(() => invoke('engine_stop'));
    };
  }, [on, path]);

  useEffect(() => {
    session.current?.search(fen, settings);
  }, [on, fen, settings]);

  // Lines for an earlier position are never shown on this one.
  return { lines: on && result.fen === fen ? result.lines : [], error: on ? error : '' };
}
