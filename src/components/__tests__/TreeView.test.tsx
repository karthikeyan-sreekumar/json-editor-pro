import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TreeView } from '../TreeView';
import { useJsonStore } from '../../store/jsonStore';

describe('TreeView', () => {
  beforeEach(() => {
    useJsonStore.setState({
      rawJson: '',
      parsedJson: null,
      error: null,
      filters: {},
      filterSelections: {},
    });
  });

  it('shows empty state when no JSON', () => {
    render(<TreeView />);
    expect(screen.getByText(/paste json/i)).toBeInTheDocument();
  });

  it('renders object keys', () => {
    useJsonStore.setState({
      parsedJson: { name: 'Alice', age: 30 },
      rawJson: '{"name":"Alice","age":30}',
    });
    render(<TreeView />);
    expect(screen.getByText(/"name"/)).toBeInTheDocument();
    expect(screen.getByText(/"Alice"/)).toBeInTheDocument();
  });

  it('renders array items', () => {
    useJsonStore.setState({
      parsedJson: [1, 2, 3],
      rawJson: '[1,2,3]',
    });
    render(<TreeView />);
    // Array indices are rendered as keys
    expect(screen.getByText(/"0"/)).toBeInTheDocument();
    // Use getAllByText since "1" appears as both an index key and a value
    expect(screen.getAllByText(/1/).length).toBeGreaterThanOrEqual(1);
  });

  it('collapses and expands nodes', async () => {
    useJsonStore.setState({
      parsedJson: { user: { name: 'Alice' } },
      rawJson: '{"user":{"name":"Alice"}}',
    });
    render(<TreeView />);
    const user = userEvent.setup();

    // "user" node should show its children initially (expanded by default)
    expect(screen.getByText(/"name"/)).toBeInTheDocument();

    // Click to collapse - find the first collapse button
    const toggleBtn = screen.getAllByRole('button')[0];
    await user.click(toggleBtn);

    // Children should be hidden
    expect(screen.queryByText(/"Alice"/)).not.toBeInTheDocument();
  });
});
