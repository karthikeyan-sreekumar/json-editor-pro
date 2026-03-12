import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ImportBar } from '../ImportBar';
import { useJsonStore } from '../../store/jsonStore';

describe('ImportBar', () => {
  beforeEach(() => {
    useJsonStore.setState({
      rawJson: '',
      parsedJson: null,
      error: null,
    });
  });

  it('renders the file input button', () => {
    render(<ImportBar />);
    expect(screen.getByLabelText(/open file/i)).toBeInTheDocument();
  });

  it('renders the URL input', () => {
    render(<ImportBar />);
    expect(screen.getByPlaceholderText(/url/i)).toBeInTheDocument();
  });

  it('loads JSON from file', async () => {
    render(<ImportBar />);
    const user = userEvent.setup();
    const file = new File(['{"test":true}'], 'test.json', { type: 'application/json' });
    const input = screen.getByLabelText(/open file/i);
    await user.upload(input, file);
    // Wait for FileReader
    await new Promise((r) => setTimeout(r, 50));
    expect(useJsonStore.getState().parsedJson).toEqual({ test: true });
  });
});
