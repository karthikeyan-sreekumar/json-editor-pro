import { useEffect, useMemo, useRef } from 'react';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { json } from '@codemirror/lang-json';
import { oneDark } from '@codemirror/theme-one-dark';
import { basicSetup } from 'codemirror';
import { defaultKeymap } from '@codemirror/commands';
import { useJsonStore, applyFilters } from '../store/jsonStore';

export default function TextEditor() {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const isFilteredRef = useRef(false);
  const { rawJson, error, parsedJson, filterSelections, setRawJson, formatJson } = useJsonStore();

  const hasActiveFilters = Object.values(filterSelections).some((v) => v !== '');

  const displayJson = useMemo(() => {
    if (!hasActiveFilters || parsedJson === null) return rawJson;
    const filtered = applyFilters(parsedJson, filterSelections);
    return JSON.stringify(filtered, null, 2);
  }, [rawJson, parsedJson, filterSelections, hasActiveFilters]);

  const handleDownload = () => {
    const blob = new Blob([displayJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (!editorRef.current) return;

    try {
      const state = EditorState.create({
        doc: displayJson,
        extensions: [
          basicSetup,
          json(),
          oneDark,
          keymap.of(defaultKeymap),
          placeholder('Paste your JSON here...'),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !isFilteredRef.current) {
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
    } catch {
      // CodeMirror may fail in jsdom/test environments
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync display content to CodeMirror
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== displayJson) {
      isFilteredRef.current = hasActiveFilters;
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: displayJson },
      });
      isFilteredRef.current = false;
    }
  }, [displayJson, hasActiveFilters]);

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
          {hasActiveFilters && (
            <span className="text-blue-400 text-sm ml-1">(filtered)</span>
          )}
        </div>
        <div className="flex gap-2">
          {parsedJson !== null && (
            <>
              <button
                onClick={formatJson}
                className="px-3 py-1 text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 rounded transition-colors"
              >
                Format
              </button>
              <button
                onClick={() => navigator.clipboard.writeText(displayJson)}
                className="px-3 py-1 text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 rounded transition-colors"
              >
                Copy
              </button>
              <button
                onClick={handleDownload}
                className="px-3 py-1 text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 rounded transition-colors"
              >
                Download
              </button>
            </>
          )}
        </div>
      </div>

      {/* Editor */}
      <div ref={editorRef} className="flex-1 overflow-hidden" />
    </div>
  );
}
