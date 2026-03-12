import { useState } from 'react';
import { EditableValue } from './EditableValue';

interface TreeNodeProps {
  keyName: string | number | null;
  value: unknown;
  depth: number;
  defaultExpanded?: boolean;
  path?: string[];
  onValueChange?: (path: string[], newValue: unknown) => void;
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

export function TreeNode({ keyName, value, depth, defaultExpanded = true, path = [], onValueChange }: TreeNodeProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const indent = depth * 16;

  const isObject = typeof value === 'object' && value !== null;
  const isArray = Array.isArray(value);
  const entries = isObject
    ? isArray
      ? value.map((v, i) => [i, v] as [number, unknown])
      : Object.entries(value as Record<string, unknown>)
    : [];

  const bracketOpen = isArray ? '[' : '{';
  const bracketClose = isArray ? ']' : '}';
  const itemCount = entries.length;

  if (!isObject) {
    return (
      <div className="flex items-baseline py-0.5" style={{ paddingLeft: indent }}>
        {keyName !== null && (
          <span className="text-blue-300">&quot;{keyName}&quot;: </span>
        )}
        {onValueChange ? (
          <EditableValue
            value={value}
            onSave={(newValue) => onValueChange(path, newValue)}
          />
        ) : (
          <span className={getValueColor(value)}>{renderPrimitive(value)}</span>
        )}
      </div>
    );
  }

  return (
    <div>
      <div
        className="flex items-baseline py-0.5 hover:bg-gray-800/50 cursor-pointer"
        style={{ paddingLeft: indent }}
      >
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-5 text-gray-500 hover:text-gray-300 text-xs flex-shrink-0"
        >
          {expanded ? '▼' : '▶'}
        </button>
        {keyName !== null && (
          <span className="text-blue-300">&quot;{keyName}&quot;: </span>
        )}
        <span className="text-gray-500">
          {bracketOpen}
          {!expanded && ` ... ${itemCount} items ${bracketClose}`}
        </span>
      </div>
      {expanded && (
        <>
          {entries.map(([key, val]) => {
            const childPath = [...path, typeof key === 'number' ? String(key) : `"${key}"`];
            return (
              <TreeNode
                key={String(key)}
                keyName={key}
                value={val}
                depth={depth + 1}
                defaultExpanded={depth < 1}
                path={childPath}
                onValueChange={onValueChange}
              />
            );
          })}
          <div className="text-gray-500 py-0.5" style={{ paddingLeft: indent + 16 }}>
            {bracketClose}
          </div>
        </>
      )}
    </div>
  );
}
