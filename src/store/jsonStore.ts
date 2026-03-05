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
    const values = Array.from(valuesSet).sort((a, b) => {
      const numA = Number(a);
      const numB = Number(b);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });
    if (values.length >= 1) {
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
