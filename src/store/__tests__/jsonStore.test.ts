import { describe, it, expect, beforeEach } from 'vitest';
import { useJsonStore, applyFilters, EMPTY_FILTER_VALUE } from '../jsonStore';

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

  it('should filter by empty value', () => {
    const data = [
      { name: 'Alice', nickname: 'Ali' },
      { name: 'Bob' },
      { name: 'Charlie', nickname: null },
    ];
    const result = applyFilters(data, { nickname: EMPTY_FILTER_VALUE });
    expect(result).toEqual([
      { name: 'Bob' },
      { name: 'Charlie', nickname: null },
    ]);
  });
});

describe('extractFilters with empty values', () => {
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

  it('should include empty option when field is missing from some items', () => {
    const data = [
      { name: 'Alice', nickname: 'Ali' },
      { name: 'Bob' },
    ];
    const { setRawJson } = useJsonStore.getState();
    setRawJson(JSON.stringify(data));
    const state = useJsonStore.getState();
    expect(state.filters).toHaveProperty('nickname');
    expect(state.filters.nickname.values).toContain(EMPTY_FILTER_VALUE);
    expect(state.filters.nickname.values).toContain('Ali');
  });

  it('should include empty option when field has null values', () => {
    const data = [
      { status: 'active', tag: null },
      { status: 'done', tag: 'urgent' },
    ];
    const { setRawJson } = useJsonStore.getState();
    setRawJson(JSON.stringify(data));
    const state = useJsonStore.getState();
    expect(state.filters.tag.values).toContain(EMPTY_FILTER_VALUE);
    expect(state.filters.tag.values).toContain('urgent');
  });

  it('should not create filter for fields that are only arrays/objects', () => {
    const data = [
      { name: 'A', items: [1, 2] },
      { name: 'B', items: [3, 4] },
    ];
    const { setRawJson } = useJsonStore.getState();
    setRawJson(JSON.stringify(data));
    const state = useJsonStore.getState();
    expect(state.filters).toHaveProperty('name');
    expect(state.filters).not.toHaveProperty('items');
  });
});

describe('updateValue', () => {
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

  it('should update a top-level primitive value', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{"name":"Alice","age":30}');
    useJsonStore.getState().updateValue(['"name"'], 'Bob');
    expect(useJsonStore.getState().parsedJson).toEqual({ name: 'Bob', age: 30 });
  });

  it('should update a nested value', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{"user":{"name":"Alice"}}');
    useJsonStore.getState().updateValue(['"user"', '"name"'], 'Bob');
    expect(useJsonStore.getState().parsedJson).toEqual({ user: { name: 'Bob' } });
  });

  it('should update an array item value', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('[{"id":1},{"id":2}]');
    useJsonStore.getState().updateValue(['1', '"id"'], 99);
    expect(useJsonStore.getState().parsedJson).toEqual([{ id: 1 }, { id: 99 }]);
  });

  it('should sync rawJson after update', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('{"a":1}');
    useJsonStore.getState().updateValue(['"a"'], 2);
    const raw = useJsonStore.getState().rawJson;
    expect(JSON.parse(raw)).toEqual({ a: 2 });
  });

  it('should re-extract filters after update', () => {
    const { setRawJson } = useJsonStore.getState();
    setRawJson('[{"status":"active"},{"status":"inactive"}]');
    useJsonStore.getState().updateValue(['0', '"status"'], 'pending');
    const filters = useJsonStore.getState().filters;
    expect(filters.status.values).toContain('pending');
    expect(filters.status.values).not.toContain('active');
  });
});
