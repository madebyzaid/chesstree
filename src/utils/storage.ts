import type { AppSettings, EngineSettings } from '../types/chess';

const PGN_KEY = 'chesstree:pgn:v1';
const SETTINGS_KEY = 'chesstree:settings:v1';

export const DEFAULT_ENGINE: EngineSettings = {
  path: '', name: '', limit: 'infinite', depth: 30, seconds: 10, lines: 3, threads: 2, hash: 256,
};

export const DEFAULT_SETTINGS: AppSettings = {
  engine: DEFAULT_ENGINE,
  boardOrientation: 'white',
};

export function loadSavedPgn(): string | null {
  try {
    return window.localStorage.getItem(PGN_KEY);
  } catch {
    return null;
  }
}

export function savePgn(pgn: string): void {
  try {
    window.localStorage.setItem(PGN_KEY, pgn);
  } catch {
    // Ignore quota/storage errors in private browsing.
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      engine: { ...DEFAULT_ENGINE, ...parsed.engine },
      boardOrientation: parsed.boardOrientation === 'black' ? 'black' : 'white',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors.
  }
}
