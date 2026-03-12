import { useState, useRef, useEffect } from 'react';

interface EditableValueProps {
  value: unknown;
  onSave: (newValue: unknown) => void;
}

function getValueColor(value: unknown): string {
  if (typeof value === 'string') return 'text-green-400';
  if (typeof value === 'number') return 'text-orange-400';
  if (typeof value === 'boolean') return 'text-purple-400';
  if (value === null) return 'text-red-400';
  return 'text-gray-300';
}

function renderPrimitive(value: unknown): string {
  if (typeof value === 'string') return `"${value}"`;
  if (value === null) return 'null';
  return String(value);
}

function parseInput(input: string): unknown {
  const trimmed = input.trim();
  if (trimmed === 'null') return null;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed !== '' && !isNaN(Number(trimmed))) return Number(trimmed);
  return input;
}

export function EditableValue({ value, onSave }: EditableValueProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const startEditing = () => {
    cancelledRef.current = false;
    const raw = value === null ? 'null' : typeof value === 'string' ? value : String(value);
    setDraft(raw);
    setEditing(true);
  };

  const save = () => {
    if (cancelledRef.current) return;
    setEditing(false);
    const parsed = parseInput(draft);
    onSave(parsed);
  };

  const cancel = () => {
    cancelledRef.current = true;
    setEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      save();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={save}
        className="bg-gray-800 border border-blue-500 text-gray-100 text-sm px-1 py-0 rounded outline-none font-mono min-w-[60px]"
        style={{ width: `${Math.max(draft.length, 4)}ch` }}
      />
    );
  }

  return (
    <span
      onClick={startEditing}
      className={`${getValueColor(value)} cursor-pointer hover:ring-1 hover:ring-blue-500/50 rounded px-0.5`}
      title="Click to edit"
    >
      {renderPrimitive(value)}
    </span>
  );
}
