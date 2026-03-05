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

    try {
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
    } catch {
      // CodeMirror may fail in jsdom/test environments
    }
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
        </div>
      </div>

      {/* Editor */}
      <div ref={editorRef} className="flex-1 overflow-hidden" />
    </div>
  );
}
