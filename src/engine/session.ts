import type { EngineSettings } from '../types/chess';
import { parseInfo, searchCommands, type EngineLine } from './uci';

interface Search {
  fen: string;
  settings: EngineSettings;
}

/** UCI turn-taking: one search at a time, and a new one only after "bestmove". */
export function createSession(send: (line: string) => void, onLines: (fen: string, lines: EngineLine[]) => void) {
  let ready = false;
  let wanted: Search | null = null;
  let running: Search | null = null;
  let stopping = false;
  let lines: EngineLine[] = [];

  const start = () => {
    if (!ready || running || !wanted) return;
    running = wanted;
    lines = [];
    searchCommands(running.fen, running.settings).forEach(send);
  };

  send('uci');

  return {
    search(fen: string, settings: EngineSettings) {
      wanted = { fen, settings };
      if (!running) start();
      else if (!stopping) {
        stopping = true;
        send('stop');
      }
    },
    receive(line: string) {
      if (line === 'uciok') {
        ready = true;
        start();
      } else if (line.startsWith('bestmove')) {
        const done = running;
        running = null;
        stopping = false;
        if (wanted === done) wanted = null; // finished its limit
        start();
      } else if (running && running === wanted) {
        const info = parseInfo(line, running.fen);
        if (!info) return;
        lines = lines.slice();
        lines[info.rank - 1] = info;
        onLines(running.fen, lines.filter(Boolean));
      }
    },
  };
}
