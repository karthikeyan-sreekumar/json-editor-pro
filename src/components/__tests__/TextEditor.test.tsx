import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TextEditor } from '../TextEditor';
import { useJsonStore } from '../../store/jsonStore';

describe('TextEditor', () => {
  beforeEach(() => {
    useJsonStore.setState({
      rawJson: '',
      parsedJson: null,
      error: null,
    });
  });

  it('renders the editor container', () => {
    render(<TextEditor />);
    expect(screen.getByTestId('text-editor')).toBeInTheDocument();
  });

  it('shows validation error message', () => {
    useJsonStore.setState({ error: 'Unexpected token', rawJson: '{invalid}' });
    render(<TextEditor />);
    expect(screen.getByRole('alert')).toHaveTextContent(/unexpected token/i);
  });

  it('shows valid badge when JSON is valid', () => {
    useJsonStore.setState({ parsedJson: { a: 1 }, error: null, rawJson: '{"a":1}' });
    render(<TextEditor />);
    expect(screen.getByText(/valid json/i)).toBeInTheDocument();
  });

  it('shows format button when JSON is valid', () => {
    useJsonStore.setState({ parsedJson: { a: 1 }, error: null, rawJson: '{"a":1}' });
    render(<TextEditor />);
    expect(screen.getByRole('button', { name: /format/i })).toBeInTheDocument();
  });

  it('shows download button when JSON is valid', () => {
    useJsonStore.setState({ parsedJson: { a: 1 }, error: null, rawJson: '{"a":1}' });
    render(<TextEditor />);
    expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
  });
});
