import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { Window } from 'happy-dom';
import { StudyGuidance } from '../../components/study/study-guidance';
import { BillingProvider } from '../../components/providers/billing-provider';
import { api, type StudyGuidanceLevel, type StudyGuidanceView } from '../../lib/api';
import { I18nProvider } from '../../lib/localization/i18n';

beforeEach(() => {
  const window = new Window();
  Object.assign(globalThis, { window, document: window.document, navigator: window.navigator });
  spyOn(api, 'billingMe').mockRejectedValue(new Error('Balance unavailable in this view test.'));
});
afterEach(() => { cleanup(); mock.restore(); });

const guidanceAt = (level: StudyGuidanceLevel): StudyGuidanceView => ({
  level,
  hints: [
    { text: 'Start with how keys locate rows.', sourceQuote: 'An index maps keys to rows.' },
    { text: 'Consider the cost of maintaining that mapping.', sourceQuote: 'Writes also update the index.' },
  ].slice(0, Math.min(level, 2)),
  workedExample: level === 3 ? {
    steps: [{ text: 'Find the key, then follow its row reference.', sourceQuote: 'An index maps keys to rows.' }],
    conclusion: 'An index speeds lookup but requires maintenance during writes.',
  } : null,
  assistance: { assisted: true, assistanceLevel: level === 3 ? 4 : level, hintsUsed: [`guidance:${level}`], solutionRevealed: level === 3 },
});

const screen = (sessionId: string, onAssistance = mock(() => {}), disabled = false) =>
  <I18nProvider><BillingProvider><StudyGuidance sessionId={sessionId} disabled={disabled} onAssistance={onAssistance} /></BillingProvider></I18nProvider>;

test('guidance is generated only on request and the worked answer requires an explicit reveal', async () => {
  spyOn(api, 'sessionGuidance').mockResolvedValue(null);
  const expose = spyOn(api, 'revealSessionGuidance').mockImplementation(async (_id, level) => guidanceAt(level));
  const recorded = mock(() => {});
  const view = render(screen('session-a', recorded));
  expect(expose).not.toHaveBeenCalled();
  fireEvent.click(view.getByRole('button', { name: 'Pedir orientação' }));
  const firstHint = await view.findByRole('button', { name: 'Mostrar primeira dica · até 1 crédito de IA' });
  expect(view.queryByText('Start with how keys locate rows.')).toBeNull();
  fireEvent.click(firstHint);
  await waitFor(() => expect(view.getByText('Start with how keys locate rows.')).toBeTruthy());
  expect(expose).toHaveBeenLastCalledWith('session-a', 1);
  expect(view.queryByText('Consider the cost of maintaining that mapping.')).toBeNull();
  expect(view.queryByText('An index speeds lookup but requires maintenance during writes.')).toBeNull();
  fireEvent.click(view.getByRole('button', { name: 'Mostrar próxima dica' }));
  await waitFor(() => expect(view.getByText('Consider the cost of maintaining that mapping.')).toBeTruthy());
  expect(expose).toHaveBeenLastCalledWith('session-a', 2);
  expect(view.getByText(/Esta ação revela a resposta e seu raciocínio/)).toBeTruthy();
  expect(view.queryByText('An index speeds lookup but requires maintenance during writes.')).toBeNull();
  fireEvent.click(view.getByRole('button', { name: 'Mostrar resposta comentada' }));
  await waitFor(() => expect(view.getByText('An index speeds lookup but requires maintenance during writes.', { exact: false })).toBeTruthy());
  expect(expose).toHaveBeenLastCalledWith('session-a', 3);
  expect(recorded).toHaveBeenLastCalledWith(guidanceAt(3).assistance);
  expect(view.getByText('Resposta comentada revelada. Esta tentativa é assistida.')).toBeTruthy();
});

test('saved guidance restores assistance without generating or exposing unopened steps', async () => {
  spyOn(api, 'sessionGuidance').mockResolvedValue(guidanceAt(1));
  const expose = spyOn(api, 'revealSessionGuidance');
  const recorded = mock(() => {});
  const view = render(screen('saved-session', recorded, true));
  await waitFor(() => expect(recorded).toHaveBeenCalledWith(guidanceAt(1).assistance));
  expect(view.getByText('A ajuda está registrada nesta pergunta.')).toBeTruthy();
  expect(view.queryByText('Start with how keys locate rows.')).toBeNull();
  fireEvent.click(view.getByRole('button', { name: 'Pedir orientação' }));
  expect(view.getByText('Start with how keys locate rows.')).toBeTruthy();
  expect(view.queryByRole('button', { name: 'Mostrar próxima dica' })).toBeNull();
  expect(expose).not.toHaveBeenCalled();
});

test('a failed saved-guidance read offers a safe retry before any generation', async () => {
  const read = spyOn(api, 'sessionGuidance').mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(null);
  const expose = spyOn(api, 'revealSessionGuidance');
  const view = render(screen('session-a'));
  fireEvent.click(view.getByRole('button', { name: 'Pedir orientação' }));
  await waitFor(() => expect(view.getByRole('alert').textContent).toBe('Não foi possível carregar a orientação salva.'));
  expect(view.queryByRole('button', { name: /Mostrar primeira dica/ })).toBeNull();
  fireEvent.click(view.getByRole('button', { name: 'Carregar orientação novamente' }));
  await waitFor(() => expect(view.getByRole('button', { name: /Mostrar primeira dica/ })).toBeTruthy());
  expect(read).toHaveBeenCalledTimes(2);
  expect(expose).not.toHaveBeenCalled();
});

test('failed generation can be retried without losing already opened guidance', async () => {
  spyOn(api, 'sessionGuidance').mockResolvedValue(guidanceAt(1));
  const expose = spyOn(api, 'revealSessionGuidance').mockRejectedValueOnce(new Error('Guidance is temporarily unavailable.')).mockResolvedValueOnce(guidanceAt(2));
  const view = render(screen('session-a'));
  fireEvent.click(view.getByRole('button', { name: 'Pedir orientação' }));
  await waitFor(() => expect(view.getByText('Start with how keys locate rows.')).toBeTruthy());
  fireEvent.click(view.getByRole('button', { name: 'Mostrar próxima dica' }));
  await waitFor(() => expect(view.getByRole('alert').textContent).toBe('Guidance is temporarily unavailable.'));
  expect(view.getByText('Start with how keys locate rows.')).toBeTruthy();
  fireEvent.click(view.getByRole('button', { name: 'Mostrar próxima dica' }));
  await waitFor(() => expect(view.getByText('Consider the cost of maintaining that mapping.')).toBeTruthy());
  expect(expose).toHaveBeenCalledTimes(2);
});

test('switching sessions aborts the previous read and ignores its pending generation', async () => {
  const signals: AbortSignal[] = [];
  spyOn(api, 'sessionGuidance').mockImplementation(async (_id, signal) => { if (signal) signals.push(signal); return null; });
  let finishGeneration: (value: StudyGuidanceView) => void = () => { throw new Error('Generation has not started.'); };
  spyOn(api, 'revealSessionGuidance').mockImplementation(() => new Promise((resolve) => { finishGeneration = resolve; }));
  const recorded = mock(() => {});
  const view = render(screen('session-a', recorded));
  fireEvent.click(view.getByRole('button', { name: 'Pedir orientação' }));
  fireEvent.click(await view.findByRole('button', { name: /Mostrar primeira dica/ }));
  await waitFor(() => expect(view.getByRole('button', { name: 'Preparando orientação…' })).toBeTruthy());
  view.rerender(screen('session-b', recorded));
  await waitFor(() => expect(signals.length).toBe(2));
  expect(signals[0]?.aborted).toBe(true);
  finishGeneration(guidanceAt(3));
  await Promise.resolve();
  expect(recorded).not.toHaveBeenCalled();
  expect(view.queryByText('Resposta comentada revelada. Esta tentativa é assistida.')).toBeNull();
});
