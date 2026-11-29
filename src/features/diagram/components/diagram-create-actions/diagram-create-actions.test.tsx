import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

import { render, screen } from '@/test/render';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/features/diagram/server/diagram.actions', () => ({
  createDiagram: vi.fn().mockResolvedValue({ ok: true, data: { id: 'new_id' } }),
}));

import { DiagramCreateActions } from './diagram-create-actions';
import { DiagramsEmptyState } from './diagrams-empty-state';

describe('DiagramCreateActions', () => {
  test('New diagram opens the create modal', async () => {
    const user = userEvent.setup();
    render(<DiagramCreateActions />);

    await user.click(screen.getByRole('button', { name: 'New diagram' }));
    expect(screen.getByRole('dialog', { name: 'Create Diagram' })).toBeInTheDocument();
  });

  test('Generate opens the AI generation dialog', async () => {
    const user = userEvent.setup();
    render(<DiagramCreateActions />);

    await user.click(screen.getByRole('button', { name: 'Generate' }));
    expect(screen.getByRole('dialog', { name: 'Generate with AI' })).toBeInTheDocument();
  });

  test('the mobile menu offers a blank diagram and AI generation', async () => {
    const user = userEvent.setup();
    render(<DiagramCreateActions />);

    await user.click(screen.getByRole('button', { name: 'Create diagram' }));
    expect(screen.getByRole('menuitem', { name: 'Blank diagram' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Generate with AI' }));
    expect(screen.getByRole('dialog', { name: 'Generate with AI' })).toBeInTheDocument();
  });
});

describe('DiagramsEmptyState', () => {
  test('offers both ways to start', async () => {
    const user = userEvent.setup();
    render(<DiagramsEmptyState />);

    await user.click(screen.getByRole('button', { name: 'Create Diagram' }));
    expect(screen.getByRole('dialog', { name: 'Create Diagram' })).toBeInTheDocument();
  });

  test('generate card opens the AI generation dialog', async () => {
    const user = userEvent.setup();
    render(<DiagramsEmptyState />);

    await user.click(screen.getByRole('button', { name: 'Generate with AI' }));
    expect(screen.getByRole('dialog', { name: 'Generate with AI' })).toBeInTheDocument();
  });
});
