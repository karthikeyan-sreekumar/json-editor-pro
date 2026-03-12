import { useState, useCallback, lazy, Suspense } from 'react';
import { TabBar } from './components/TabBar';
import { TreeView } from './components/TreeView';

const TextEditor = lazy(() => import('./components/TextEditor'));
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

      {/* Filters (visible on both tabs when filters exist) */}
      <FilterPanel />

      {/* Content */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'text' && (
          <Suspense fallback={
            <div className="flex items-center justify-center h-full text-gray-500">
              Loading editor...
            </div>
          }>
            <TextEditor />
          </Suspense>
        )}
        {activeTab === 'tree' && <TreeView />}
      </main>
    </div>
  );
}

export default App;
