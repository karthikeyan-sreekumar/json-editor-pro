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
        {activeTab === 'text' && <TextEditor />}
        {activeTab === 'tree' && <TreeView />}
      </main>
    </div>
  );
}

export default App;
