import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TabBar } from '../TabBar';
import { useJsonStore } from '../../store/jsonStore';

describe('TabBar', () => {
  beforeEach(() => {
    useJsonStore.setState({ activeTab: 'text' });
  });

  it('renders both tabs', () => {
    render(<TabBar />);
    expect(screen.getByRole('tab', { name: /text/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /tree/i })).toBeInTheDocument();
  });

  it('highlights active tab', () => {
    render(<TabBar />);
    const textTab = screen.getByRole('tab', { name: /text/i });
    expect(textTab).toHaveAttribute('aria-selected', 'true');
  });

  it('switches tabs on click', async () => {
    render(<TabBar />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /tree/i }));
    expect(useJsonStore.getState().activeTab).toBe('tree');
  });
});
