# JSON Editor Pro - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a single-page dark-themed JSON editor web app with text editing, tree visualization, JSON validation, and dynamic filtering of array data.

**Architecture:** React SPA with two main tabs (Text and Tree). Text tab uses CodeMirror 6 for syntax-highlighted JSON editing with real-time validation. Tree tab renders a recursive collapsible tree. A filter panel auto-generates select dropdowns from array-of-objects data. Zustand manages shared state (raw JSON string, parsed data, filter selections, validation status) across all components.

**Tech Stack:** React 18 + TypeScript, Vite, Tailwind CSS v4, CodeMirror 6 (@codemirror/lang-json), Zustand, Vitest + React Testing Library

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `tailwind.config.ts`, `postcss.config.js`
- Create: `index.html`
- Create: `src/main.tsx`, `src/App.tsx`, `src/index.css`

**Step 1: Scaffold Vite + React + TypeScript project**

```bash
npm create vite@latest . -- --template react-ts
```

**Step 2: Install core dependencies**

```bash
npm install
npm install -D tailwindcss @tailwindcss/vite
npm install zustand
npm install @codemirror/lang-json @codemirror/state @codemirror/view @codemirror/theme-one-dark codemirror
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

**Step 3: Configure Tailwind CSS**

Replace `src/index.css` with:

```css
@import "tailwindcss";
```

Update `vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
```

**Step 4: Configure Vitest**

Add to `vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
```

Create `src/test/setup.ts`:

```ts
import '@testing-library/jest-dom';
```

Add to `tsconfig.app.json` compilerOptions:

```json
"types": ["vitest/globals"]
```

**Step 5: Set up dark theme base in App.tsx**

Replace `src/App.tsx` with:

```tsx
function App() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <h1 className="text-2xl font-bold p-4">JSON Editor Pro</h1>
    </div>
  );
}

export default App;
```

Clean up `src/main.tsx` (remove StrictMode wrapper if causing double-render issues, otherwise keep):

```tsx
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<App />);
```

**Step 6: Verify the app runs**

```bash
npm run dev
```

Expected: Dark page with "JSON Editor Pro" heading at `http://localhost:5173`

**Step 7: Run tests to verify setup**

```bash
npx vitest run
```

Expected: Test suite runs (0 tests, no errors)

**Step 8: Commit**

```bash
git init && git add -A && git commit -m "chore: scaffold vite + react + ts + tailwind + vitest"
```

---

## Task 2: Zustand Store

**Files:**
- Create: `src/store/jsonStore.ts`
- Create: `src/store/__tests__/jsonStore.test.ts`

**Step 1: Write the failing test for store**

```ts
// src/store/__tests__/jsonStore.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useJsonStore } from '../jsonStore';

describe('jsonStore', () => {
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

  it('should have correct initial state', () => {
    const state = useJsonStore.getState();
    expect(state.rawJson).toBe('');
    expect(state.parsedJson).toBeNull();
    expect(state.error).toBeNull();
    expect(state.activeTab).toBe('text');
  });

  it('should parse valid JSON and clear error', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{"name": "test"}');

    const state = useJsonStore.getState();
    expect(state.parsedJson).toEqual({ name: 'test' });
    expect(state.error).toBeNull();
  });

  it('should set error for invalid JSON', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{invalid}');

    const state = useJsonStore.getState();
    expect(state.parsedJson).toBeNull();
    expect(state.error).toBeTruthy();
  });

  it('should switch tabs', () => {
    const { setActiveTab } = useJsonStore.getState();
    setActiveTab('tree');
    expect(useJsonStore.getState().activeTab).toBe('tree');
  });

  it('should format JSON', () => {
    const { setRawJson, formatJson } = useJsonStore.getState();
    setRawJson('{"a":1,"b":2}');
    formatJson();
    expect(useJsonStore.getState().rawJson).toBe('{\n  "a": 1,\n  "b": 2\n}');
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/store/__tests__/jsonStore.test.ts
```

Expected: FAIL - module not found

**Step 3: Implement the store**

```ts
// src/store/jsonStore.ts
import { create } from 'zustand';

type Tab = 'text' | 'tree';

interface FilterOption {
  field: string;
  values: string[];
}

interface JsonStore {
  rawJson: string;
  parsedJson: unknown | null;
  error: string | null;
  activeTab: Tab;
  filters: Record<string, FilterOption>;
  filterSelections: Record<string, string>;

  setRawJson: (json: string) => void;
  setActiveTab: (tab: Tab) => void;
  formatJson: () => void;
  setFilterSelection: (field: string, value: string) => void;
  clearFilters: () => void;
}

function extractFilters(data: unknown): Record<string, FilterOption> {
  if (!Array.isArray(data) || data.length === 0) return {};

  const allObjects = data.every(
    (item) => typeof item === 'object' && item !== null && !Array.isArray(item)
  );
  if (!allObjects) return {};

  const fieldValues: Record<string, Set<string>> = {};

  for (const item of data) {
    for (const [key, value] of Object.entries(item as Record<string, unknown>)) {
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        if (!fieldValues[key]) fieldValues[key] = new Set();
        fieldValues[key].add(String(value));
      }
    }
  }

  const filters: Record<string, FilterOption> = {};
  for (const [field, valuesSet] of Object.entries(fieldValues)) {
    const values = Array.from(valuesSet).sort();
    if (values.length > 1 && values.length <= 50) {
      filters[field] = { field, values };
    }
  }
  return filters;
}

export function applyFilters(
  data: unknown,
  selections: Record<string, string>
): unknown {
  if (!Array.isArray(data)) return data;

  const activeFilters = Object.entries(selections).filter(([, v]) => v !== '');
  if (activeFilters.length === 0) return data;

  return data.filter((item) => {
    if (typeof item !== 'object' || item === null) return true;
    return activeFilters.every(([field, value]) => {
      return String((item as Record<string, unknown>)[field]) === value;
    });
  });
}

export const useJsonStore = create<JsonStore>((set, get) => ({
  rawJson: '',
  parsedJson: null,
  error: null,
  activeTab: 'text',
  filters: {},
  filterSelections: {},

  setRawJson: (json: string) => {
    if (json.trim() === '') {
      set({ rawJson: json, parsedJson: null, error: null, filters: {}, filterSelections: {} });
      return;
    }
    try {
      const parsed = JSON.parse(json);
      const filters = extractFilters(parsed);
      set({ rawJson: json, parsedJson: parsed, error: null, filters, filterSelections: {} });
    } catch (e) {
      set({ rawJson: json, parsedJson: null, error: (e as Error).message, filters: {}, filterSelections: {} });
    }
  },

  setActiveTab: (tab: Tab) => set({ activeTab: tab }),

  formatJson: () => {
    const { parsedJson } = get();
    if (parsedJson !== null) {
      set({ rawJson: JSON.stringify(parsedJson, null, 2) });
    }
  },

  setFilterSelection: (field: string, value: string) => {
    const { filterSelections } = get();
    set({ filterSelections: { ...filterSelections, [field]: value } });
  },

  clearFilters: () => set({ filterSelections: {} }),
}));
```

**Step 4: Run test to verify it passes**

```bash
npx vitest run src/store/__tests__/jsonStore.test.ts
```

Expected: All 5 tests PASS

**Step 5: Write filter tests**

```ts
// Add to src/store/__tests__/jsonStore.test.ts

import { applyFilters } from '../jsonStore';

describe('extractFilters', () => {
  it('should extract filters from array of objects', () => {
    const data = [
      { status: 'active', role: 'admin' },
      { status: 'inactive', role: 'user' },
      { status: 'active', role: 'user' },
    ];
    const { setRawJson } = useJsonStore.getState();
    setRawJson(JSON.stringify(data));

    const state = useJsonStore.getState();
    expect(state.filters).toHaveProperty('status');
    expect(state.filters.status.values).toEqual(['active', 'inactive']);
    expect(state.filters).toHaveProperty('role');
    expect(state.filters.role.values).toEqual(['admin', 'user']);
  });

  it('should not extract filters from non-array JSON', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{"key": "value"}');
    expect(useJsonStore.getState().filters).toEqual({});
  });
});

describe('applyFilters', () => {
  it('should filter data by selection', () => {
    const data = [
      { status: 'active', name: 'Alice' },
      { status: 'inactive', name: 'Bob' },
      { status: 'active', name: 'Charlie' },
    ];
    const result = applyFilters(data, { status: 'active' });
    expect(result).toEqual([
      { status: 'active', name: 'Alice' },
      { status: 'active', name: 'Charlie' },
    ]);
  });

  it('should return all data when no filters active', () => {
    const data = [{ a: 1 }, { a: 2 }];
    expect(applyFilters(data, {})).toEqual(data);
    expect(applyFilters(data, { a: '' })).toEqual(data);
  });
});
```

**Step 6: Run all store tests**

```bash
npx vitest run src/store/__tests__/jsonStore.test.ts
```

Expected: All tests PASS

**Step 7: Commit**

```bash
git add src/store && git commit -m "feat: add zustand store with JSON parsing, filters, and validation"
```

---

## Task 3: Tab Layout Component

**Files:**
- Create: `src/components/TabBar.tsx`
- Create: `src/components/__tests__/TabBar.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/__tests__/TabBar.test.tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TabBar } from '../TabBar';
import { useJsonStore } from '../../store/jsonStore';

describe('TabBar', () => {
  beforeEach(() => {
    useJsonStore.setState({ activeTab: 'text' });
  });

  it('renders both tabs', () => {
    render(<TabBar />);
    expect(screen.getByRole('tab', { name: /text/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /tree/i })).toBeInTheDocument();
  });

  it('highlights active tab', () => {
    render(<TabBar />);
    const textTab = screen.getByRole('tab', { name: /text/i });
    expect(textTab).toHaveAttribute('aria-selected', 'true');
  });

  it('switches tabs on click', async () => {
    render(<TabBar />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /tree/i }));
    expect(useJsonStore.getState().activeTab).toBe('tree');
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/__tests__/TabBar.test.tsx
```

Expected: FAIL - module not found

**Step 3: Implement TabBar**

```tsx
// src/components/TabBar.tsx
import { useJsonStore } from '../store/jsonStore';

const tabs = [
  { id: 'text' as const, label: 'Text' },
  { id: 'tree' as const, label: 'Tree' },
];

export function TabBar() {
  const { activeTab, setActiveTab } = useJsonStore();

  return (
    <div className="flex border-b border-gray-800" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={`px-6 py-3 text-sm font-medium transition-colors ${
            activeTab === tab.id
              ? 'text-blue-400 border-b-2 border-blue-400 bg-gray-900'
              : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
```

**Step 4: Run test to verify it passes**

```bash
npx vitest run src/components/__tests__/TabBar.test.tsx
```

Expected: All 3 tests PASS

**Step 5: Commit**

```bash
git add src/components && git commit -m "feat: add TabBar component with text/tree tabs"
```

---

## Task 4: Text Editor with CodeMirror

**Files:**
- Create: `src/components/TextEditor.tsx`
- Create: `src/components/__tests__/TextEditor.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/__tests__/TextEditor.test.tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TextEditor } from '../TextEditor';
import { useJsonStore } from '../../store/jsonStore';

describe('TextEditor', () => {
  beforeEach(() => {
    useJsonStore.setState({
      rawJson: '',
      parsedJson: null,
      error: null,
    });
  });

  it('renders the editor container', () => {
    render(<TextEditor />);
    expect(screen.getByTestId('text-editor')).toBeInTheDocument();
  });

  it('shows validation error message', () => {
    useJsonStore.setState({ error: 'Unexpected token' });
    render(<TextEditor />);
    expect(screen.getByRole('alert')).toHaveTextContent(/unexpected token/i);
  });

  it('shows valid badge when JSON is valid', () => {
    useJsonStore.setState({ parsedJson: { a: 1 }, error: null, rawJson: '{"a":1}' });
    render(<TextEditor />);
    expect(screen.getByText(/valid json/i)).toBeInTheDocument();
  });

  it('shows format button when JSON is valid', () => {
    useJsonStore.setState({ parsedJson: { a: 1 }, error: null, rawJson: '{"a":1}' });
    render(<TextEditor />);
    expect(screen.getByRole('button', { name: /format/i })).toBeInTheDocument();
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/__tests__/TextEditor.test.tsx
```

Expected: FAIL

**Step 3: Implement TextEditor**

```tsx
// src/components/TextEditor.tsx
import { useEffect, useRef } from 'react';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { json } from '@codemirror/lang-json';
import { oneDark } from '@codemirror/theme-one-dark';
import { basicSetup } from 'codemirror';
import { defaultKeymap } from '@codemirror/commands';
import { useJsonStore } from '../store/jsonStore';

export function TextEditor() {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const { rawJson, error, parsedJson, setRawJson, formatJson } = useJsonStore();

  useEffect(() => {
    if (!editorRef.current) return;

    const state = EditorState.create({
      doc: rawJson,
      extensions: [
        basicSetup,
        json(),
        oneDark,
        keymap.of(defaultKeymap),
        placeholder('Paste your JSON here...'),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            setRawJson(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          '&': { height: '100%', fontSize: '14px' },
          '.cm-scroller': { overflow: 'auto' },
          '.cm-content': { fontFamily: "'JetBrains Mono', 'Fira Code', monospace" },
        }),
      ],
    });

    const view = new EditorView({ state, parent: editorRef.current });
    viewRef.current = view;

    return () => view.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external state changes (e.g., format) back to CodeMirror
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== rawJson) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: rawJson },
      });
    }
  }, [rawJson]);

  const hasContent = rawJson.trim().length > 0;

  return (
    <div data-testid="text-editor" className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800 bg-gray-900">
        <div className="flex items-center gap-2">
          {hasContent && error && (
            <span role="alert" className="text-red-400 text-sm">
              {error}
            </span>
          )}
          {hasContent && !error && parsedJson !== null && (
            <span className="text-green-400 text-sm">Valid JSON</span>
          )}
        </div>
        <div className="flex gap-2">
          {parsedJson !== null && (
            <button
              onClick={formatJson}
              className="px-3 py-1 text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 rounded transition-colors"
            >
              Format
            </button>
          )}
        </div>
      </div>

      {/* Editor */}
      <div ref={editorRef} className="flex-1 overflow-hidden" />
    </div>
  );
}
```

**Step 4: Run test to verify it passes**

```bash
npx vitest run src/components/__tests__/TextEditor.test.tsx
```

Expected: All 4 tests PASS (CodeMirror may need mocking in jsdom - if so, mock `@codemirror/view` EditorView as a no-op div)

If CodeMirror doesn't render in jsdom, add a mock at `src/test/codemirror-mock.ts` and reference in setup. The tests focus on the toolbar/validation UI which renders regardless.

**Step 5: Commit**

```bash
git add src/components/TextEditor.tsx src/components/__tests__/TextEditor.test.tsx && git commit -m "feat: add CodeMirror-based text editor with JSON validation"
```

---

## Task 5: Tree View Component

**Files:**
- Create: `src/components/TreeView.tsx`
- Create: `src/components/TreeNode.tsx`
- Create: `src/components/__tests__/TreeView.test.tsx`

**Step 1: Write the failing tests**

```tsx
// src/components/__tests__/TreeView.test.tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TreeView } from '../TreeView';
import { useJsonStore } from '../../store/jsonStore';

describe('TreeView', () => {
  beforeEach(() => {
    useJsonStore.setState({
      rawJson: '',
      parsedJson: null,
      error: null,
      filters: {},
      filterSelections: {},
    });
  });

  it('shows empty state when no JSON', () => {
    render(<TreeView />);
    expect(screen.getByText(/paste json/i)).toBeInTheDocument();
  });

  it('renders object keys', () => {
    useJsonStore.setState({
      parsedJson: { name: 'Alice', age: 30 },
      rawJson: '{"name":"Alice","age":30}',
    });
    render(<TreeView />);
    expect(screen.getByText(/"name"/)).toBeInTheDocument();
    expect(screen.getByText(/"Alice"/)).toBeInTheDocument();
  });

  it('renders array items', () => {
    useJsonStore.setState({
      parsedJson: [1, 2, 3],
      rawJson: '[1,2,3]',
    });
    render(<TreeView />);
    expect(screen.getByText(/0/)).toBeInTheDocument();
    expect(screen.getByText(/1/)).toBeInTheDocument();
  });

  it('collapses and expands nodes', async () => {
    useJsonStore.setState({
      parsedJson: { user: { name: 'Alice' } },
      rawJson: '{"user":{"name":"Alice"}}',
    });
    render(<TreeView />);
    const user = userEvent.setup();

    // "user" node should show its children initially (expanded by default)
    expect(screen.getByText(/"name"/)).toBeInTheDocument();

    // Click to collapse
    const toggleBtn = screen.getAllByRole('button')[0];
    await user.click(toggleBtn);

    // Children should be hidden
    expect(screen.queryByText(/"Alice"/)).not.toBeInTheDocument();
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/__tests__/TreeView.test.tsx
```

Expected: FAIL

**Step 3: Implement TreeNode (recursive component)**

```tsx
// src/components/TreeNode.tsx
import { useState } from 'react';

interface TreeNodeProps {
  keyName: string | number | null;
  value: unknown;
  depth: number;
  defaultExpanded?: boolean;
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

export function TreeNode({ keyName, value, depth, defaultExpanded = true }: TreeNodeProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const indent = depth * 20;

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
        <span className={getValueColor(value)}>{renderPrimitive(value)}</span>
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
          {entries.map(([key, val]) => (
            <TreeNode
              key={String(key)}
              keyName={key}
              value={val}
              depth={depth + 1}
              defaultExpanded={depth < 1}
            />
          ))}
          <div className="text-gray-500 py-0.5" style={{ paddingLeft: indent + 20 }}>
            {bracketClose}
          </div>
        </>
      )}
    </div>
  );
}
```

**Step 4: Implement TreeView**

```tsx
// src/components/TreeView.tsx
import { useJsonStore, applyFilters } from '../store/jsonStore';
import { TreeNode } from './TreeNode';

export function TreeView() {
  const { parsedJson, filterSelections } = useJsonStore();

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
      <TreeNode keyName={null} value={filteredData} depth={0} defaultExpanded />
    </div>
  );
}
```

**Step 5: Run tests to verify they pass**

```bash
npx vitest run src/components/__tests__/TreeView.test.tsx
```

Expected: All 4 tests PASS

**Step 6: Commit**

```bash
git add src/components/TreeNode.tsx src/components/TreeView.tsx src/components/__tests__/TreeView.test.tsx && git commit -m "feat: add collapsible tree view with color-coded values"
```

---

## Task 6: Filter Panel Component

**Files:**
- Create: `src/components/FilterPanel.tsx`
- Create: `src/components/__tests__/FilterPanel.test.tsx`

**Step 1: Write the failing tests**

```tsx
// src/components/__tests__/FilterPanel.test.tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterPanel } from '../FilterPanel';
import { useJsonStore } from '../../store/jsonStore';

describe('FilterPanel', () => {
  beforeEach(() => {
    useJsonStore.setState({
      filters: {},
      filterSelections: {},
      parsedJson: null,
      rawJson: '',
    });
  });

  it('does not render when no filters available', () => {
    const { container } = render(<FilterPanel />);
    expect(container.firstChild).toBeNull();
  });

  it('renders filter dropdowns for array data', () => {
    useJsonStore.setState({
      parsedJson: [
        { status: 'active', role: 'admin' },
        { status: 'inactive', role: 'user' },
      ],
      filters: {
        status: { field: 'status', values: ['active', 'inactive'] },
        role: { field: 'role', values: ['admin', 'user'] },
      },
    });
    render(<FilterPanel />);

    expect(screen.getByLabelText(/status/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/role/i)).toBeInTheDocument();
  });

  it('updates store when filter selection changes', async () => {
    useJsonStore.setState({
      parsedJson: [
        { status: 'active' },
        { status: 'inactive' },
      ],
      filters: {
        status: { field: 'status', values: ['active', 'inactive'] },
      },
    });
    render(<FilterPanel />);
    const user = userEvent.setup();

    const select = screen.getByLabelText(/status/i);
    await user.selectOptions(select, 'active');

    expect(useJsonStore.getState().filterSelections.status).toBe('active');
  });

  it('clears all filters when clear button clicked', async () => {
    useJsonStore.setState({
      parsedJson: [{ status: 'active' }, { status: 'inactive' }],
      filters: {
        status: { field: 'status', values: ['active', 'inactive'] },
      },
      filterSelections: { status: 'active' },
    });
    render(<FilterPanel />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /clear/i }));
    expect(useJsonStore.getState().filterSelections).toEqual({});
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/__tests__/FilterPanel.test.tsx
```

Expected: FAIL

**Step 3: Implement FilterPanel**

```tsx
// src/components/FilterPanel.tsx
import { useJsonStore } from '../store/jsonStore';

export function FilterPanel() {
  const { filters, filterSelections, setFilterSelection, clearFilters } = useJsonStore();

  const filterEntries = Object.entries(filters);
  if (filterEntries.length === 0) return null;

  const hasActiveFilters = Object.values(filterSelections).some((v) => v !== '');

  return (
    <div className="border-b border-gray-800 bg-gray-900/50 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-300">Filters</h3>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-xs text-gray-400 hover:text-gray-200 transition-colors"
          >
            Clear all
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        {filterEntries.map(([field, option]) => (
          <div key={field} className="flex flex-col gap-1">
            <label htmlFor={`filter-${field}`} className="text-xs text-gray-400 capitalize">
              {field}
            </label>
            <select
              id={`filter-${field}`}
              value={filterSelections[field] || ''}
              onChange={(e) => setFilterSelection(field, e.target.value)}
              className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded px-3 py-1.5 focus:outline-none focus:border-blue-500 min-w-[140px]"
            >
              <option value="">All</option>
              {option.values.map((val) => (
                <option key={val} value={val}>
                  {val}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}
```

**Step 4: Run tests to verify they pass**

```bash
npx vitest run src/components/__tests__/FilterPanel.test.tsx
```

Expected: All 4 tests PASS

**Step 5: Commit**

```bash
git add src/components/FilterPanel.tsx src/components/__tests__/FilterPanel.test.tsx && git commit -m "feat: add dynamic filter panel with select dropdowns"
```

---

## Task 7: App Layout Assembly

**Files:**
- Modify: `src/App.tsx`
- Create: `src/components/__tests__/App.test.tsx`

**Step 1: Write the failing integration test**

```tsx
// src/components/__tests__/App.test.tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { useJsonStore } from '../../store/jsonStore';

describe('App', () => {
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

  it('renders the header and tabs', () => {
    render(<App />);
    expect(screen.getByText('JSON Editor Pro')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /text/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /tree/i })).toBeInTheDocument();
  });

  it('shows text editor by default', () => {
    render(<App />);
    expect(screen.getByTestId('text-editor')).toBeInTheDocument();
  });

  it('switches to tree view', async () => {
    render(<App />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /tree/i }));
    expect(screen.getByText(/paste json/i)).toBeInTheDocument();
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/__tests__/App.test.tsx
```

Expected: FAIL

**Step 3: Assemble App.tsx**

```tsx
// src/App.tsx
import { TabBar } from './components/TabBar';
import { TextEditor } from './components/TextEditor';
import { TreeView } from './components/TreeView';
import { FilterPanel } from './components/FilterPanel';
import { useJsonStore } from './store/jsonStore';

function App() {
  const activeTab = useJsonStore((s) => s.activeTab);

  return (
    <div className="h-screen flex flex-col bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-800 bg-gray-900 shrink-0">
        <h1 className="text-lg font-bold tracking-tight">JSON Editor Pro</h1>
      </header>

      {/* Tabs */}
      <TabBar />

      {/* Filters (visible on both tabs when filters exist) */}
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

**Step 4: Run tests**

```bash
npx vitest run src/components/__tests__/App.test.tsx
```

Expected: All 3 tests PASS

**Step 5: Run full test suite**

```bash
npx vitest run
```

Expected: All tests PASS

**Step 6: Verify in browser**

```bash
npm run dev
```

Expected: Full app visible with header, tabs, text editor, tree view switching. Pasting JSON shows validation, formatting, tree, and filters for array data.

**Step 7: Commit**

```bash
git add src/App.tsx src/components/__tests__/App.test.tsx && git commit -m "feat: assemble app layout with all components"
```

---

## Task 8: Responsive Design and Mobile Polish

**Files:**
- Modify: `src/components/FilterPanel.tsx`
- Modify: `src/components/TreeNode.tsx`
- Modify: `src/App.tsx`
- Modify: `index.html`

**Step 1: Add viewport meta tag to index.html**

Ensure `index.html` `<head>` contains:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
```

(Vite template includes this by default, verify it's there.)

**Step 2: Make FilterPanel wrap on mobile**

The `flex flex-wrap gap-3` on FilterPanel already handles wrapping. Update the select min-width for mobile:

```tsx
// In FilterPanel.tsx, update select className:
className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded px-3 py-1.5 focus:outline-none focus:border-blue-500 w-full sm:min-w-[140px] sm:w-auto"
```

And wrap the filter item div:

```tsx
<div key={field} className="flex flex-col gap-1 w-full sm:w-auto">
```

**Step 3: Adjust TreeNode for mobile readability**

Reduce indent on small screens by changing indent calculation:

```tsx
// In TreeNode.tsx, update indent:
const indent = depth * 16; // was 20, tighter on mobile
```

**Step 4: Add touch-friendly sizing to tab buttons**

In `TabBar.tsx`, ensure buttons have adequate touch target:

```tsx
className={`px-6 py-3 text-sm font-medium transition-colors min-h-[44px] ${...}`}
```

**Step 5: Test on browser responsive mode**

```bash
npm run dev
```

Open Chrome DevTools, toggle device toolbar, test at 375px (iPhone SE), 768px (iPad), 1024px+ (desktop).

Expected:
- Filters stack vertically on mobile, wrap on tablet
- Tree view scrolls horizontally if needed
- Tab buttons are easy to tap
- Editor fills available space

**Step 6: Commit**

```bash
git add -u && git commit -m "feat: add responsive design for mobile and tablet"
```

---

## Task 9: Final Polish and Edge Cases

**Files:**
- Modify: `src/store/jsonStore.ts`
- Modify: `src/components/TextEditor.tsx`
- Modify: `src/App.tsx`

**Step 1: Write edge case tests**

```ts
// Add to src/store/__tests__/jsonStore.test.ts

it('should handle empty string input', () => {
  const { setRawJson } = useJsonStore.getState();
  setRawJson('');
  const state = useJsonStore.getState();
  expect(state.parsedJson).toBeNull();
  expect(state.error).toBeNull();
});

it('should handle deeply nested JSON', () => {
  const deep = { a: { b: { c: { d: { e: 'deep' } } } } };
  const { setRawJson } = useJsonStore.getState();
  setRawJson(JSON.stringify(deep));
  expect(useJsonStore.getState().parsedJson).toEqual(deep);
});

it('should handle large arrays for filter extraction', () => {
  const data = Array.from({ length: 100 }, (_, i) => ({
    id: i,
    status: i % 2 === 0 ? 'even' : 'odd',
  }));
  const { setRawJson } = useJsonStore.getState();
  setRawJson(JSON.stringify(data));
  const state = useJsonStore.getState();
  expect(state.filters).toHaveProperty('status');
  // id has 100 unique values (>50), so should NOT be a filter
  expect(state.filters).not.toHaveProperty('id');
});
```

**Step 2: Run tests**

```bash
npx vitest run
```

Expected: All tests PASS

**Step 3: Add a "Copy" button to the TextEditor toolbar**

In `TextEditor.tsx`, add next to the Format button:

```tsx
{parsedJson !== null && (
  <>
    <button
      onClick={formatJson}
      className="px-3 py-1 text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 rounded transition-colors"
    >
      Format
    </button>
    <button
      onClick={() => navigator.clipboard.writeText(rawJson)}
      className="px-3 py-1 text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 rounded transition-colors"
    >
      Copy
    </button>
  </>
)}
```

**Step 4: Add a "Clear" button in the header**

In `App.tsx`, add a clear button in the header:

```tsx
<header className="flex items-center justify-between px-4 py-3 border-b border-gray-800 bg-gray-900 shrink-0">
  <h1 className="text-lg font-bold tracking-tight">JSON Editor Pro</h1>
  {useJsonStore((s) => s.rawJson) && (
    <button
      onClick={() => useJsonStore.getState().setRawJson('')}
      className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
    >
      Clear
    </button>
  )}
</header>
```

**Step 5: Run full test suite**

```bash
npx vitest run
```

Expected: All tests PASS

**Step 6: Final browser verification**

```bash
npm run dev
```

Test the full flow:
1. Paste `[{"name":"Alice","status":"active","role":"admin"},{"name":"Bob","status":"inactive","role":"user"},{"name":"Charlie","status":"active","role":"user"}]`
2. See "Valid JSON" badge
3. Click Format - JSON indents
4. Click Tree tab - see collapsible tree
5. See filter dropdowns for status and role
6. Select status=active - tree shows only Alice and Charlie
7. Clear filters - all items return
8. Click Clear in header - resets everything

**Step 7: Build for production**

```bash
npm run build && npx serve dist
```

Expected: Production build succeeds, app works at served URL

**Step 8: Commit**

```bash
git add -u && git commit -m "feat: add copy/clear buttons, edge case handling, and final polish"
```

---

## Summary

| Task | Description | Tests |
|------|-------------|-------|
| 1 | Project scaffolding (Vite + React + TS + Tailwind + Vitest) | Setup verification |
| 2 | Zustand store with JSON parsing, validation, and filter logic | 10 unit tests |
| 3 | TabBar component | 3 tests |
| 4 | CodeMirror text editor with validation UI | 4 tests |
| 5 | Recursive collapsible tree view | 4 tests |
| 6 | Dynamic filter panel | 4 tests |
| 7 | App layout assembly | 3 integration tests |
| 8 | Responsive design for mobile/tablet | Manual testing |
| 9 | Edge cases, copy/clear, final polish | 3+ edge case tests |
