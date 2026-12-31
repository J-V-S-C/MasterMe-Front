import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { Window } from 'happy-dom';
import { ChapterWorkspace } from '../../components/study/chapter-workspace';
import { api, type EditorialUnit, type Material } from '../../lib/api';
import { I18nProvider } from '../../lib/localization/i18n';

const material: Material = { id: 'book', title: 'Source book', locale: 'pt-BR', materialKind: 'BOOK', sourceType: 'TEXT', content: 'First source section.\n\nSecond source section.', createdAt: '' };
const secondStart = material.content.indexOf('Second');
const units: EditorialUnit[] = [
  { id: 'first', order: 0, title: 'First', level: 1, startOffset: 0, endOffset: secondStart, provenance: 'HEADING', pageNumber: null },
  { id: 'second', order: 1, title: 'Second', level: 1, startOffset: secondStart, endOffset: material.content.length, provenance: 'HEADING', pageNumber: null },
];
beforeEach(() => {
  const window = new Window();
  Object.assign(globalThis, {
    window,
    document: window.document,
    navigator: window.navigator,
    Event: window.Event,
    HTMLInputElement: window.HTMLInputElement,
    HTMLTextAreaElement: window.HTMLTextAreaElement,
  });
  spyOn(api, 'outlineState').mockResolvedValue({ revision: 4, units });
  spyOn(api, 'readingPosition').mockResolvedValue({ offset: secondStart });
});
afterEach(() => { cleanup(); mock.restore(); });

function workspace() {
  const select = mock(() => {});
  const outline = mock(() => {});
  const reading = mock(() => {});
  const questions = mock(() => {});
  const view = render(<I18nProvider><ChapterWorkspace material={material} outline={units} selectedUnitId="" onSelectUnit={select} onOutlineChange={outline} onReadingChange={reading} onStartQuestions={questions} /></I18nProvider>);
  return { view, select, outline, reading, questions };
}

test('continues from the saved source position without starting an assessment', async () => {
  const session = spyOn(api, 'startSession');
  const { view, select, reading, questions } = workspace();
  await waitFor(() => expect(view.getByText('Posição de leitura salva: Second')).toBeTruthy());
  fireEvent.click(view.getByRole('button', { name: 'Continuar leitura' }));
  expect(view.getByText('Second source section.')).toBeTruthy();
  expect(select).toHaveBeenCalledWith('second');
  expect(reading).toHaveBeenCalledWith(true);
  expect(questions).not.toHaveBeenCalled();
  expect(session).not.toHaveBeenCalled();
});

test('saving a reading position does not submit learning evidence', async () => {
  const save = spyOn(api, 'setReadingPosition').mockImplementation(async (_id, offset) => ({ offset }));
  const evaluate = spyOn(api, 'evaluateActivity');
  const { view } = workspace();
  await waitFor(() => expect(view.getByText('Posição de leitura salva: Second')).toBeTruthy());
  fireEvent.click(view.getByRole('button', { name: 'Continuar leitura' }));
  fireEvent.click(view.getByRole('button', { name: 'Marcar esta seção como lida' }));
  await waitFor(() => expect(view.getByRole('status').textContent).toBe('Posição de leitura salva.'));
  expect(save).toHaveBeenCalledWith('book', material.content.length);
  expect(evaluate).not.toHaveBeenCalled();
});

test('outline corrections use the loaded revision and preserve existing source anchors', async () => {
  const save = spyOn(api, 'updateOutline').mockResolvedValue({ revision: 5, units });
  const { view } = workspace();
  await waitFor(() => expect(view.getAllByLabelText('Título da seção').length).toBe(3));
  fireEvent.click(view.getByText('Corrigir índice'));
  const inputs = view.getAllByLabelText('Título da seção');
  fireEvent.input(inputs[0]!, { target: { value: 'Corrected first' } });
  const secondRow = inputs[1]?.closest('li');
  if (!secondRow) throw new Error('Second outline row unavailable');
  fireEvent.click(within(secondRow).getByRole('button', { name: 'Mover para antes' }));
  fireEvent.click(view.getByRole('button', { name: 'Salvar índice' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith('book', { expectedRevision: 4, units: [{ id: 'second', title: 'Second' }, { id: 'first', title: 'Corrected first' }] }));
});

test('new sections require a unique exact passage and retain its original offsets', async () => {
  const save = spyOn(api, 'updateOutline').mockResolvedValue({ revision: 5, units });
  const { view } = workspace();
  await waitFor(() => expect(view.getAllByLabelText('Título da seção').length).toBe(3));
  fireEvent.click(view.getByText('Corrigir índice'));
  fireEvent.input(view.getAllByLabelText('Título da seção')[2]!, { target: { value: 'Focused section' } });
  fireEvent.input(view.getByLabelText('Trecho exato da fonte'), { target: { value: 'source section.' } });
  fireEvent.click(view.getByRole('button', { name: 'Adicionar seção da fonte' }));
  expect(view.getByRole('alert').textContent).toContain('forma única');
  fireEvent.input(view.getByLabelText('Trecho exato da fonte'), { target: { value: 'Second source section.' } });
  fireEvent.click(view.getByRole('button', { name: 'Adicionar seção da fonte' }));
  fireEvent.click(view.getByRole('button', { name: 'Salvar índice' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith('book', { expectedRevision: 4, units: [{ id: 'first', title: 'First' }, { id: 'second', title: 'Second' }, { title: 'Focused section', startOffset: secondStart, endOffset: material.content.length }] }));
});

test('a failed reading save leaves the reader available and does not show success', async () => {
  spyOn(api, 'setReadingPosition').mockRejectedValue(new Error('Offline'));
  const { view } = workspace();
  await waitFor(() => expect(view.getByText('Posição de leitura salva: Second')).toBeTruthy());
  fireEvent.click(view.getByRole('button', { name: 'Continuar leitura' }));
  fireEvent.click(view.getByRole('button', { name: 'Salvar esta posição de leitura' }));
  await waitFor(() => expect(view.getByRole('alert').textContent).toContain('Não foi possível salvar'));
  expect(view.getByText('Second source section.')).toBeTruthy();
  expect(view.queryByText('Posição de leitura salva.')).toBeNull();
});
