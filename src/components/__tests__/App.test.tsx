import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { useJsonStore } from '../../store/jsonStore';

describe('App', () => {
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

  it('renders the header and tabs', () => {
    render(<App />);
    expect(screen.getByText('JSON Editor Pro')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /text/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /tree/i })).toBeInTheDocument();
  });

  it('shows text editor by default', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId('text-editor')).toBeInTheDocument();
    });
  });

  it('switches to tree view', async () => {
    render(<App />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /tree/i }));
    expect(screen.getByText(/paste json/i)).toBeInTheDocument();
  });
});
