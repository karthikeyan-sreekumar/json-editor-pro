import { describe, it, expect, beforeEach } from 'vitest';
import { useJsonStore, applyFilters } from '../jsonStore';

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
    expect(state.filters).toHaveProperty('id');
  });

  it('should extract filters for all primitive fields including single-value', () => {
    const data = [
      { hasLoops: true, hasRework: false, caseCount: 31 },
      { hasLoops: false, hasRework: false, caseCount: 3 },
    ];
    const { setRawJson } = useJsonStore.getState();
    setRawJson(JSON.stringify(data));
    const state = useJsonStore.getState();
    expect(state.filters).toHaveProperty('hasLoops');
    expect(state.filters).toHaveProperty('hasRework');
    expect(state.filters).toHaveProperty('caseCount');
    expect(state.filters.caseCount.values).toEqual(['3', '31']);
  });
});

describe('extractFilters', () => {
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
