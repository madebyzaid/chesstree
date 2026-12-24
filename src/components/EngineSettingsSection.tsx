import { open } from '@tauri-apps/plugin-dialog';
import type { EngineSettings } from '../types/chess';

interface Props {
  engine: EngineSettings;
  onChange: (next: EngineSettings) => void;
}

export function EngineSettingsSection({ engine, onChange }: Props) {
  const set = (patch: Partial<EngineSettings>) => onChange({ ...engine, ...patch });
  const choose = async () => {
    const path = await open({ multiple: false });
    if (path) set({ path });
  };
  const number = (label: string, key: 'depth' | 'seconds' | 'lines' | 'threads' | 'hash', min: number, max: number) => (
    <label className="engine-field">
      {label}
      <input type="number" min={min} max={max} defaultValue={engine[key]} key={engine[key]}
        onBlur={(e) => set({ [key]: Math.min(max, Math.max(min, Math.round(Number(e.target.value)) || engine[key])) })}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
    </label>
  );

  return (
    <div className="drawer__section">
      <span className="drawer__label">Engine</span>
      <button type="button" className="secondary-btn" onClick={choose}>Choose Stockfish file</button>
      {engine.path && <span className="engine-path">{engine.path}</span>}
      <label className="engine-field">
        Name
        <input type="text" placeholder="Unknown Engine" defaultValue={engine.name} key={engine.name}
          onBlur={(e) => set({ name: e.target.value.trim() })}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      </label>
      <label className="engine-field">
        Search limit
        <select value={engine.limit} onChange={(e) => set({ limit: e.target.value as EngineSettings['limit'] })}>
          <option value="infinite">None</option>
          <option value="depth">Depth</option>
          <option value="time">Time</option>
        </select>
      </label>
      {engine.limit === 'depth' && number('Depth', 'depth', 1, 99)}
      {engine.limit === 'time' && number('Seconds', 'seconds', 1, 3600)}
      {number('Lines', 'lines', 1, 5)}
      {number('Threads', 'threads', 1, 256)}
      {number('Hash (MB)', 'hash', 1, 65536)}
    </div>
  );
}
