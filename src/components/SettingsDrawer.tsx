import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDownUp,
  Check,
  Copy,
  Download,
  FlipVertical2,
  Moon,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { AppSettings } from '../types/chess';

interface SettingsDrawerProps {
  open: boolean;
  settings: AppSettings;
  parseWarnings: string[];
  onClose: () => void;
  onChangeSettings: (next: AppSettings) => void;
  onImportPgn: (pgn: string) => Promise<boolean>;
  onExportPgn: () => string;
}

export function SettingsDrawer({
  open,
  settings,
  parseWarnings,
  onClose,
  onChangeSettings,
  onImportPgn,
  onExportPgn,
}: SettingsDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pgnInput, setPgnInput] = useState('');
  const [copied, setCopied] = useState(false);

  const handleLoadPaste = async () => {
    const trimmed = pgnInput.trim();
    if (!trimmed) return;
    if (!(await onImportPgn(trimmed))) return;
    setPgnInput('');
    onClose();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string' && reader.result.trim()) {
        if (await onImportPgn(reader.result)) onClose();
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownload = () => {
    const pgn = onExportPgn();
    const blob = new Blob([pgn], { type: 'application/x-chess-pgn;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'repertoire.pgn';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    const pgn = onExportPgn();
    try {
      await navigator.clipboard.writeText(pgn);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in some contexts; fallback ignored quietly.
    }
  };

  return (
    <>
      <div
        className={['drawer-backdrop', open ? 'is-open' : ''].filter(Boolean).join(' ')}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        className={['settings-drawer', open ? 'is-open' : ''].filter(Boolean).join(' ')}
        aria-label="Settings"
        aria-hidden={!open}
      >
        <div className="drawer__header">
          <span className="drawer__title">Settings</span>
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={16} />
          </button>
        </div>

        <div className="drawer__section">
          <label className="drawer__label" htmlFor="pgn-paste">
            Import PGN
          </label>
          <textarea
            id="pgn-paste"
            className="drawer__textarea"
            rows={5}
            placeholder="Paste PGN with variations..."
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
          />
          <div className="drawer__row">
            <button
              type="button"
              className="primary-btn"
              onClick={handleLoadPaste}
              disabled={!pgnInput.trim()}
            >
              Load PGN
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              Upload
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pgn,.txt"
              hidden
              onChange={handleFileChange}
            />
          </div>
          {parseWarnings.length > 0 && (
            <p className="drawer__warning">
              {parseWarnings.length} parse warning{parseWarnings.length > 1 ? 's' : ''}
            </p>
          )}
        </div>

        <div className="drawer__section">
          <span className="drawer__label">Export PGN</span>
          <div className="drawer__row">
            <button type="button" className="secondary-btn" onClick={handleDownload}>
              <Download size={14} />
              Download .pgn
            </button>
            <button type="button" className="secondary-btn" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="drawer__section">
          <span className="drawer__label">View</span>
          <div className="drawer__toggles">
            <button
              type="button"
              className="toggle-row"
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  layout: settings.layout === 'horizontal' ? 'vertical' : 'horizontal',
                })
              }
            >
              <span className="toggle-row__label">
                <ArrowDownUp size={15} />
                Layout
              </span>
              <span className="toggle-row__value">
                {settings.layout === 'horizontal' ? 'Horizontal' : 'Vertical'}
              </span>
            </button>

            <button
              type="button"
              className="toggle-row"
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
            >
              <span className="toggle-row__label">
                {settings.theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
                Theme
              </span>
              <span className="toggle-row__value">
                {settings.theme === 'dark' ? 'Dark' : 'Light'}
              </span>
            </button>

            <button
              type="button"
              className="toggle-row"
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  boardOrientation:
                    settings.boardOrientation === 'white' ? 'black' : 'white',
                })
              }
            >
              <span className="toggle-row__label">
                <FlipVertical2 size={15} />
                Flip board
              </span>
              <span className="toggle-row__value">
                {settings.boardOrientation === 'white' ? 'White' : 'Black'}
              </span>
            </button>
          </div>
        </div>

        <div className="drawer__footer">
          <span>
            <kbd>F</kbd> Fit to screen
          </span>
          <span>
            <kbd>Arrows</kbd> Walk tree
          </span>
        </div>
      </aside>
    </>
  );
}
