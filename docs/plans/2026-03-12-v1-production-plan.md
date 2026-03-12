# JSON Editor Pro v1.0 Production Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add inline tree editing, file/URL import, JSON download, and production deployment prep (meta tags, lazy loading, Vercel config).

**Architecture:** Extend the existing Zustand store with `updateValue` (path-based mutation) and `loadFromUrl`. Add an `EditableValue` component inside TreeNode for inline editing. Add an `ImportBar` component in the header for file/URL import. Lazy-load the CodeMirror TextEditor to reduce initial bundle from ~613KB to ~100KB.

**Tech Stack:** React 18 + TypeScript, Vite, Tailwind CSS, CodeMirror 6, Zustand, Vitest

---

## Task 1: Store — Add `updateValue` action for tree editing

**Files:**
- Modify: `src/store/jsonStore.ts`
- Modify: `src/store/__tests__/jsonStore.test.ts`

**Step 1: Write the failing tests**

Add to `src/store/__tests__/jsonStore.test.ts`:

```ts
describe('updateValue', () => {
  beforeEach(() => {
    useJsonStore.setState({
      rawJson: '',
      parsedJson: null,
      error: null,
      activeTab: 'text',
      filters: {},
      filterSelections: {},
    });
  });

  it('should update a top-level primitive value', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{"name":"Alice","age":30}');
    useJsonStore.getState().updateValue(['"name"'], 'Bob');
    expect(useJsonStore.getState().parsedJson).toEqual({ name: 'Bob', age: 30 });
  });

  it('should update a nested value', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{"user":{"name":"Alice"}}');
    useJsonStore.getState().updateValue(['"user"', '"name"'], 'Bob');
    expect(useJsonStore.getState().parsedJson).toEqual({ user: { name: 'Bob' } });
  });

  it('should update an array item value', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('[{"id":1},{"id":2}]');
    useJsonStore.getState().updateValue(['1', '"id"'], 99);
    expect(useJsonStore.getState().parsedJson).toEqual([{ id: 1 }, { id: 99 }]);
  });

  it('should sync rawJson after update', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{"a":1}');
    useJsonStore.getState().updateValue(['"a"'], 2);
    const raw = useJsonStore.getState().rawJson;
    expect(JSON.parse(raw)).toEqual({ a: 2 });
  });

  it('should re-extract filters after update', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('[{"status":"active"},{"status":"inactive"}]');
    useJsonStore.getState().updateValue(['0', '"status"'], 'pending');
    const filters = useJsonStore.getState().filters;
    expect(filters.status.values).toContain('pending');
    expect(filters.status.values).not.toContain('active');
  });
});
```

**Step 2: Run tests to verify they fail**

```bash
npx vitest run src/store/__tests__/jsonStore.test.ts
```

Expected: FAIL — `updateValue` is not a function

**Step 3: Implement `updateValue` in the store**

Add `updateValue` to the `JsonStore` interface in `src/store/jsonStore.ts`:

```ts
// Add to JsonStore interface:
updateValue: (path: string[], newValue: unknown) => void;
```

Add the helper function before the store creation:

```ts
function setNestedValue(obj: unknown, path: string[], value: unknown): unknown {
  if (path.length === 0) return value;

  const [head, ...rest] = path;
  // Parse the key: quoted strings are object keys, numbers are array indices
  const key = head.startsWith('"') ? head.slice(1, -1) : Number(head);

  if (Array.isArray(obj)) {
    const newArr = [...obj];
    newArr[key as number] = setNestedValue(newArr[key as number], rest, value);
    return newArr;
  }

  if (typeof obj === 'object' && obj !== null) {
    return { ...(obj as Record<string, unknown>), [key as string]: setNestedValue((obj as Record<string, unknown>)[key as string], rest, value) };
  }

  return obj;
}
```

Add the action to the store:

```ts
updateValue: (path: string[], newValue: unknown) => {
  const { parsedJson } = get();
  if (parsedJson === null) return;
  const updated = setNestedValue(parsedJson, path, newValue);
  const rawJson = JSON.stringify(updated, null, 2);
  const filters = extractFilters(updated);
  set({ parsedJson: updated, rawJson, filters, filterSelections: {} });
},
```

**Step 4: Run tests to verify they pass**

```bash
npx vitest run src/store/__tests__/jsonStore.test.ts
```

Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/store && git commit -m "feat: add updateValue action for path-based tree editing"
```

---

## Task 2: Inline Editing in TreeNode

**Files:**
- Create: `src/components/EditableValue.tsx`
- Modify: `src/components/TreeNode.tsx`
- Create: `src/components/__tests__/EditableValue.test.tsx`

**Step 1: Write the failing tests**

Create `src/components/__tests__/EditableValue.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditableValue } from '../EditableValue';

describe('EditableValue', () => {
  it('renders the display value', () => {
    render(<EditableValue value="hello" onSave={vi.fn()} />);
    expect(screen.getByText(/"hello"/)).toBeInTheDocument();
  });

  it('enters edit mode on click', async () => {
    render(<EditableValue value="hello" onSave={vi.fn()} />);
    const user = userEvent.setup();
    await user.click(screen.getByText(/"hello"/));
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('hello');
  });

  it('saves on Enter with parsed value', async () => {
    const onSave = vi.fn();
    render(<EditableValue value="hello" onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText(/"hello"/));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), 'world{Enter}');
    expect(onSave).toHaveBeenCalledWith('world');
  });

  it('cancels on Escape', async () => {
    const onSave = vi.fn();
    render(<EditableValue value="hello" onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText(/"hello"/));
    await user.type(screen.getByRole('textbox'), 'changed{Escape}');
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/"hello"/)).toBeInTheDocument();
  });

  it('parses true/false as boolean', async () => {
    const onSave = vi.fn();
    render(<EditableValue value={true} onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText('true'));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), 'false{Enter}');
    expect(onSave).toHaveBeenCalledWith(false);
  });

  it('parses numbers as numbers', async () => {
    const onSave = vi.fn();
    render(<EditableValue value={42} onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText('42'));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), '99{Enter}');
    expect(onSave).toHaveBeenCalledWith(99);
  });

  it('parses null as null', async () => {
    const onSave = vi.fn();
    render(<EditableValue value={null} onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText('null'));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), 'null{Enter}');
    expect(onSave).toHaveBeenCalledWith(null);
  });
});
```

**Step 2: Run tests to verify they fail**

```bash
npx vitest run src/components/__tests__/EditableValue.test.tsx
```

Expected: FAIL — module not found

**Step 3: Implement EditableValue**

Create `src/components/EditableValue.tsx`:

```tsx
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

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const startEditing = () => {
    const raw = value === null ? 'null' : typeof value === 'string' ? value : String(value);
    setDraft(raw);
    setEditing(true);
  };

  const save = () => {
    setEditing(false);
    const parsed = parseInput(draft);
    onSave(parsed);
  };

  const cancel = () => {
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
```

**Step 4: Run tests to verify they pass**

```bash
npx vitest run src/components/__tests__/EditableValue.test.tsx
```

Expected: All 7 tests PASS

**Step 5: Wire EditableValue into TreeNode**

Modify `src/components/TreeNode.tsx`:

- Add `onValueChange` callback prop (optional)
- Add `path` prop to track the JSON path
- Replace the primitive value `<span>` with `<EditableValue>` when `onValueChange` is provided
- Pass path down recursively

Updated `TreeNode.tsx`:

```tsx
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
```

**Step 6: Wire onValueChange in TreeView**

Update `src/components/TreeView.tsx`:

```tsx
import { useJsonStore, applyFilters } from '../store/jsonStore';
import { TreeNode } from './TreeNode';

export function TreeView() {
  const { parsedJson, filterSelections, updateValue } = useJsonStore();

  if (parsedJson === null) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <p>Paste JSON in the Text tab to view the tree</p>
      </div>
    );
  }

  const filteredData = applyFilters(parsedJson, filterSelections);

  return (
    <div className="h-full overflow-auto p-4 font-mono text-sm">
      <TreeNode
        keyName={null}
        value={filteredData}
        depth={0}
        defaultExpanded
        onValueChange={updateValue}
      />
    </div>
  );
}
```

**Step 7: Run full test suite**

```bash
npx vitest run
```

Expected: All tests PASS

**Step 8: Commit**

```bash
git add src/components && git commit -m "feat: add inline value editing in tree view"
```

---

## Task 3: File Import (drag-and-drop + file picker)

**Files:**
- Create: `src/components/ImportBar.tsx`
- Create: `src/components/__tests__/ImportBar.test.tsx`
- Modify: `src/App.tsx`

**Step 1: Write the failing tests**

Create `src/components/__tests__/ImportBar.test.tsx`:

```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ImportBar } from '../ImportBar';
import { useJsonStore } from '../../store/jsonStore';

describe('ImportBar', () => {
  beforeEach(() => {
    useJsonStore.setState({
      rawJson: '',
      parsedJson: null,
      error: null,
    });
  });

  it('renders the file input button', () => {
    render(<ImportBar />);
    expect(screen.getByLabelText(/open file/i)).toBeInTheDocument();
  });

  it('renders the URL input', () => {
    render(<ImportBar />);
    expect(screen.getByPlaceholderText(/url/i)).toBeInTheDocument();
  });

  it('loads JSON from file', async () => {
    render(<ImportBar />);
    const user = userEvent.setup();
    const file = new File(['{"test":true}'], 'test.json', { type: 'application/json' });
    const input = screen.getByLabelText(/open file/i);
    await user.upload(input, file);
    // Wait for FileReader
    await new Promise((r) => setTimeout(r, 50));
    expect(useJsonStore.getState().parsedJson).toEqual({ test: true });
  });
});
```

**Step 2: Run tests to verify they fail**

```bash
npx vitest run src/components/__tests__/ImportBar.test.tsx
```

Expected: FAIL

**Step 3: Implement ImportBar**

Create `src/components/ImportBar.tsx`:

```tsx
import { useState, useRef } from 'react';
import { useJsonStore } from '../store/jsonStore';

export function ImportBar() {
  const { setRawJson } = useJsonStore();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRawJson(reader.result as string);
    };
    reader.readAsText(file);
    // Reset so the same file can be re-selected
    e.target.value = '';
  };

  const handleFetchUrl = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setFetchError('');
    try {
      const res = await fetch(url.trim());
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      setRawJson(text);
      setUrl('');
    } catch (err) {
      setFetchError((err as Error).message || 'Failed to fetch');
    } finally {
      setLoading(false);
    }
  };

  const handleUrlKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleFetchUrl();
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <label className="px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 rounded cursor-pointer transition-colors">
        Open File
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.txt"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Open file"
        />
      </label>

      <div className="flex items-center gap-1">
        <input
          type="text"
          value={url}
          onChange={(e) => { setUrl(e.target.value); setFetchError(''); }}
          onKeyDown={handleUrlKeyDown}
          placeholder="Fetch from URL..."
          className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded px-3 py-1.5 w-48 sm:w-64 focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={handleFetchUrl}
          disabled={loading || !url.trim()}
          className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded transition-colors"
        >
          {loading ? '...' : 'Fetch'}
        </button>
      </div>

      {fetchError && (
        <span className="text-red-400 text-xs">{fetchError}</span>
      )}
    </div>
  );
}
```

**Step 4: Run tests**

```bash
npx vitest run src/components/__tests__/ImportBar.test.tsx
```

Expected: All 3 tests PASS

**Step 5: Add drag-and-drop to App.tsx and wire ImportBar into header**

Update `src/App.tsx`:

```tsx
import { useState, useCallback } from 'react';
import { TabBar } from './components/TabBar';
import { TextEditor } from './components/TextEditor';
import { TreeView } from './components/TreeView';
import { FilterPanel } from './components/FilterPanel';
import { ImportBar } from './components/ImportBar';
import { useJsonStore } from './store/jsonStore';

function App() {
  const activeTab = useJsonStore((s) => s.activeTab);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      useJsonStore.getState().setRawJson(reader.result as string);
    };
    reader.readAsText(file);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragging(false);
  }, []);

  return (
    <div
      className="h-screen flex flex-col bg-gray-950 text-gray-100 relative"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      {/* Drag overlay */}
      {dragging && (
        <div className="absolute inset-0 z-50 bg-blue-500/10 border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
          <p className="text-blue-400 text-lg font-medium">Drop JSON file here</p>
        </div>
      )}

      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-800 bg-gray-900 shrink-0 gap-3 flex-wrap">
        <h1 className="text-lg font-bold tracking-tight">JSON Editor Pro</h1>
        <ImportBar />
        {useJsonStore((s) => s.rawJson) && (
          <button
            onClick={() => useJsonStore.getState().setRawJson('')}
            className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
          >
            Clear
          </button>
        )}
      </header>

      {/* Tabs */}
      <TabBar />

      {/* Filters */}
      <FilterPanel />

      {/* Content */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'text' && <TextEditor />}
        {activeTab === 'tree' && <TreeView />}
      </main>
    </div>
  );
}

export default App;
```

**Step 6: Run full test suite**

```bash
npx vitest run
```

Expected: All tests PASS

**Step 7: Commit**

```bash
git add src/components/ImportBar.tsx src/components/__tests__/ImportBar.test.tsx src/App.tsx && git commit -m "feat: add file import (drag-and-drop + picker) and URL fetch"
```

---

## Task 4: Download as JSON File

**Files:**
- Modify: `src/components/TextEditor.tsx`

**Step 1: Write the failing test**

Add to `src/components/__tests__/TextEditor.test.tsx`:

```tsx
it('shows download button when JSON is valid', () => {
  useJsonStore.setState({ parsedJson: { a: 1 }, error: null, rawJson: '{"a":1}' });
  render(<TextEditor />);
  expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/__tests__/TextEditor.test.tsx
```

Expected: FAIL

**Step 3: Add Download button to TextEditor toolbar**

In `src/components/TextEditor.tsx`, add a download handler and button. Add this function inside the component, after the `displayJson` memo:

```tsx
const handleDownload = () => {
  const blob = new Blob([displayJson], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'data.json';
  a.click();
  URL.revokeObjectURL(url);
};
```

Add the Download button after the Copy button in the toolbar:

```tsx
<button
  onClick={handleDownload}
  className="px-3 py-1 text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 rounded transition-colors"
>
  Download
</button>
```

**Step 4: Run tests**

```bash
npx vitest run src/components/__tests__/TextEditor.test.tsx
```

Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/components/TextEditor.tsx src/components/__tests__/TextEditor.test.tsx && git commit -m "feat: add download JSON file button"
```

---

## Task 5: Production Meta Tags and Favicon

**Files:**
- Modify: `index.html`
- Create: `public/favicon.svg`

**Step 1: Create favicon**

Create `public/favicon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="6" fill="#1e293b"/>
  <text x="16" y="23" font-family="monospace" font-size="20" font-weight="bold" fill="#60a5fa" text-anchor="middle">{}</text>
</svg>
```

**Step 2: Update index.html**

Replace `index.html` with:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>JSON Editor Pro — Format, View & Filter JSON</title>
    <meta name="description" content="A fast, developer-friendly JSON editor with syntax highlighting, tree view, inline editing, and dynamic filters. Paste, format, explore, and filter JSON data." />
    <meta property="og:title" content="JSON Editor Pro" />
    <meta property="og:description" content="Format, view, and filter JSON data with syntax highlighting, tree view, and dynamic filters." />
    <meta property="og:type" content="website" />
    <meta name="theme-color" content="#030712" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

**Step 3: Remove old vite.svg**

```bash
rm -f public/vite.svg
```

**Step 4: Verify build**

```bash
npm run build
```

Expected: Build succeeds

**Step 5: Commit**

```bash
git add index.html public/favicon.svg && git rm -f public/vite.svg 2>/dev/null; git commit -m "feat: add production meta tags, favicon, and SEO"
```

---

## Task 6: Lazy-Load CodeMirror for Performance

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/TextEditor.tsx` (no change needed if lazy works at App level)

**Step 1: Lazy-load TextEditor in App.tsx**

Replace the static import:

```tsx
import { TextEditor } from './components/TextEditor';
```

With a lazy import:

```tsx
import { lazy, Suspense } from 'react';
const TextEditor = lazy(() => import('./components/TextEditor').then(m => ({ default: m.TextEditor })));
```

Note: `TextEditor` is a named export, so we need the `.then()` wrapper.

Alternatively, change `TextEditor.tsx` to use a default export:

In `src/components/TextEditor.tsx`, change:
```tsx
export function TextEditor() {
```
to:
```tsx
export default function TextEditor() {
```

Then in `App.tsx`:
```tsx
const TextEditor = lazy(() => import('./components/TextEditor'));
```

Wrap the TextEditor render in Suspense:

```tsx
{activeTab === 'text' && (
  <Suspense fallback={
    <div className="flex items-center justify-center h-full text-gray-500">
      Loading editor...
    </div>
  }>
    <TextEditor />
  </Suspense>
)}
```

**Step 2: Update TextEditor test imports**

If you changed to default export, update `src/components/__tests__/TextEditor.test.tsx`:

```tsx
import TextEditor from '../TextEditor';
```

And `src/components/__tests__/App.test.tsx` — no change needed since App.tsx handles the lazy import internally.

**Step 3: Verify build produces code-split chunks**

```bash
npm run build
```

Expected: Build output shows multiple JS chunks — the CodeMirror chunk should be separate from the main chunk. The main chunk should be significantly smaller than the previous ~613KB.

**Step 4: Run full test suite**

```bash
npx vitest run
```

Expected: All tests PASS

**Step 5: Commit**

```bash
git add -u && git commit -m "perf: lazy-load CodeMirror editor for faster initial load"
```

---

## Task 7: Final Verification and Production Build

**Files:**
- No new files

**Step 1: Run full test suite**

```bash
npx vitest run
```

Expected: All tests PASS

**Step 2: Production build**

```bash
npm run build
```

Expected: Build succeeds with code-split chunks

**Step 3: Preview production build**

```bash
npx serve dist
```

Test full flow:
1. Open in browser
2. Paste JSON → validation, format, copy, download work
3. Switch to Tree → collapsible tree, click values to edit inline
4. Edit a value → text tab syncs
5. Drag-and-drop a .json file → loads
6. Paste a URL → fetches and loads
7. Filters work on both tabs
8. Responsive on mobile viewport
9. Check page title and favicon

**Step 4: Commit (if any fixes needed)**

```bash
git add -u && git commit -m "chore: final production verification"
```

---

## Summary

| Task | Description | Tests |
|------|-------------|-------|
| 1 | Store `updateValue` for path-based tree editing | 5 unit tests |
| 2 | EditableValue component + TreeNode integration | 7 unit tests |
| 3 | ImportBar (file picker + URL fetch) + drag-and-drop | 3 tests |
| 4 | Download as .json file | 1 test |
| 5 | Production meta tags, SEO, favicon | Build check |
| 6 | Lazy-load CodeMirror for code splitting | Build check |
| 7 | Final verification and production build | E2E manual |
