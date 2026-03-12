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
  updateValue: (path: string[], newValue: unknown) => void;
}

export const EMPTY_FILTER_VALUE = '(__empty__)';

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

function isPrimitive(value: unknown): boolean {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}

function extractFilters(data: unknown): Record<string, FilterOption> {
  if (!Array.isArray(data) || data.length === 0) return {};

  const allObjects = data.every(
    (item) => typeof item === 'object' && item !== null && !Array.isArray(item)
  );
  if (!allObjects) return {};

  // Collect all keys across all objects
  const allKeys = new Set<string>();
  for (const item of data) {
    for (const key of Object.keys(item as Record<string, unknown>)) {
      allKeys.add(key);
    }
  }

  const filters: Record<string, FilterOption> = {};

  for (const key of allKeys) {
    const nonEmptyValues = new Set<string>();
    let hasEmpty = false;
    let hasNonPrimitive = false;

    for (const item of data) {
      const obj = item as Record<string, unknown>;
      const value = obj[key];

      if (isEmpty(value)) {
        hasEmpty = true;
      } else if (isPrimitive(value)) {
        nonEmptyValues.add(String(value));
      } else {
        // arrays, objects — not filterable
        hasNonPrimitive = true;
      }
    }

    // Also check items that don't have this key at all
    for (const item of data) {
      if (!(key in (item as Record<string, unknown>))) {
        hasEmpty = true;
      }
    }

    // Skip fields that are only arrays/objects (not filterable)
    if (nonEmptyValues.size === 0 && !hasEmpty) continue;
    // Skip fields where every item has a non-primitive value
    if (nonEmptyValues.size === 0 && hasNonPrimitive) continue;

    const values = Array.from(nonEmptyValues).sort((a, b) => {
      const numA = Number(a);
      const numB = Number(b);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });

    if (hasEmpty) {
      values.push(EMPTY_FILTER_VALUE);
    }

    if (values.length >= 1) {
      filters[key] = { field: key, values };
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
    const obj = item as Record<string, unknown>;
    return activeFilters.every(([field, value]) => {
      if (value === EMPTY_FILTER_VALUE) {
        return isEmpty(obj[field]) || !(field in obj);
      }
      return String(obj[field]) === value;
    });
  });
}

function setNestedValue(obj: unknown, path: string[], value: unknown): unknown {
  if (path.length === 0) return value;
  const [head, ...rest] = path;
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

  updateValue: (path: string[], newValue: unknown) => {
    const { parsedJson } = get();
    if (parsedJson === null) return;
    const updated = setNestedValue(parsedJson, path, newValue);
    const rawJson = JSON.stringify(updated, null, 2);
    const filters = extractFilters(updated);
    set({ parsedJson: updated, rawJson, filters, filterSelections: {} });
  },
}));
