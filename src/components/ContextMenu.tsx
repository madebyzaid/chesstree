import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { MoveNode, NagCode } from '../types/chess';
import { getPrimaryNag, NAG_META, NAG_ORDER } from '../parser/annotations';
import { MoveNotation } from './MoveNotation';
import type { EditKind } from '../tree/editTree';

interface ContextMenuProps {
  move: MoveNode;
  clientX: number;
  clientY: number;
  onSetNag: (moveId: string, nag: NagCode | null) => void;
  onSetNote: (moveId: string, note: string) => void;
  onClose: () => void;
  onEdit: (moveId: string, kind: EditKind) => void;
}

const MENU_WIDTH = 248;
const MENU_HEIGHT = 300;
const MARGIN = 12;

export function ContextMenu({
  move,
  clientX,
  clientY,
  onSetNag,
  onSetNote,
  onClose,
  onEdit,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [noteDraft, setNoteDraft] = useState(move.note);
  const currentNag = getPrimaryNag(move.nags)?.code ?? null;

  useEffect(() => {
    setNoteDraft(move.note);
  }, [move.id, move.note]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onClose]);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const left = Math.max(MARGIN, Math.min(vw - MENU_WIDTH - MARGIN, clientX));
  const top = Math.max(MARGIN, Math.min(vh - MENU_HEIGHT - MARGIN, clientY));

  const saveNote = () => {
    onSetNote(move.id, noteDraft);
    onClose();
  };

  return (
    <div
      ref={menuRef}
      className="context-menu"
      style={{ left: `${left}px`, top: `${top}px`, width: `${MENU_WIDTH}px` }}
      role="dialog"
      aria-label="Annotate move"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="context-menu__header">
        <span className="context-menu__title">
          <span className="move-num">
            {move.color === 'w' ? `${move.moveNumber}.` : `${move.moveNumber}…`}
          </span>
          <MoveNotation san={move.san} size={13} />
        </span>
        <button
          type="button"
          className="icon-btn icon-btn--sm"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={14} />
        </button>
      </div>

      <div className="context-menu__nags">
        {NAG_ORDER.map((code) => {
          const meta = NAG_META[code];
          const active = currentNag === code;
          return (
            <button
              key={code}
              type="button"
              className={[
                'nag-option',
                `nag-option--${meta.className}`,
                active ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              title={`${meta.label} ($${code})`}
              onClick={() => onSetNag(move.id, active ? null : code)}
            >
              {meta.symbol}
            </button>
          );
        })}
        <button
          type="button"
          className="nag-option nag-option--clear"
          title="Clear mark"
          onClick={() => onSetNag(move.id, null)}
          disabled={currentNag === null}
        >
          Clear
        </button>
      </div>

      <div className="context-menu__edit">
        {(
          [
            ['promote', 'Promote variation'],
            ['main', 'Make main line'],
            ['delete', 'Delete move'],
          ] as const
        ).map(([kind, label]) => (
          <button key={kind} type="button" className="nag-option" onClick={() => onEdit(move.id, kind)}>
            {label}
          </button>
        ))}
      </div>

      <div className="context-menu__note">
        <textarea
          rows={3}
          placeholder="Add a comment..."
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              saveNote();
            }
          }}
        />
        <button type="button" className="primary-btn" onClick={saveNote}>
          Save comment
        </button>
      </div>
    </div>
  );
}
