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
