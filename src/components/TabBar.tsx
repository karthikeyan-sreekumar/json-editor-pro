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
          className={`px-6 py-3 text-sm font-medium transition-colors min-h-[44px] ${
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
