import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { Window } from 'happy-dom';
import { SessionView } from '../../components/study/live-study';
import { api, type KnowledgeNode, type StudySession } from '../../lib/api';
import { I18nProvider } from '../../lib/localization/i18n';
import { BillingProvider } from '../../components/providers/billing-provider';

beforeEach(() => {
  const window = new Window();
  Object.assign(globalThis, { window, document: window.document, navigator: window.navigator });
  spyOn(api, 'sessionGuidance').mockResolvedValue(null);
  spyOn(api, 'billingMe').mockRejectedValue(new Error('Balance unavailable in this view test.'));
});
afterEach(() => { cleanup(); mock.restore(); });
const node: KnowledgeNode = { concept: { id: 'concept-a', materialId: 'material-a', name: 'Contrato', description: 'Descrição', kind: 'AXIOM', sourceExcerpt: 'Trecho.', fundamentalPremises: ['Premissa'], edgeCases: ['Limite'], generatedLocale: 'pt-BR', prerequisiteIds: [], nextIds: [] }, status: 'EXPLAINED', edgeCaseStatus: 'NOT_REQUESTED', lastAttempt: null, question: { text: 'Como funciona?', targetPremise: 'Premissa', expectedReasoningSteps: ['Explicar'] } };
const session: StudySession = { id: 'session-a', conceptId: 'concept-a', state: 'EXPLANATION_PASSED', question: node.question!, edgeCaseStatus: 'NOT_REQUESTED', edgeCaseChallenge: null, attempts: [{ stage: 'INITIAL', answer: 'Resposta', evaluation: { status: 'PASSED', missingPremises: [], logicalBreak: null, feedback: 'Boa explicação.' }, createdAt: '2026-01-01T00:00:00.000Z' }], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };

describe('study interface', () => {
  test('makes activity types discoverable and selectable', () => {
      const view = render(<I18nProvider><BillingProvider><SessionView session={session} answer="" words={0} onAnswerChange={() => {}} onSubmit={() => {}} selectedNode={node} submitting={false} onRetry={() => {}} error="" onRequestEdgeCase={async () => {}} /></BillingProvider></I18nProvider>);
      const selector = view.container.querySelector('details.study-activity-picker');
      expect(selector?.textContent).toContain('Atividade');
      expect(selector?.textContent).toContain('Alterar');
      fireEvent.click(view.getByText('Alterar'));
      const challenge = view.getByRole('button', { name: /Desafiar/ });
      fireEvent.click(challenge);
      expect(selector?.querySelector('summary')?.textContent).toContain('Desafiar');
      expect(challenge.getAttribute('aria-pressed')).toBe('true');
  });
  test('approval offers edge case as an optional action without an automatic textarea', async () => {
    const request = mock(async () => undefined);
    const view = render(<I18nProvider><BillingProvider><SessionView session={session} answer="" words={0} onAnswerChange={() => {}} onSubmit={() => {}} selectedNode={node} submitting={false} onRetry={() => {}} error="" onRequestEdgeCase={request} /></BillingProvider></I18nProvider>);
    expect(view.queryByPlaceholderText('Explique o seu raciocínio…')).toBeNull();
    fireEvent.click(view.getByText('Testar em um caso-limite'));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  });

  test('restored guidance merges with opened concept help without changing the draft', async () => {
    const draft = 'A resposta explica o mecanismo e as condições necessárias.';
    spyOn(api, 'sessionGuidance').mockResolvedValue({
      level: 3,
      hints: [{ text: 'Primeira dica', sourceQuote: 'Trecho.' }, { text: 'Segunda dica', sourceQuote: 'Trecho.' }],
      workedExample: { steps: [{ text: 'Uma etapa', sourceQuote: 'Trecho.' }], conclusion: 'Uma conclusão' },
      assistance: { assisted: true, assistanceLevel: 4, hintsUsed: ['guidance:hint-1', 'guidance:hint-2'], solutionRevealed: true },
    });
    const submit = mock(() => {});
    const view = render(<I18nProvider><BillingProvider><SessionView session={{ ...session, state: 'QUESTION_READY', attempts: [] }} answer={draft} words={10} onAnswerChange={() => {}} onSubmit={submit} selectedNode={node} submitting={false} onRetry={() => {}} error="" onRequestEdgeCase={async () => {}} /></BillingProvider></I18nProvider>);
    await waitFor(() => expect(view.getByText('Resposta comentada revelada. Esta tentativa é assistida.')).toBeTruthy());
    fireEvent.click(view.getByRole('button', { name: 'Precisa de uma explicação?' }));
    fireEvent.click(view.getByRole('button', { name: 'Validar resposta · 1 uso de IA' }));
    expect(submit).toHaveBeenCalledWith({ assisted: true, assistanceLevel: 4, hintsUsed: ['guidance:hint-1', 'guidance:hint-2', 'concept-summary'], solutionRevealed: true });
    expect(view.getByRole('textbox').textContent).toBe(draft);
  });

  test('saved feedback and history retain the worked-answer assistance marker', async () => {
    const saved: StudySession = { ...session, attempts: session.attempts.map((attempt) => ({ ...attempt, assisted: true, solutionRevealed: true })) };
    const view = render(<I18nProvider><BillingProvider><SessionView session={saved} history={[saved]} answer="" words={0} onAnswerChange={() => {}} onSubmit={() => {}} selectedNode={node} submitting={false} onRetry={() => {}} error="" onRequestEdgeCase={async () => {}} /></BillingProvider></I18nProvider>);
    await waitFor(() => expect(view.getAllByText('Resposta comentada revelada · resposta assistida.').length).toBe(2));
    expect(view.queryByRole('button', { name: /Mostrar primeira dica/ })).toBeNull();
  });

});
