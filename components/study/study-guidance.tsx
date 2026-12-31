'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { api, type AnswerAssistance, type StudyGuidanceLevel, type StudyGuidanceView } from '../../lib/api';
import { useI18n } from '../../lib/localization/i18n';
import { useBilling } from '../providers/billing-provider';
import { ActionButton } from '../ui/action-button';
import styles from './study-guidance.module.css';

const copy = {
  'en-US': {
    open: 'Get guidance', close: 'Hide guidance', title: 'Guidance for this question',
    note: 'Try answering first. Each hint you open is saved as help for this question.',
    loading: 'Checking saved guidance…', loadingError: 'Could not load saved guidance.',
    retry: 'Load guidance again', generationError: 'Could not prepare guidance. Try again.',
    firstHint: 'Show first hint · up to 1 AI credit', nextHint: 'Show next hint',
    reveal: 'Show worked answer', revealNote: 'This reveals the answer and its reasoning. Your answer will be recorded as assisted, and will not extend the review interval.',
    preparing: 'Preparing guidance…', hint: 'Hint', source: 'Source for this step',
    workedAnswer: 'Worked answer', conclusion: 'Conclusion',
    assisted: 'Help is saved for this question.', revealed: 'Worked answer revealed. This attempt is assisted.',
  },
  'pt-BR': {
    open: 'Pedir orientação', close: 'Ocultar orientação', title: 'Orientação para esta pergunta',
    note: 'Tente responder primeiro. Cada dica aberta fica registrada como ajuda nesta pergunta.',
    loading: 'Verificando orientação salva…', loadingError: 'Não foi possível carregar a orientação salva.',
    retry: 'Carregar orientação novamente', generationError: 'Não foi possível preparar a orientação. Tente novamente.',
    firstHint: 'Mostrar primeira dica · até 1 crédito de IA', nextHint: 'Mostrar próxima dica',
    reveal: 'Mostrar resposta comentada', revealNote: 'Esta ação revela a resposta e seu raciocínio. Sua resposta será registrada como assistida e não ampliará o intervalo de revisão.',
    preparing: 'Preparando orientação…', hint: 'Dica', source: 'Fonte desta etapa',
    workedAnswer: 'Resposta comentada', conclusion: 'Conclusão',
    assisted: 'A ajuda está registrada nesta pergunta.', revealed: 'Resposta comentada revelada. Esta tentativa é assistida.',
  },
};

export function StudyGuidance({ sessionId, disabled, onAssistance }: {
  sessionId: string;
  disabled: boolean;
  onAssistance: (assistance: AnswerAssistance) => void;
}) {
  const { locale } = useI18n();
  const { refresh: refreshBilling } = useBilling();
  const t = copy[locale];
  const contentId = useId();
  const [open, setOpen] = useState(false);
  const [guidance, setGuidance] = useState<StudyGuidanceView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState('');
  const activeSession = useRef<string | null>(sessionId);
  const readController = useRef<AbortController | null>(null);
  const onAssistanceRef = useRef(onAssistance);
  onAssistanceRef.current = onAssistance;

  const load = useCallback(async () => {
    readController.current?.abort();
    const controller = new AbortController();
    readController.current = controller;
    setLoading(true); setLoadFailed(false); setError('');
    try {
      const saved = await api.sessionGuidance(sessionId, controller.signal);
      if (controller.signal.aborted || activeSession.current !== sessionId) return;
      setGuidance(saved);
      if (saved) onAssistanceRef.current(saved.assistance);
    } catch {
      if (controller.signal.aborted || activeSession.current !== sessionId) return;
      setLoadFailed(true);
    } finally {
      if (!controller.signal.aborted && activeSession.current === sessionId) setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    activeSession.current = sessionId;
    setGuidance(null); setOpen(false); setBusy(false);
    void load();
    return () => {
      activeSession.current = null;
      readController.current?.abort();
    };
  }, [sessionId, load]);

  const reveal = async (level: StudyGuidanceLevel) => {
    if (disabled || busy || loading || loadFailed) return;
    setBusy(true); setError('');
    try {
      const next = await api.revealSessionGuidance(sessionId, level);
      if (activeSession.current !== sessionId) return;
      setGuidance(next);
      onAssistanceRef.current(next.assistance);
      void refreshBilling();
    } catch (cause: unknown) {
      if (activeSession.current === sessionId) setError(cause instanceof Error ? cause.message : t.generationError);
    } finally {
      if (activeSession.current === sessionId) setBusy(false);
    }
  };

  const nextLevel = !guidance ? 1 : guidance.level === 1 ? 2 : 3;
  const nextLabel = !guidance ? t.firstHint : guidance.level === 1 ? t.nextHint : t.reveal;
  return <section className={styles.guidance} aria-label={t.title}>
    <ActionButton variant="secondary" aria-expanded={open} aria-controls={contentId} onClick={() => setOpen((value) => !value)}>{open ? t.close : t.open}</ActionButton>
    {guidance && <p className={styles.saved} role="status">{guidance.assistance.solutionRevealed ? t.revealed : t.assisted}</p>}
    {open && <div id={contentId} className={styles.content} aria-busy={loading || busy}>
      <p className={styles.note}>{t.note}</p>
      {loading && <p role="status">{t.loading}</p>}
      {loadFailed && <><p role="alert" className={styles.error}>{t.loadingError}</p><ActionButton variant="secondary" onClick={() => void load()}>{t.retry}</ActionButton></>}
      {guidance?.hints.map((hint, index) => <article className={styles.step} key={`${index}:${hint.text}`}><h3>{t.hint} {index + 1}</h3><p>{hint.text}</p><details className={styles.source}><summary>{t.source}</summary><blockquote>{hint.sourceQuote}</blockquote></details></article>)}
      {guidance?.workedExample && <article className={styles.worked}><h3>{t.workedAnswer}</h3><ol>{guidance.workedExample.steps.map((step, index) => <li key={`${index}:${step.text}`}><p>{step.text}</p><details className={styles.source}><summary>{t.source}</summary><blockquote>{step.sourceQuote}</blockquote></details></li>)}</ol><p><strong>{t.conclusion}:</strong> {guidance.workedExample.conclusion}</p></article>}
      {!loading && !loadFailed && guidance?.level !== 3 && !disabled && <div className={styles.action}>
        {nextLevel === 3 && <p className={styles.note}>{t.revealNote}</p>}
        <ActionButton variant="secondary" disabled={busy} onClick={() => void reveal(nextLevel)}>{busy ? t.preparing : nextLabel}</ActionButton>
      </div>}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>}
  </section>;
}
