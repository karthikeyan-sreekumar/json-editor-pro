import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditableValue } from '../EditableValue';

describe('EditableValue', () => {
  it('renders the display value', () => {
    render(<EditableValue value="hello" onSave={vi.fn()} />);
    expect(screen.getByText(/"hello"/)).toBeInTheDocument();
  });

  it('enters edit mode on click', async () => {
    render(<EditableValue value="hello" onSave={vi.fn()} />);
    const user = userEvent.setup();
    await user.click(screen.getByText(/"hello"/));
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('hello');
  });

  it('saves on Enter with parsed value', async () => {
    const onSave = vi.fn();
    render(<EditableValue value="hello" onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText(/"hello"/));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), 'world{Enter}');
    expect(onSave).toHaveBeenCalledWith('world');
  });

  it('cancels on Escape', async () => {
    const onSave = vi.fn();
    render(<EditableValue value="hello" onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText(/"hello"/));
    await user.type(screen.getByRole('textbox'), 'changed{Escape}');
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/"hello"/)).toBeInTheDocument();
  });

  it('parses true/false as boolean', async () => {
    const onSave = vi.fn();
    render(<EditableValue value={true} onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText('true'));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), 'false{Enter}');
    expect(onSave).toHaveBeenCalledWith(false);
  });

  it('parses numbers as numbers', async () => {
    const onSave = vi.fn();
    render(<EditableValue value={42} onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText('42'));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), '99{Enter}');
    expect(onSave).toHaveBeenCalledWith(99);
  });

  it('parses null as null', async () => {
    const onSave = vi.fn();
    render(<EditableValue value={null} onSave={onSave} />);
    const user = userEvent.setup();
    await user.click(screen.getByText('null'));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), 'null{Enter}');
    expect(onSave).toHaveBeenCalledWith(null);
  });
});
