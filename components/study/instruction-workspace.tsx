'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, type InstructionGuidance, type InstructionPurpose, type InstructionQuestion, type KnowledgeNode, type LearningEvidence } from '../../lib/api';
import { useI18n } from '../../lib/localization/i18n';
import { useBilling } from '../providers/billing-provider';
import { ActionButton } from '../ui/action-button';
import { SelectField } from '../ui/select-field';
import { InfoNote } from '../ui/info-note';
import { MIN_EXPLANATION_LENGTH, MAX_STUDY_ANSWER_LENGTH } from '../../lib/validation/input-limits';
import styles from './instruction-workspace.module.css';

const labels: Record<InstructionPurpose, [string, string]> = {
  RECALL: ['Recall from memory', 'Recordar de memória'], EXPLAIN: ['Explain a mechanism', 'Explicar um mecanismo'],
  PREDICT: ['Predict a changed outcome', 'Prever uma mudança'], COMPARE: ['Compare studied ideas', 'Comparar ideias estudadas'],
  APPLY: ['Apply in a new situation', 'Aplicar em outra situação'], EDGE_CASE: ['Test a boundary', 'Testar um limite'],
  PREQUESTION: ['Before-reading question', 'Pergunta antes da leitura'], FREE_RECALL: ['Free recall', 'Recordação livre'],
  ELABORATE: ['Why and how', 'Por quê e como'], TEACH_BACK: ['Explain to a beginner', 'Explicar a um iniciante'],
  FADED_EXAMPLE: ['Complete a guided example', 'Completar um exemplo guiado'], MNEMONIC: ['Check a memory aid', 'Conferir uma associação mnemônica'],
  DIAGRAM: ['Reconstruct a source diagram', 'Reconstruir um diagrama da fonte'],
};
const primaryPurposes: InstructionPurpose[] = ['PREDICT', 'APPLY', 'FREE_RECALL', 'ELABORATE', 'TEACH_BACK', 'PREQUESTION', 'FADED_EXAMPLE'];
const copy = {
  'en-US': {
    title: 'Try another way to study', purpose: 'Activity', compare: 'Compare with', choose: 'Choose a studied idea',
    intro: 'Choose a question for this idea. It uses the original source and keeps its own answer and criteria.',
    generate: 'Prepare activity · 1 AI credit', another: 'Try a changed question · 1 AI credit', generating: 'Preparing activity…',
    error: 'Could not prepare this activity. Your saved work is unchanged.', submit: 'Save and assess answer', guess: 'Save unscored response',
    answer: 'Your response', evaluating: 'Saving response…', confidence: 'Confidence before feedback (optional)', none: 'Not declared',
    feedback: 'Feedback on this response', strength: 'What worked', gap: 'What needs correction', next: 'Next step',
    source: 'Read the saved source', openSource: 'Open in the book', help: 'Get a hint', solution: 'Reveal worked solution',
    revealNote: 'A revealed solution is recorded as help. Use a new question to check an independent answer.',
    selfReported: 'This is an unscored preview or memory aid. It does not diagnose a gap or schedule an assessed review.',
    fading: 'This example supplies part of the reasoning. Your response will be recorded as assisted.',
    assisted: 'Help was used for this question.', revealed: 'Solution revealed; this response is assisted.',
    uncertainty: 'Limits of this activity', difficulty: 'Estimated challenge', basic: 'Foundation', medium: 'Intermediate', advanced: 'Advanced',
    reset: 'Choose another activity', loading: 'Loading saved activity…', sourceQuotes: 'Quoted support', saved: 'Response saved.',
  },
  'pt-BR': {
    title: 'Estudar de outra forma', purpose: 'Atividade', compare: 'Comparar com', choose: 'Escolha uma ideia já estudada',
    intro: 'Escolha uma pergunta para esta ideia. Ela usa a fonte original e guarda sua própria resposta e critérios.',
    generate: 'Preparar atividade · 1 crédito de IA', another: 'Tentar outra situação · 1 crédito de IA', generating: 'Preparando atividade…',
    error: 'Não foi possível preparar esta atividade. Seu trabalho salvo foi preservado.', submit: 'Salvar e avaliar resposta', guess: 'Salvar resposta sem nota',
    answer: 'Sua resposta', evaluating: 'Salvando resposta…', confidence: 'Confiança antes do feedback (opcional)', none: 'Não declarada',
    feedback: 'Feedback desta resposta', strength: 'O que funcionou', gap: 'O que precisa de correção', next: 'Próximo passo',
    source: 'Ler a fonte salva', openSource: 'Abrir no livro', help: 'Pedir uma dica', solution: 'Revelar solução comentada',
    revealNote: 'A solução revelada fica registrada como ajuda. Use uma nova pergunta para verificar uma resposta independente.',
    selfReported: 'Esta é uma prévia ou associação sem nota. Ela não diagnostica uma lacuna nem agenda revisão avaliada.',
    fading: 'Este exemplo fornece parte do raciocínio. Sua resposta será registrada como assistida.',
    assisted: 'Houve ajuda nesta pergunta.', revealed: 'Solução revelada; esta resposta é assistida.',
    uncertainty: 'Limites desta atividade', difficulty: 'Desafio estimado', basic: 'Fundamentos', medium: 'Intermediário', advanced: 'Avançado',
    reset: 'Escolher outra atividade', loading: 'Carregando atividade salva…', sourceQuotes: 'Apoio na fonte', saved: 'Resposta salva.',
  },
};

export function InstructionWorkspace({ node, studiedNodes = [], initialPurpose }: { node: KnowledgeNode; studiedNodes?: KnowledgeNode[]; initialPurpose?: InstructionPurpose }) {
  const { locale } = useI18n();
  const t = copy[locale];
  const languageIndex = locale === 'pt-BR' ? 1 : 0;
  const { refresh } = useBilling();
  const router = useRouter();
  const search = useSearchParams();
  const questionFromUrl = search.get('instructionQuestion');
  const [purpose, setPurpose] = useState<InstructionPurpose>(initialPurpose ?? 'PREDICT');
  const [comparisonId, setComparisonId] = useState('');
  const [difficulty, setDifficulty] = useState<InstructionQuestion['difficulty']>('FOUNDATION');
  const [question, setQuestion] = useState<InstructionQuestion | null>(null);
  const [guidance, setGuidance] = useState<InstructionGuidance | null>(null);
  const [answer, setAnswer] = useState('');
  const [confidence, setConfidence] = useState('');
  const [sourceOpened, setSourceOpened] = useState(false);
  const [result, setResult] = useState<LearningEvidence | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const active = useRef<string | null>(node.concept.id);
  const busyRef = useRef(false);
  const generationRequest = useRef<{ key: string; id: string } | null>(null);
  const answerRequest = useRef<{ key: string; id: string } | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const comparisonNodes = studiedNodes.filter((candidate) => candidate.concept.id !== node.concept.id);
  const purposes = [...primaryPurposes,
    ...(initialPurpose === 'RECALL' ? ['RECALL' as const] : []),
    ...(comparisonNodes.length && node.lastAttempt ? ['COMPARE' as const] : []),
    ...(/```(?:mermaid|dot)\b|(?:\w|\])\s*(?:-->|->|→)\s*(?:\w|\[)/u.test(node.concept.sourceExcerpt) ? ['DIAGRAM' as const] : []),
    ...((node.concept.sourceExcerpt.match(/^\s*(?:[-*•]|\d+[.)])\s+\S/gmu) ?? []).length >= 3 ? ['MNEMONIC' as const] : []),
  ];
  const setSavedQuestion = (saved: InstructionQuestion) => {
    setQuestion(saved); setPurpose(saved.purpose); setDifficulty(saved.difficulty); setResult(null); setGuidance(null); setSourceOpened(false);
    setAnswer(''); setConfidence(''); answerRequest.current = null;
    try { setAnswer(sessionStorage.getItem(`masterme:instruction-draft:${saved.id}`) ?? ''); } catch { /* Browser storage is optional. */ }
  };
  useEffect(() => {
    active.current = node.concept.id;
    setQuestion(null); setResult(null); setGuidance(null); setAnswer(''); setError('');
    setPurpose(initialPurpose ?? 'PREDICT');
    let current = true;
    if (questionFromUrl) {
      setLoading(true);
      void api.instructionQuestion(questionFromUrl).then(async (saved) => {
        if (!current || saved.conceptId !== node.concept.id) return;
        setSavedQuestion(saved);
        const help = await api.instructionGuidance(saved.id);
        if (current) setGuidance(help);
      }).catch((cause: unknown) => { if (current) setError(cause instanceof Error ? cause.message : t.error); }).finally(() => { if (current) setLoading(false); });
    }
    return () => { current = false; active.current = null; };
  }, [node.concept.id, questionFromUrl, initialPurpose]);

  const generate = async (retry = false) => {
    if (busyRef.current || purpose === 'COMPARE' && !comparisonId) return;
    const selectedConcept = node.concept.id;
    const previousQuestionId = retry ? question?.id : undefined;
    const key = JSON.stringify({ selectedConcept, purpose, difficulty, comparisonId, previousQuestionId });
    if (generationRequest.current?.key !== key) generationRequest.current = { key, id: crypto.randomUUID() };
    busyRef.current = true; setBusy(true); setError('');
    try {
      const next = await api.generateInstruction(selectedConcept, { requestId: generationRequest.current.id, purpose, difficulty, comparisonConceptId: purpose === 'COMPARE' ? comparisonId : undefined, previousQuestionId });
      if (active.current !== selectedConcept) return;
      setSavedQuestion(next); generationRequest.current = null;
      const parameters = new URLSearchParams(search.toString());
      parameters.set('material', next.materialId); parameters.set('concept', next.conceptId); parameters.set('instructionQuestion', next.id);
      router.replace(`/study?${parameters.toString()}`, { scroll: false });
      void refresh();
    } catch (cause: unknown) { if (active.current === selectedConcept) setError(cause instanceof Error ? cause.message : t.error); }
    finally { busyRef.current = false; if (active.current === selectedConcept) setBusy(false); }
  };
  const reveal = async () => {
    if (!question || busyRef.current) return;
    const id = question.id;
    const currentLevel = guidance?.level ?? question.guidanceLevel;
    const nextLevel = currentLevel === 0 ? 1 : currentLevel === 1 ? 2 : currentLevel === 2 ? 3 : 4;
    busyRef.current = true; setBusy(true); setError('');
    try {
      const help = await api.revealInstructionGuidance(id, nextLevel);
      if (active.current === node.concept.id) setGuidance(help);
    } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : t.error); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const submit = async () => {
    if (!question || busyRef.current || answer.trim().length < MIN_EXPLANATION_LENGTH || result) return;
    const id = question.id;
    const key = JSON.stringify({ id, answer, confidence, guidance, sourceOpened });
    if (answerRequest.current?.key !== key) answerRequest.current = { key, id: crypto.randomUUID() };
    busyRef.current = true; setBusy(true); setError('');
    try {
      const outcome = await api.answerInstruction(id, {
        requestId: answerRequest.current.id, answer: answer.trim(), confidence: confidence ? Number(confidence) : undefined,
        assisted: sourceOpened || Boolean(guidance), assistanceLevel: Math.max(sourceOpened ? 3 : 0, guidance?.assistance.assistanceLevel ?? 0),
        hintsUsed: [...(guidance?.assistance.hintsUsed ?? []), ...(sourceOpened ? ['source-excerpt'] : [])], solutionRevealed: guidance?.assistance.solutionRevealed ?? false,
      });
      if (active.current !== node.concept.id) return;
      setResult(outcome.event); void refresh();
      try { sessionStorage.removeItem(`masterme:instruction-draft:${id}`); } catch { /* Storage is optional. */ }
      requestAnimationFrame(() => {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        feedbackRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
        feedbackRef.current?.focus();
      });
    } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : t.error); }
    finally { busyRef.current = false; setBusy(false); }
  };
  return <details className={styles.workspace} open={Boolean(initialPurpose || questionFromUrl) || undefined}>
    <summary>{t.title}</summary>
    <div className={styles.body}>
      {loading && <p role="status">{t.loading}</p>}
      {!question && <><p>{t.intro}</p><div className={styles.controls}>
        <SelectField label={t.purpose} value={purpose} options={purposes.map((item) => ({ value: item, label: labels[item][languageIndex] }))} onValueChange={(value) => {
          const next = purposes.find((item) => item === value);
          if (next) { setPurpose(next); generationRequest.current = null; }
        }} />
        <SelectField label={t.difficulty} value={difficulty} options={[{ value: 'FOUNDATION', label: t.basic }, { value: 'INTERMEDIATE', label: t.medium }, { value: 'ADVANCED', label: t.advanced }]} onValueChange={(value) => { if (value === 'FOUNDATION' || value === 'INTERMEDIATE' || value === 'ADVANCED') setDifficulty(value); }} />
        {purpose === 'COMPARE' && <SelectField label={t.compare} value={comparisonId} options={[{ value: '', label: t.choose }, ...comparisonNodes.map((candidate) => ({ value: candidate.concept.id, label: candidate.concept.name }))]} onValueChange={setComparisonId} />}
      </div><ActionButton variant="secondary" disabled={busy || loading || purpose === 'COMPARE' && !comparisonId} onClick={() => void generate()}>{busy ? t.generating : t.generate}</ActionButton></>}
      {question && <>
        <p className={styles.objective}>{question.objective}</p><h3>{question.prompt}</h3>
        {question.selfReported && <InfoNote>{t.selfReported}</InfoNote>}
        {question.purpose === 'FADED_EXAMPLE' && <InfoNote>{t.fading}</InfoNote>}
        {question.uncertainty && <p><strong>{t.uncertainty}:</strong> {question.uncertainty}</p>}
        <label className={styles.answer}>{t.answer}<textarea rows={7} value={answer} maxLength={MAX_STUDY_ANSWER_LENGTH} disabled={busy || Boolean(result)} onChange={(event) => { setAnswer(event.target.value); try { sessionStorage.setItem(`masterme:instruction-draft:${question.id}`, event.target.value); } catch { /* Optional draft storage. */ } }} /></label>
        {!result && <><SelectField label={t.confidence} value={confidence} options={[{ value: '', label: t.none }, ...[1, 2, 3, 4, 5].map((value) => ({ value: String(value), label: String(value) }))]} onValueChange={setConfidence} /><ActionButton variant="primary" disabled={busy || answer.trim().length < MIN_EXPLANATION_LENGTH} onClick={() => void submit()}>{busy ? t.evaluating : question.selfReported ? t.guess : t.submit}</ActionButton></>}
        <details className={styles.source} onToggle={(event) => { if (event.currentTarget.open) setSourceOpened(true); }}><summary>{t.source}</summary><blockquote>{question.sourceExcerpt}</blockquote><Link className="app-button secondary" href={`/study?material=${question.materialId}&concept=${question.conceptId}&source=1`}>{t.openSource}</Link></details>
        {guidance && <div className={styles.guidance}>{guidance.hints.map((hint, index) => <p key={index}>{hint}</p>)}{guidance.solution && <><strong>{t.revealed}</strong><p>{guidance.solution}</p></>}<details><summary>{t.sourceQuotes}</summary>{guidance.sourceQuotes.map((quote, index) => <blockquote key={index}>{quote}</blockquote>)}</details></div>}
        {!result && (guidance?.level ?? question.guidanceLevel) < 4 && <div>{(guidance?.level ?? question.guidanceLevel) === 3 && <InfoNote>{t.revealNote}</InfoNote>}<ActionButton variant="secondary" disabled={busy} onClick={() => void reveal()}>{(guidance?.level ?? question.guidanceLevel) >= 3 ? t.solution : t.help}</ActionButton></div>}
        {result && <div ref={feedbackRef} tabIndex={-1} className={styles.feedback}><h3>{question.selfReported ? t.saved : t.feedback}</h3>{!question.selfReported && <p>{result.status}</p>}{result.strength && <p><strong>{t.strength}:</strong> {result.strength}</p>}{result.gap && <p><strong>{t.gap}:</strong> {result.gap}</p>}<p>{result.diagnosis}</p>{result.next_action && <p><strong>{t.next}:</strong> {result.next_action}</p>}{result.assisted && <InfoNote>{result.solution_revealed ? t.revealed : t.assisted}</InfoNote>}<ActionButton variant="secondary" disabled={busy} onClick={() => void generate(true)}>{busy ? t.generating : t.another}</ActionButton></div>}
      </>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </div>
  </details>;
}
