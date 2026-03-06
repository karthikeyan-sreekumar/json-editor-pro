import { useJsonStore, EMPTY_FILTER_VALUE } from '../store/jsonStore';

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
          <div key={field} className="flex flex-col gap-1 w-full sm:w-auto">
            <label htmlFor={`filter-${field}`} className="text-xs text-gray-400 capitalize">
              {field}
            </label>
            <select
              id={`filter-${field}`}
              value={filterSelections[field] || ''}
              onChange={(e) => setFilterSelection(field, e.target.value)}
              className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded px-3 py-1.5 focus:outline-none focus:border-blue-500 w-full sm:min-w-[140px] sm:w-auto"
            >
              <option value="">All</option>
              {option.values.map((val) => (
                <option key={val} value={val}>
                  {val === EMPTY_FILTER_VALUE ? '(empty)' : val}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}
