import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { Window } from 'happy-dom';
import { api } from '../../lib/api';
import { useConceptVisibility } from '../../lib/study/hidden-concepts';

beforeEach(() => {
  const window = new Window();
  Object.assign(globalThis, { window, document: window.document, navigator: window.navigator });
});
afterEach(() => { cleanup(); mock.restore(); });

function Preferences({ materialId }: { materialId: string }) {
  const visibility = useConceptVisibility(materialId);
  return <><p data-testid="hidden">{visibility.hiddenIds.join(',')}</p><p data-testid="legacy">{visibility.legacyIds.join(',')}</p>{visibility.error && <p role="alert">Preference update failed</p>}<button onClick={() => void visibility.changeVisibility('new-concept', true)}>Hide</button><button onClick={() => void visibility.importLegacy()}>Import</button></>;
}

test('legacy browser preferences require explicit owner-scoped import', async () => {
  window.localStorage.setItem('masterme:hidden-concepts:legacy-material', JSON.stringify(['legacy-concept']));
  let serverIds: string[] = [];
  spyOn(api, 'conceptVisibility').mockImplementation(async () => ({ hiddenConceptIds: serverIds }));
  const update = spyOn(api, 'setConceptVisibility').mockImplementation(async (id, hidden) => { serverIds = hidden ? [id] : []; return { conceptId: id, hidden }; });
  const view = render(<Preferences materialId="legacy-material" />);
  await waitFor(() => expect(view.getByTestId('legacy').textContent).toBe('legacy-concept'));
  expect(view.getByTestId('hidden').textContent).toBe('');
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(view.getByRole('button', { name: 'Import' }));
  await waitFor(() => expect(view.getByTestId('hidden').textContent).toBe('legacy-concept'));
  expect(update).toHaveBeenCalledWith('legacy-concept', true);
  expect(window.localStorage.getItem('masterme:hidden-concepts:legacy-material')).toBeNull();
});

test('failed visibility writes retain the last confirmed selection', async () => {
  spyOn(api, 'conceptVisibility').mockResolvedValue({ hiddenConceptIds: ['saved-concept'] });
  spyOn(api, 'setConceptVisibility').mockRejectedValue(new Error('Network unavailable'));
  const view = render(<Preferences materialId="failed-write-material" />);
  await waitFor(() => expect(view.getByTestId('hidden').textContent).toBe('saved-concept'));
  fireEvent.click(view.getByRole('button', { name: 'Hide' }));
  await waitFor(() => expect(view.getByRole('alert')).toBeTruthy());
  expect(view.getByTestId('hidden').textContent).toBe('saved-concept');
});

test('browser snapshot changes trigger a server read instead of trusting their contents', async () => {
  let serverIds = ['saved-concept'];
  const read = spyOn(api, 'conceptVisibility').mockImplementation(async () => ({ hiddenConceptIds: serverIds }));
  const view = render(<Preferences materialId="cross-tab-material" />);
  await waitFor(() => expect(view.getByTestId('hidden').textContent).toBe('saved-concept'));
  serverIds = ['server-confirmed-concept'];
  window.localStorage.setItem('masterme:concept-visibility:cross-tab-material', '["unconfirmed-concept"]');
  window.dispatchEvent(new window.StorageEvent('storage', { key: 'masterme:concept-visibility:cross-tab-material' }));
  await waitFor(() => expect(view.getByTestId('hidden').textContent).toBe('server-confirmed-concept'));
  expect(read).toHaveBeenCalledTimes(2);
});

test('a partial import remains retryable and retains unimported browser preferences', async () => {
  window.localStorage.setItem('masterme:hidden-concepts:partial-material', '["first","second"]');
  let ids: string[] = [];
  spyOn(api, 'conceptVisibility').mockImplementation(async () => ({ hiddenConceptIds: ids }));
  spyOn(api, 'setConceptVisibility').mockImplementation(async (id, hidden) => { if (id === 'second') throw new Error('Unavailable'); ids = [id]; return { conceptId: id, hidden }; });
  const view = render(<Preferences materialId="partial-material" />);
  await waitFor(() => expect(view.getByTestId('legacy').textContent).toBe('first,second'));
  fireEvent.click(view.getByRole('button', { name: 'Import' }));
  await waitFor(() => expect(view.getByRole('alert')).toBeTruthy());
  expect(view.getByTestId('hidden').textContent).toBe('first');
  expect(window.localStorage.getItem('masterme:hidden-concepts:partial-material')).not.toBeNull();
});
