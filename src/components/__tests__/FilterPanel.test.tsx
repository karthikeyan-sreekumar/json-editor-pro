import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterPanel } from '../FilterPanel';
import { useJsonStore } from '../../store/jsonStore';

describe('FilterPanel', () => {
  beforeEach(() => {
    useJsonStore.setState({
      filters: {},
      filterSelections: {},
      parsedJson: null,
      rawJson: '',
    });
  });

  it('does not render when no filters available', () => {
    const { container } = render(<FilterPanel />);
    expect(container.firstChild).toBeNull();
  });

  it('renders filter dropdowns for array data', () => {
    useJsonStore.setState({
      parsedJson: [
        { status: 'active', role: 'admin' },
        { status: 'inactive', role: 'user' },
      ],
      filters: {
        status: { field: 'status', values: ['active', 'inactive'] },
        role: { field: 'role', values: ['admin', 'user'] },
      },
    });
    render(<FilterPanel />);

    expect(screen.getByLabelText(/status/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/role/i)).toBeInTheDocument();
  });

  it('updates store when filter selection changes', async () => {
    useJsonStore.setState({
      parsedJson: [
        { status: 'active' },
        { status: 'inactive' },
      ],
      filters: {
        status: { field: 'status', values: ['active', 'inactive'] },
      },
    });
    render(<FilterPanel />);
    const user = userEvent.setup();

    const select = screen.getByLabelText(/status/i);
    await user.selectOptions(select, 'active');

    expect(useJsonStore.getState().filterSelections.status).toBe('active');
  });

  it('clears all filters when clear button clicked', async () => {
    useJsonStore.setState({
      parsedJson: [{ status: 'active' }, { status: 'inactive' }],
      filters: {
        status: { field: 'status', values: ['active', 'inactive'] },
      },
      filterSelections: { status: 'active' },
    });
    render(<FilterPanel />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /clear/i }));
    expect(useJsonStore.getState().filterSelections).toEqual({});
  });
});
