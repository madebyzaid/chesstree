import type { AppSettings } from '../types/chess';

const PGN_KEY = 'chesstree:pgn:v1';
const SETTINGS_KEY = 'chesstree:settings:v1';

export const DEFAULT_SETTINGS: AppSettings = {
  layout: 'horizontal',
  theme: 'dark',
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
      layout: parsed.layout === 'vertical' ? 'vertical' : 'horizontal',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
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
