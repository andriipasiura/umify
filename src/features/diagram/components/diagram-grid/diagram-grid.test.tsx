import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { type DiagramCardData } from '@/features/diagram/types';

import { DiagramGrid } from './diagram-grid';

const diagram: DiagramCardData = {
  id: 'd1',
  title: 'Login Flow',
  visibility: 'public',
  category: 'web app',
  tags: ['auth'],
  isFavorite: false,
  updatedAt: new Date('2026-06-01T00:00:00.000Z'),
  thumbnailLight: null,
  thumbnailDark: null,
};

describe('DiagramGrid', () => {
  test('renders only diagrams, without create cards', () => {
    render(<DiagramGrid diagrams={[diagram]} />);
    expect(screen.getByText('Login Flow')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create Diagram' })).not.toBeInTheDocument();
  });

  test('shows the empty state when there are no diagrams', () => {
    render(<DiagramGrid diagrams={[]} />);
    expect(screen.getByText('No diagrams match your filters')).toBeInTheDocument();
  });
});
