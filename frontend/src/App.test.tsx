import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const apiMocks = vi.hoisted(() => ({ start: vi.fn(), answer: vi.fn(), finish: vi.fn(), summary: vi.fn() }));
vi.mock('./api', () => ({ api: apiMocks }));

describe('practice setup and answer screen', () => {
  beforeEach(() => Object.values(apiMocks).forEach((mock) => mock.mockReset()));
  afterEach(() => cleanup());

  it('starts a named game and presents exactly four distinct choices', async () => {
    apiMocks.start.mockResolvedValue({ id: 'game-1', playerName: 'Mila', maxNumber: 10, tables: [], attemptsTotal: 20, answerMode: 'choice', status: 'active', startedAt: new Date().toISOString(), finishedAt: null, elapsedSeconds: 0, attempts: [], currentQuestion: { a: 3, b: 4, isRetry: false } });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Player name'), { target: { value: 'Mila' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start practising →' }));
    await waitFor(() => expect(screen.getByRole('group', { name: 'Answer choices' })).toBeInTheDocument());
    const group = screen.getByRole('group', { name: 'Answer choices' });
    await waitFor(() => expect(group.querySelectorAll('button')).toHaveLength(4));
    const choices = group.querySelectorAll('button');
    expect(new Set([...choices].map((button) => button.textContent)).size).toBe(4);
    expect(screen.getByRole('gridcell', { name: 'Row 1, column 1' })).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: 'Row 10, column 10' })).toBeInTheDocument();
  });

  it('pauses the question and resumes from the pause screen', async () => {
    apiMocks.start.mockResolvedValue({ id: 'game-1', playerName: 'Mila', maxNumber: 10, tables: [], attemptsTotal: 20, answerMode: 'choice', status: 'active', startedAt: new Date().toISOString(), finishedAt: null, elapsedSeconds: 0, attempts: [], currentQuestion: { a: 3, b: 4, isRetry: false } });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Player name'), { target: { value: 'Mila' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start practising →' }));
    await screen.findByRole('group', { name: 'Answer choices' });
    fireEvent.click(screen.getByRole('button', { name: 'Ⅱ Pause' }));
    expect(screen.getByText('Practice is paused')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resume practice' }));
    expect(screen.queryByText('Practice is paused')).not.toBeInTheDocument();
  });
});
