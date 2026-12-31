"use client";

import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Link from 'next/link';
import { ApiError, api, uploadMaterial, type AnswerAssistance, type Attempt, type DueReview, type EditorialUnit, type KnowledgeNode, type Material, type MaterialKind, type MaterialSummary, type StudySession } from "../../lib/api";
import { MAX_MATERIAL_TITLE_LENGTH, MAX_PASTED_MATERIAL_LENGTH, MAX_STUDY_ANSWER_LENGTH, MIN_EXPLANATION_LENGTH } from '../../lib/validation/input-limits';
import { type ExtractionProgress } from "../../lib/study/extraction-progress";
import { useMaterialExtraction } from "../../lib/study/use-material-extraction";
import { Icon } from "../ui/icons";
import { LoadingSkeleton } from "../ui/loading-skeleton";
import { SelectField } from "../ui/select-field";
import { ActionButton } from "../ui/action-button";
import { PdfBookViewer } from "./pdf-book-viewer";
import { getActiveMaterialId, saveActiveMaterialId } from "../../lib/study/active-material";
import { getHiddenConceptIds, loadConceptVisibility, useConceptVisibility } from '../../lib/study/hidden-concepts';
import { InfoNote } from '../ui/info-note';
import { studyState } from "../../lib/study/study-state";
import { useI18n } from "../../lib/localization/i18n";
import { useRealtimeRefresh } from "../providers/realtime-provider";
import { useBilling } from "../providers/billing-provider";
import { ConceptBrowser } from "./concept-browser";
import { StudyDepth } from "./study-depth";
import { StudyGuidance } from './study-guidance';
import { ConceptVisibilityNotice } from './concept-visibility-notice';
import { ChapterWorkspace } from './chapter-workspace';
import { LearningAnalysis } from './learning-analysis';

const message = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;
const hiddenLocaleNoticesKey = 'masterme:hidden-locale-notices';
const extractionStageKeys = {
  QUEUED: ['extractionQueuedTitle', 'extractionQueuedDescription'],
  RETRYING: ['extractionRetryingTitle', 'extractionRetryingDescription'],
  PREPARING: ['extractionPreparingTitle', 'extractionPreparingDescription'],
  EXTRACTING: ['extractionExtractingTitle', 'extractionExtractingDescription'],
  REDUCING: ['extractionReducingTitle', 'extractionReducingDescription'],
  READY: ['extractionReadyTitle', 'extractionReadyDescription'],
} as const;

class SourceViewerBoundary extends Component<{ children: ReactNode; fallback: string }, { failed: boolean; message: string }> {
  state = { failed: false, message: '' };
  static getDerivedStateFromError(error: Error) { return { failed: true, message: error.message }; }
  componentDidCatch(error: Error) {
    if (process.env.NODE_ENV === 'development') console.error('Source viewer failed', { name: error.name, message: error.message, stack: error.stack });
  }
  render() { return this.state.failed ? <p className="form-error" role="alert">{this.props.fallback}{process.env.NODE_ENV === 'development' && this.state.message && <small> {this.state.message}</small>}</p> : this.props.children; }
}

export function LiveStudy() {
  const { locale, t } = useI18n();
  const translateRef = useRef(t);
  translateRef.current = t;
  const { refresh: refreshBilling } = useBilling();
  const searchParams = useSearchParams();
  const requestedMaterialId = searchParams.get("material");
  const requestedConceptId = searchParams.get("concept");
  const requestedUnitId = searchParams.get("unit");
  const requestedReviewId = searchParams.get("review");
  const [showRecord, setShowRecord] = useState(searchParams.get('record') === '1');
  useEffect(() => { setShowRecord(searchParams.get('record') === '1'); }, [searchParams]);
  const [materials, setMaterials] = useState<MaterialSummary[]>([]);
  const [materialId, setMaterialId] = useState("");
  const [material, setMaterial] = useState<Material | null>(null);
  const [outline, setOutline] = useState<EditorialUnit[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState(requestedUnitId ?? '');
  const [readingOnly, setReadingOnly] = useState(true);
  const [extractionPreview, setExtractionPreview] = useState<{ plannedTopics: number; estimatedCredits: number } | null>(null);
  const [materialUnavailable, setMaterialUnavailable] = useState(false);
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [conceptId, setConceptId] = useState("");
  const visibility = useConceptVisibility(materialId);
  const hiddenConceptIds = visibility.hiddenIds;
  const [session, setSession] = useState<StudySession | null>(null);
  const [history, setHistory] = useState<StudySession[]>([]);
  const [loadingSession, setLoadingSession] = useState(false);
  const [answer, setAnswer] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingNodes, setLoadingNodes] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localizing, setLocalizing] = useState(false);
  const [hiddenLocaleNotices, setHiddenLocaleNotices] = useState<string[] | null>(null);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(hiddenLocaleNoticesKey) ?? '[]');
      setHiddenLocaleNotices(Array.isArray(saved) ? saved.filter((value): value is string => typeof value === 'string') : []);
    } catch { setHiddenLocaleNotices([]); }
  }, []);
  const hideLocaleNotice = (key: string) => {
    const next = [...new Set([...(hiddenLocaleNotices ?? []), key])];
    setHiddenLocaleNotices(next);
    try { sessionStorage.setItem(hiddenLocaleNoticesKey, JSON.stringify(next)); } catch { /* The notice still closes for this visit. */ }
  };
  const [dueReviews, setDueReviews] = useState<DueReview[]>([]);
  const restoredSelection = useRef<string | null>(null);
  const activeSelection = useRef("");
  const nodeLoadRequest = useRef(0);
  const currentMaterial = useRef(materialId);
  const pendingFeedback = useRef<string | null>(null);
  activeSelection.current = `${materialId}:${conceptId}`;
  currentMaterial.current = materialId;

  const loadNodes = useCallback(async (id: string) => {
    const requestId = ++nodeLoadRequest.current;
    setLoadingNodes(true);
    try {
      const [data, linkedUnits, hiddenIds] = await Promise.all([
        api.knowledgeMap(id),
        requestedUnitId ? api.outline(id) : Promise.resolve([]),
        loadConceptVisibility(id).catch(() => getHiddenConceptIds(id)),
      ]);
      if (requestId !== nodeLoadRequest.current || id !== currentMaterial.current) return;
      setNodes(data);
      setConceptId((current) => {
        const requestedNode = data.find((node) => node.concept.id === requestedConceptId);
        if (requestedNode) return requestedNode.concept.id;
        const activeData = data.filter((node) => !hiddenIds.includes(node.concept.id));
        const requestedUnit = linkedUnits.find((unit) => unit.id === requestedUnitId);
        const unitNode = requestedUnit && activeData.find((node) => node.concept.sourceOffset !== undefined && node.concept.sourceOffset >= requestedUnit.startOffset && node.concept.sourceOffset < requestedUnit.endOffset);
        if (unitNode) return unitNode.concept.id;
        const currentNode = activeData.find((node) => node.concept.id === current);
        if (currentNode) return current;
        return (activeData.find((node) => node.status === 'REVIEW') ?? activeData.find((node) => node.status === 'READY') ?? activeData[0])?.concept.id ?? "";
      });
    } catch (cause: unknown) {
      if (requestId !== nodeLoadRequest.current || id !== currentMaterial.current) return;
      setNodes([]);
      setConceptId("");
      setError(message(cause, translateRef.current('studyConceptsLoadError')));
    } finally { if (requestId === nodeLoadRequest.current) setLoadingNodes(false); }
  }, [requestedConceptId, requestedUnitId]);

  useEffect(() => {
    void api.dueReviews().then((reviews) => setDueReviews(reviews.filter((review) => !getHiddenConceptIds(review.materialId).includes(review.conceptId)))).catch(() => {});
  }, []);

  useEffect(() => {
    api.materials().then((data) => {
      setMaterials(data);
      setMaterialId(
        requestedMaterialId
          ? (data.some((item) => item.id === requestedMaterialId) ? requestedMaterialId : '')
          : getActiveMaterialId(data.map((item) => item.id)) || data[0]?.id || "",
      );
    })
      .catch((cause: unknown) => setError(message(cause, translateRef.current('studyMaterialsLoadError'))))
      .finally(() => setLoading(false));
  }, [requestedMaterialId]);
  useEffect(() => { if (materialId) saveActiveMaterialId(materialId); }, [materialId]);
  useEffect(() => {
    if (requestedMaterialId || !materials.length) return;
    const sync = () => {
      const saved = getActiveMaterialId(materials.map(({ id }) => id));
      if (saved) setMaterialId((current) => current === saved ? current : saved);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [materials, requestedMaterialId]);

  useEffect(() => {
    if (!materialId) return;
    let active = true;
    pendingFeedback.current = null;
    restoredSelection.current = null;
    setSession(null);
    setHistory([]);
    setMaterial(null);
    setOutline([]);
    setSelectedUnitId(requestedUnitId ?? '');
    setReadingOnly(true);
    setAnswer("");
    setNodes([]);
    setConceptId("");
    setMaterialUnavailable(false);
    void api.material(materialId).then((detail) => {
      if (!active) return;
      setMaterial(detail);
      setReadingOnly(detail.materialKind === 'BOOK' && !requestedConceptId && !requestedReviewId);
    }).catch((cause: unknown) => {
      if (!active) return;
      if (cause instanceof ApiError && cause.status === 404) setMaterialUnavailable(true);
      else setError(message(cause, translateRef.current('studyMaterialLoadError')));
    });
    void api.outline(materialId).then((units) => { if (active) setOutline(units); }).catch(() => {});
    void loadNodes(materialId);
    return () => { active = false; };
  }, [materialId, loadNodes]);

  useEffect(() => {
    if (!materialId || material?.id !== materialId) return;
    let active = true;
    setExtractionPreview(null);
    void api.extractionPreview(materialId).then((preview) => { if (active) setExtractionPreview(preview); }).catch(() => {});
    return () => { active = false; };
  }, [materialId, material?.id, material?.materialKind]);

  const selected = nodes.find((node) => node.concept.id === conceptId);
  const selectedUnit = outline.find((unit) => unit.id === selectedUnitId);
  const chapterNodes = selectedUnit ? nodes.filter((node) => node.concept.sourceOffset !== undefined && node.concept.sourceOffset >= selectedUnit.startOffset && node.concept.sourceOffset < selectedUnit.endOffset) : nodes;
  const words = useMemo(() => answer.trim() ? answer.trim().split(/\s+/).length : 0, [answer]);
  const hasConcepts = nodes.length > 0;
  const refreshSelectedMaterial = useCallback(async () => {
    const [detail, units] = await Promise.all([api.material(materialId), api.outline(materialId)]);
    setMaterial(detail);
    setOutline(units);
    await loadNodes(materialId);
  }, [loadNodes, materialId]);
  const extraction = useMaterialExtraction(materialId, refreshSelectedMaterial);
  const extractionActive = extraction.progress.status === "PENDING" || extraction.progress.status === "PROCESSING";

  const extract = async () => {
    if (!materialId || extraction.enqueueing) return;
    setError("");
    try { await extraction.startExtraction(); void refreshBilling(); }
    catch (cause: unknown) { setError(message(cause, t('studyExtractError'))); }
  };
  const createMaterial = async () => {
    if (!title.trim() || !content.trim()) return;
    setCreating(true); setError("");
    try {
      const material = await api.createMaterial(title.trim(), content.trim(), locale);
      setMaterials((current) => [{ id: material.id, title: material.title, locale: material.locale, createdAt: material.createdAt }, ...current]);
      saveActiveMaterialId(material.id);
      setMaterialId(material.id); setTitle(""); setContent("");
      await api.extractConcepts(material.id);
      void refreshBilling();
    } catch (cause: unknown) { setError(message(cause, t('studyCreateError'))); }
    finally { setCreating(false); }
  };

  const uploadFile = async (file: File, fileTitle: string, materialKind?: MaterialKind) => {
    setCreating(true); setError(""); setUploadProgress(0);
    try {
      const uploaded = await uploadMaterial(file, fileTitle, locale, setUploadProgress, materialKind);
      const all = await api.materials();
      setMaterials(all);
      saveActiveMaterialId(uploaded.id);
      setMaterialId(uploaded.id);
      setTitle(""); setContent("");
    } catch (cause: unknown) { setError(message(cause, t('studyUploadError'))); }
    finally { setCreating(false); setUploadProgress(null); }
  };

  const begin = async () => {
    if (!conceptId) return;
    pendingFeedback.current = null;
    setLoadingSession(true);
    setError("");
    try {
      const s = await api.startSession(conceptId);
      void refreshBilling();
      studyState.saveSession(materialId, conceptId, s.id);
      if (activeSelection.current === `${materialId}:${conceptId}`) {
        setSession(s);
        setHistory((current) => [s, ...current]);
        setAnswer("");
      }
    } catch (cause: unknown) { setError(message(cause, t('studyBeginError'))); }
    finally { setLoadingSession(false); }
  };

  const repeat = () => {
    const approved = history.some((item) => item.state === 'EXPLANATION_PASSED');
    if (approved && !window.confirm(t('repeatConfirm'))) return;
    void begin();
  };

  useEffect(() => {
    if (!selected || selected.concept.materialId !== materialId || loadingNodes || readingOnly) return;
    const key = `${materialId}:${conceptId}`;
    if (restoredSelection.current === key) return;
    restoredSelection.current = key;
    setSession(null);
    setHistory([]);
    setAnswer("");
    setLoadingSession(true);
    void api.conceptSessions(conceptId).then(async (savedSessions) => {
      if (activeSelection.current !== key) return;
      setHistory(savedSessions);
      const restored = savedSessions[0];
      if (restored) {
        if (!restored.attempts.length && (!selected.question || selected.question.text !== restored.question.text)) {
          await begin();
          return;
        }
        studyState.saveSession(materialId, conceptId, restored.id);
        setSession(restored);
        setAnswer(studyState.draft(restored.id));
      } else await begin();
    }).catch((cause: unknown) => {
      if (activeSelection.current === key) setError(message(cause, translateRef.current('studyResumeError')));
    }).finally(() => { if (activeSelection.current === key) setLoadingSession(false); });
  }, [materialId, conceptId, selected, loadingNodes, requestedMaterialId, requestedConceptId, readingOnly]);

  const submit = async (assistance: AnswerAssistance = { assisted: false }) => {
    if (!session) return;
    setError("");
    if (submitting) return;
    setSubmitting(true);
    try {
      const edgeCaseAnswer = session.state === "EXPLANATION_PASSED" && (session.edgeCaseStatus === "READY" || session.edgeCaseStatus === "REVIEW");
      const updated = edgeCaseAnswer ? await api.answerEdgeCase(session.id, answer, assistance) : await api.answer(session.id, answer, assistance);
      if (activeSelection.current !== `${materialId}:${session.conceptId}`) return;
      if (updated.attempts.length > session.attempts.length) pendingFeedback.current = updated.id;
      setSession(updated);
      setHistory((current) => current.map((item) => item.id === updated.id ? updated : item));
      void refreshBilling();
      void api.dueReviews().then(setDueReviews).catch(() => {});
      if (updated.state === 'EXPLANATION_PASSED') {
        setNodes((current) => current.map((node) => node.concept.id === updated.conceptId ? { ...node, status: 'EXPLAINED', edgeCaseStatus: updated.edgeCaseStatus } : node));
        setAnswer("");
        studyState.clearDraft(updated.id);
      }
    } catch (cause: unknown) {
      setError(message(cause, t('studyEvaluateError')));
    } finally { setSubmitting(false); }
  };

  useEffect(() => {
    if (!session || pendingFeedback.current !== session.id) return;
    const feedback = document.getElementById('study-diagnostic');
    if (!feedback) return;
    pendingFeedback.current = null;
    feedback.focus({ preventScroll: true });
    feedback.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }, [session]);

  const changeConcept = (id: string) => {
    pendingFeedback.current = null;
    restoredSelection.current = null;
    setConceptId(id);
    setSession(null);
    setHistory([]);
    setAnswer("");
    setError("");
  };
  const hideConcept = async (id: string, hidden: boolean) => {
    const saved = await visibility.changeVisibility(id, hidden);
    if (saved && hidden && activeSelection.current === `${materialId}:${id}`) changeConcept(chapterNodes.find((node) => node.concept.id !== id && !getHiddenConceptIds(materialId).includes(node.concept.id))?.concept.id ?? '');
  };
  const selectUnit = (id: string) => {
    setSelectedUnitId(id);
    const unit = outline.find((item) => item.id === id);
    const choices = unit ? nodes.filter((node) => node.concept.sourceOffset !== undefined && node.concept.sourceOffset >= unit.startOffset && node.concept.sourceOffset < unit.endOffset) : nodes;
    if (!choices.some((node) => node.concept.id === conceptId)) changeConcept(choices.find((node) => !hiddenConceptIds.includes(node.concept.id))?.concept.id ?? '');
  };
  const changeAnswer = (value: string) => {
    setAnswer(value);
    if (session) studyState.saveDraft(session.id, value);
  };

  const localize = async () => {
    if (!materialId || localizing) return;
    setLocalizing(true); setError("");
    try {
      await api.localizeMaterial(materialId, locale);
      setMaterials((current) => current.map((item) => item.id === materialId ? { ...item, locale } : item));
      await loadNodes(materialId);
      void refreshBilling();
    } catch (cause: unknown) {
      setError(message(cause, t('studyLocalizeError')));
    } finally { setLocalizing(false); }
  };

  useRealtimeRefresh((_change) => {
    void api.materials().then(setMaterials).catch(() => {})
    if (materialId) {
      void api.material(materialId).then(setMaterial).catch(() => {})
      void loadNodes(materialId)
    }
    void refreshBilling()
  });

  let extractionStatus = locale === 'pt-BR' ? 'Nenhum conceito extraído' : 'No concepts extracted';
  if (hasConcepts) extractionStatus = locale === 'pt-BR' ? `${nodes.length} ${nodes.length === 1 ? 'conceito disponível' : 'conceitos disponíveis'}` : `${nodes.length} concept${nodes.length === 1 ? '' : 's'} available`;
  if (extraction.progress.status === 'FAILED') extractionStatus = locale === 'pt-BR' ? 'Extração não concluída' : 'Extraction incomplete';
  if (extractionActive) extractionStatus = locale === 'pt-BR' ? 'Extração em andamento' : 'Extraction in progress';

  let extractAction = t('extractContext');
  if (hasConcepts) extractAction = locale === 'pt-BR' ? 'Refazer extração' : 'Extract again';
  if (extraction.progress.status === 'FAILED') extractAction = locale === 'pt-BR' ? 'Tentar extrair novamente' : 'Retry extraction';
  if (extraction.enqueueing) extractAction = t('extractingQueue');

  if (loading) return <LoadingSkeleton />;
  if (error && !materials.length) return <section className="empty-state"><h1>{t('studyBackendUnavailable')}</h1><p>{error}</p></section>;
  if (materialUnavailable || (requestedMaterialId && !materials.some(({ id }) => id === requestedMaterialId))) return <section className="empty-state" role="alert"><h1>{locale === 'pt-BR' ? 'Referência indisponível' : 'Reference unavailable'}</h1><p>{locale === 'pt-BR' ? 'O material desta tarefa não está mais disponível. Escolha outra fonte na biblioteca.' : 'The material for this task is no longer available. Choose another source in the library.'}</p><Link href="/library">{locale === 'pt-BR' ? 'Abrir biblioteca' : 'Open library'}</Link></section>;
  if (!materials.length) return <section className="onboarding"><div className="onboarding-shell"><header className="onboarding-intro"><span className="eyebrow">{t('workspaceReady')}</span><h1>{t('addFirstMaterial')}</h1><p>{t('onboardingDescription')}</p><div className="onboarding-outcome"><span className="onboarding-outcome-rule" aria-hidden="true" /><span>{t('extractStepDescription')} {t('explainStepDescription')}</span></div></header><MaterialForm title={title} content={content} creating={creating} uploadProgress={uploadProgress} onTitleChange={setTitle} onContentChange={setContent} onSubmit={createMaterial} onUpload={uploadFile} error={error} /></div></section>;

  return <>
    <h1 className="sr-only">{t('navStudy')}</h1>
    <div className="study-view-nav" role="group" aria-label={locale === 'pt-BR' ? 'Área de estudo' : 'Study area'}>
      <button type="button" className={!showRecord ? 'active' : ''} aria-pressed={!showRecord} onClick={() => setShowRecord(false)}><Icon name="book" /><span><strong>{locale === 'pt-BR' ? 'Perguntas' : 'Questions'}</strong><small>{locale === 'pt-BR' ? 'Estude e responda' : 'Study and answer'}</small></span></button>
      <button type="button" className={showRecord ? 'active' : ''} aria-pressed={showRecord} onClick={() => setShowRecord(true)}><Icon name="clock" /><span><strong>{locale === 'pt-BR' ? 'Histórico e lacunas' : 'History and gaps'}</strong><small>{locale === 'pt-BR' ? 'Veja respostas, feedback e o que revisar' : 'Review answers, feedback, and gaps'}</small></span></button>
    </div>
    {showRecord ? <LearningAnalysis selectedMaterialId={materialId} embedded /> : <>
    <section className="study-material-area" aria-label={locale === 'pt-BR' ? 'Material de estudo' : 'Study material'}>
    <section className="live-toolbar">
      <div className="study-controls">
        <SelectField label={t('material')} icon="document" value={materialId} disabled={creating} options={materials.map((item) => ({ value: item.id, label: item.title }))} onValueChange={(id) => { setError(""); saveActiveMaterialId(id); setMaterialId(id); }} />
        {material && <SelectField
          label={locale === 'pt-BR' ? 'Tipo de material' : 'Material type'}
          value={material.materialKind ?? 'TEXT'}
          options={[{ value: 'BOOK', label: locale === 'pt-BR' ? 'Livro' : 'Book' }, { value: 'ARTICLE', label: locale === 'pt-BR' ? 'Artigo' : 'Article' }, { value: 'TEXT', label: locale === 'pt-BR' ? 'Texto' : 'Text' }]}
          onValueChange={(value) => {
            if (value !== 'BOOK' && value !== 'ARTICLE' && value !== 'TEXT') return;
            void api.updateMaterialKind(material.id, value).then((updated) => {
              setMaterial(updated);
              setMaterials((current) => current.map((item) => item.id === updated.id ? { ...item, materialKind: updated.materialKind } : item));
            }).catch((cause: unknown) => setError(message(cause, locale === 'pt-BR' ? 'Não foi possível atualizar o tipo de material.' : 'Could not update the material type.')));
          }}
        />}
      </div>
      {material && <div className="study-extract-row">
        <div className="study-extract-status" role="status"><Icon name={extraction.progress.status === 'FAILED' ? 'warning' : hasConcepts ? 'check' : 'idea'} /><span>{extractionStatus}</span></div>
        <div className="study-extract-action">
          {!extractionActive && <span>{extractionPreview ? locale === 'pt-BR' ? `${extractionPreview.plannedTopics ? `${extractionPreview.plannedTopics} tópicos · ` : ''}~${extractionPreview.estimatedCredits} créditos de IA` : `${extractionPreview.plannedTopics ? `${extractionPreview.plannedTopics} topics · ` : ''}~${extractionPreview.estimatedCredits} AI credits` : locale === 'pt-BR' ? 'Usa créditos de IA' : 'Uses AI credits'}</span>}
          {extractionActive ? <ActionButton variant="secondary" size="small" onClick={() => void extraction.cancelExtraction()} disabled={extraction.cancelling}>{extraction.cancelling ? t('extractionCancelling') : t('extractionCancel')}</ActionButton> : <ActionButton variant={hasConcepts ? 'secondary' : 'primary'} size="small" onClick={() => void extract()} disabled={extraction.enqueueing || extraction.checking || loadingNodes}>{extractAction}</ActionButton>}
        </div>
      </div>}
    </section>
    {selected && !readingOnly && selected.concept.generatedLocale !== locale && hiddenLocaleNotices !== null && !hiddenLocaleNotices.includes(`${selected.concept.id}:${locale}`) && <div className="localize-notice"><section className="localize-callout"><Icon name="warning" /><div><strong>{t('localizeTitle')}</strong><span>{t('localizeDescription')}</span></div><ActionButton variant="secondary" disabled={localizing} onClick={() => void localize()}>{localizing ? t('localizing') : t('localizeAction')}</ActionButton></section><ActionButton variant="ghost" size="small" className="localize-hide" onClick={() => hideLocaleNotice(`${selected.concept.id}:${locale}`)}><Icon name="eyeOff" />{locale === 'pt-BR' ? 'Ocultar aviso' : 'Hide notice'}</ActionButton></div>}
    <details className="material-creator">
      <summary><span><Icon name="document" />{t('addMaterial')}</span><small>Texto, PDF, Markdown ou TXT <Icon name="chevron" /></small></summary>
      <MaterialForm title={title} content={content} creating={creating} uploadProgress={uploadProgress} onTitleChange={setTitle} onContentChange={setContent} onSubmit={createMaterial} onUpload={uploadFile} error="" compact />
    </details>
    </section>
    {material && <ChapterWorkspace key={material.id} material={material} outline={outline} selectedUnitId={selectedUnitId} onSelectUnit={selectUnit} onOutlineChange={setOutline} onReadingChange={setReadingOnly} onStartQuestions={() => setReadingOnly(false)} />}
    {dueReviews.length > 0 && <section className="study-due-reviews" aria-labelledby="study-due-title"><div><span className="eyebrow">{locale === 'pt-BR' ? 'Retomada' : 'Recall'}</span><strong id="study-due-title">{locale === 'pt-BR' ? `${dueReviews.length} ${dueReviews.length === 1 ? 'revisão disponível' : 'revisões disponíveis'}` : `${dueReviews.length} review${dueReviews.length === 1 ? '' : 's'} due`}</strong><small>{locale === 'pt-BR' ? 'Sugestões até você começar. A conclusão de uma tarefa não altera as evidências.' : 'Suggestions until you start. Completing a task does not change evidence.'}</small></div><div>{dueReviews.slice(0, 3).map((review) => <Link key={review.id} href={`/study?material=${review.materialId}&concept=${review.conceptId}&review=${review.id}`}>{review.conceptName}<small>{review.materialTitle}</small></Link>)}</div></section>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <ConceptVisibilityNotice legacyCount={visibility.legacyIds.length} error={visibility.error} saving={visibility.saving} onImport={visibility.importLegacy} onRetry={visibility.reload} />
    {hasConcepts && (extractionActive || extraction.progress.status === 'FAILED') && <section className="extraction-partial" aria-live="polite"><div><strong>{extractionActive ? locale === 'pt-BR' ? 'Nova extração em andamento' : 'New extraction in progress' : locale === 'pt-BR' ? 'Extração interrompida' : 'Extraction stopped'}</strong><p>{extraction.progress.status === 'FAILED' ? extraction.progress.error || (locale === 'pt-BR' ? 'Tente extrair novamente no cartão do material.' : 'Retry extraction in the material card.') : locale === 'pt-BR' ? 'Você pode continuar estudando os conceitos atuais até a nova lista ficar pronta.' : 'You can keep studying the current concepts until the new list is ready.'}</p></div></section>}
    <div className="study-work-layout">
      {!readingOnly && (!hasConcepts && (extractionActive || extraction.progress.status === "FAILED") ? <ExtractionProgressCard progress={extraction.progress} connectionLost={extraction.connectionLost} /> : <div className={`workspace-grid study-only ${hasConcepts ? "concepts-ready" : ""}`}><section className="study-pane">{hasConcepts && <div className="study-question-controls"><ConceptBrowser key={`${materialId}:${selectedUnitId}`} nodes={chapterNodes} hiddenIds={hiddenConceptIds} savingVisibility={visibility.saving} selectedId={conceptId} onSelect={changeConcept} onHide={hideConcept} />{session?.conceptId === conceptId && <ActionButton variant="secondary" onClick={repeat} disabled={!selected || loadingSession}>{t('repeatConcept')}</ActionButton>}</div>}{session?.conceptId === conceptId ? <SessionView session={session} history={history} material={material} outline={outline} answer={answer} words={words} onAnswerChange={changeAnswer} onSubmit={submit} selectedNode={selected} submitting={submitting} onRetry={(assistance) => void submit(assistance)} error={error} reviewId={requestedReviewId ?? undefined} onRequestEdgeCase={async () => { if (!session) return; setSubmitting(true); setError(""); try { const updated = await api.requestEdgeCase(session.id); setSession(updated); setNodes((current) => current.map((node) => node.concept.id === updated.conceptId ? { ...node, edgeCaseStatus: updated.edgeCaseStatus } : node)); void refreshBilling(); } catch (cause: unknown) { setError(message(cause, t('studyEdgeError'))); } finally { setSubmitting(false); } }} /> : hasConcepts && selected ? <div className="study-loading" role="status"><p>{loadingSession ? t('loadingQuestion') : locale === 'pt-BR' ? 'A pergunta ainda não foi carregada.' : 'The question has not loaded yet.'}</p>{!loadingSession && <><small>{locale === 'pt-BR' ? 'Uma nova tentativa usa 1 crédito de IA.' : 'Another attempt uses 1 AI credit.'}</small><ActionButton variant="secondary" onClick={() => void begin()}>{t('retry')}</ActionButton></>}</div> : <section className="empty-state compact"><Icon name="brain" /><h1>{hasConcepts ? chapterNodes.length === 0 ? locale === 'pt-BR' ? 'Nenhum conceito localizado nesta seção' : 'No concepts located in this section' : locale === 'pt-BR' ? 'Todos os conceitos estão ocultos' : 'All concepts are hidden' : t('contextNotExtracted')}</h1><p>{hasConcepts ? chapterNodes.length === 0 ? locale === 'pt-BR' ? 'Leia a fonte ou escolha Todos os conceitos. Conceitos sem localização confiável aparecem apenas na lista completa.' : 'Read the source or choose All concepts. Concepts without reliable locations appear only in the complete list.' : locale === 'pt-BR' ? 'Abra Ocultos acima para restaurar um conceito.' : 'Open Hidden above to restore a concept.' : t('contextNotExtractedDescription')}</p></section>}</section></div>)}
    </div>
    </>}
  </>;
}

export function SessionView({ session, history = [], material, outline = [], answer, words, onAnswerChange, onSubmit, selectedNode, submitting, onRetry, error, onRequestEdgeCase, reviewId }: { session: StudySession; history?: StudySession[]; material?: Material | null; outline?: EditorialUnit[]; answer: string; words: number; onAnswerChange: (value: string) => void; onSubmit: (assistance: AnswerAssistance) => void; selectedNode: KnowledgeNode | undefined; submitting: boolean; onRetry: (assistance: AnswerAssistance) => void; error: string; onRequestEdgeCase: () => Promise<void>; reviewId?: string }) {
  const { locale, t } = useI18n();
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpOpened, setHelpOpened] = useState(false);
  const [sourceOpened, setSourceOpened] = useState(false);
  const [guidanceAssistance, setGuidanceAssistance] = useState<AnswerAssistance | null>(null);
  const [level, setLevel] = useState<'EXPLAIN' | 'REASONING' | 'APPLICATION' | 'CHALLENGE' | 'RETENTION'>(reviewId ? 'RETENTION' : 'EXPLAIN');
  const activityPickerRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => { setHelpOpen(false); setHelpOpened(false); setSourceOpened(false); setGuidanceAssistance(null); setLevel(reviewId ? 'RETENTION' : 'EXPLAIN'); }, [session.id, reviewId]);
  const initialGuidance = level === 'EXPLAIN' ? guidanceAssistance : null;
  const assistance: AnswerAssistance = {
    assisted: helpOpened || sourceOpened || initialGuidance?.assisted === true,
    assistanceLevel: Math.max(sourceOpened ? 3 : helpOpened ? 2 : 0, initialGuidance?.assistanceLevel ?? 0),
    hintsUsed: [...new Set([...(initialGuidance?.hintsUsed ?? []), ...(helpOpened ? ['concept-summary'] : []), ...(sourceOpened ? ['source-excerpt'] : [])])],
    solutionRevealed: initialGuidance?.solutionRevealed ?? false,
  };
  const explanationView = level === 'EXPLAIN' || level === 'CHALLENGE';
  const edgeActive = level === 'CHALLENGE' && session.state === "EXPLANATION_PASSED" && (session.edgeCaseStatus === "READY" || session.edgeCaseStatus === "REVIEW");
  const latest = explanationView ? session.attempts.filter((attempt) => level === 'CHALLENGE' ? attempt.stage !== 'INITIAL' : attempt.stage === 'INITIAL').at(-1) : undefined;
  const completed = session.state === "EXPLANATION_PASSED";
  const statusLabel = latest?.evaluation.status === 'PASSED' ? t('statusPassed') : latest?.evaluation.status === 'INCOMPLETE' ? t('statusIncomplete') : t('statusLogicalBreak');
  const activityOptions: Array<{ value: typeof level; label: string; description: string }> = [
    { value: 'EXPLAIN', label: locale === 'pt-BR' ? 'Explicar' : 'Explain', description: locale === 'pt-BR' ? 'Explique a ideia com suas palavras e use o trecho como evidência.' : 'Explain the idea in your own words and support it with the passage.' },
    { value: 'REASONING', label: locale === 'pt-BR' ? 'Raciocinar' : 'Reason', description: locale === 'pt-BR' ? 'Ligue as premissas à conclusão e identifique limites do trecho.' : 'Connect premises to the conclusion and identify the passage’s limits.' },
    { value: 'APPLICATION', label: locale === 'pt-BR' ? 'Aplicar' : 'Apply', description: locale === 'pt-BR' ? 'Use a ideia em um caso concreto e justifique o resultado.' : 'Use the idea in a concrete case and justify the result.' },
    { value: 'RETENTION', label: locale === 'pt-BR' ? 'Retomar de memória' : 'Recall from memory', description: locale === 'pt-BR' ? 'Reconstrua a ideia sem consultar o material; pode ser uma revisão programada.' : 'Reconstruct the idea without looking at the source; this can be a scheduled review.' },
    ...(completed ? [{ value: 'CHALLENGE' as const, label: locale === 'pt-BR' ? 'Desafiar' : 'Challenge', description: locale === 'pt-BR' ? 'Teste um limite da ideia após uma explicação aprovada.' : 'Test a boundary of the idea after an approved explanation.' }] : []),
  ];
  const currentActivity = activityOptions.find((option) => option.value === level) ?? activityOptions[0]!;
  const activityPicker = <details className="study-activity-picker" ref={activityPickerRef}>
    <summary><span className="study-activity-heading">{locale === 'pt-BR' ? 'Atividade' : 'Activity'}</span><strong>{currentActivity.label}</strong><span className="study-activity-action">{locale === 'pt-BR' ? 'Alterar' : 'Change'} <Icon name="chevron" /></span></summary>
    <div className="study-activity-options">{activityOptions.map((option) => <button type="button" aria-pressed={option.value === level} key={option.value} onClick={() => { setLevel(option.value); if (option.value === 'CHALLENGE' && session.edgeCaseStatus === 'NOT_REQUESTED') void onRequestEdgeCase(); if (activityPickerRef.current) activityPickerRef.current.open = false; }}><strong>{option.label}</strong><small>{option.description}</small>{option.value === level && <><Icon name="check" /><span className="sr-only">{locale === 'pt-BR' ? 'Atividade atual' : 'Current activity'}</span></>}</button>)}</div>
  </details>;
  const questionTools = selectedNode && <div className="study-question-tools">
    <ActionButton variant="secondary" className="concept-help-toggle" aria-expanded={helpOpen} aria-controls={`concept-help-${session.id}`} onClick={() => setHelpOpen((open) => { if (!open) setHelpOpened(true); return !open; })}><Icon name="idea" />{helpOpen ? t('hideConceptHelp') : t('showConceptHelp')}</ActionButton>
    <SourceViewerBoundary key={`${selectedNode.concept.id}:${material?.id ?? ''}`} fallback={t(material?.sourceType === 'PDF' ? 'pdfUnavailable' : 'studyMaterialLoadError')}><SourceDisclosure material={material} outline={outline} node={selectedNode} onOpen={() => setSourceOpened(true)} /></SourceViewerBoundary>
    <section className="concept-summary" id={`concept-help-${session.id}`} hidden={!helpOpen}><header><span><Icon name="idea" />{t('conceptContext')}</span></header><h3>{selectedNode.concept.name}</h3><p>{selectedNode.concept.description}</p>{selectedNode.concept.fundamentalPremises.length > 0 && <ul>{selectedNode.concept.fundamentalPremises.map((premise, index) => <li key={`${index}-${premise}`}>{premise}</li>)}</ul>}</section>
  </div>;
  return <>
    <div className="study-activity-work">
    {explanationView && <section className="prompt-card">
      {activityPicker}
      <div className="eyebrow"><span className="challenge">{level === 'CHALLENGE' ? t('edgeChallenge') : level === 'EXPLAIN' ? t('nodeChallenge') : locale === 'pt-BR' ? 'Pergunta de estudo' : 'Study question'}</span></div>
      {reviewId && <p className="review-mode-note"><Icon name="clock" />{locale === 'pt-BR' ? 'Revisão programada. Tente recordar sem consultar a fonte; se precisar de ajuda, ela será registrada e o próximo intervalo não será ampliado.' : 'Scheduled review. Try to recall without the source; if you need help, it will be recorded and the next interval will not expand.'}</p>}
      {explanationView && <h2>{level === 'CHALLENGE' ? session.edgeCaseChallenge?.question ?? (submitting ? t('preparing') : t('prepareEdge')) : session.question.text}</h2>}
      {level === 'EXPLAIN' && <StudyGuidance key={session.id} sessionId={session.id} disabled={submitting || completed} onAssistance={setGuidanceAssistance} />}
      {questionTools}
      {edgeActive && session.edgeCaseChallenge && <p className="edge-scenario">{session.edgeCaseChallenge.scenario}</p>}
      {explanationView && <InfoNote>{edgeActive ? t('testLimits') : t('explainMechanism')} {t('minimumAnswer')}</InfoNote>}
    </section>}
    {explanationView && (!completed || edgeActive ? <section className="answer-card"><header><h2>{edgeActive ? t('yourEdgeAnswer') : t('yourExplanation')}</h2><p>{words} {t('words')}</p></header><textarea aria-label={edgeActive ? t('yourEdgeAnswer') : t('yourExplanation')} value={answer} maxLength={MAX_STUDY_ANSWER_LENGTH} onChange={(event) => onAnswerChange(event.target.value)} rows={8} placeholder={t('answerPlaceholder')} /><footer><span>{t('groundedDiagnostic')}</span><div className="answer-actions"><ActionButton variant="primary" disabled={answer.trim().length < MIN_EXPLANATION_LENGTH || submitting} onClick={() => onSubmit(assistance)}><Icon name="sparkles" />{submitting ? t('evaluating') : t('validateAnswer')}</ActionButton>{error && <ActionButton variant="secondary" onClick={() => onRetry(assistance)}>{t('retry')}</ActionButton>}</div></footer></section> : <section className="completion-card"><Icon name="sparkles" /><div><span>{level === 'CHALLENGE' ? t('edgeChallenge') : t('explanationComplete')}</span><h2>{level === 'CHALLENGE' ? session.edgeCaseStatus === 'PASSED' ? t('edgePassed') : t('prepareEdge') : t('explanationPassed')}</h2><p>{t('edgeOptional')}</p></div>{session.edgeCaseStatus === "NOT_REQUESTED" && <ActionButton variant="secondary" disabled={submitting} onClick={() => { setLevel('CHALLENGE'); void onRequestEdgeCase(); }}>{submitting ? t('preparing') : t('prepareEdge')}</ActionButton>}</section>)}
    {selectedNode && !explanationView && <StudyDepth key={`${selectedNode.concept.id}:${level}:${session?.id ?? ''}`} node={selectedNode} activity={level} reviewId={reviewId} questionVariant={reviewId ? 1 : session?.question.bundleVariant ?? 0} questionTools={questionTools} activityPicker={activityPicker} conceptHelpOpened={helpOpened} sourceOpened={sourceOpened} />}
    </div>
    {error && level === 'CHALLENGE' && <p role="alert">{error}</p>}
    {latest && <section id="study-diagnostic" className="diagnostic-card concise" tabIndex={-1}><header><h2>{t('diagnostic')}</h2><small className={latest.evaluation.status.toLowerCase()}>{statusLabel}</small></header><AttemptAssistanceNote attempt={latest} /><div className="diagnostic-points"><article><strong>{t('correctPoint')}</strong><p>{latest.evaluation.strength ?? latest.evaluation.feedback}</p></article>{latest.evaluation.status !== 'PASSED' && <article><strong>{t('missingPoint')}</strong><p>{latest.evaluation.gap ?? latest.evaluation.logicalBreak ?? latest.evaluation.missingPremises[0] ?? latest.evaluation.feedback}</p></article>}<article><strong>{t('nextStep')}</strong>{selectedNode && <span className="next-step-concept">{t('concept')}: {selectedNode.concept.name}</span>}<p>{latest.evaluation.nextAction ?? latest.evaluation.feedback}</p></article></div>{session.edgeCaseStatus !== "NOT_REQUESTED" && <div className="edge-case-status"><Icon name="warning" /><div><span>{t('edgeChallenge')}</span><p>{session.edgeCaseChallenge?.question}</p></div></div>}</section>}
    {history.some((item) => item.attempts.length > 0) && <details className="study-history"><summary>{t('savedExplanations')} ({history.filter((item) => item.attempts.length > 0).length})</summary><div>{history.filter((item) => item.attempts.length > 0).map((item) => <article key={item.id}><h3>{new Date(item.createdAt).toLocaleDateString(locale)} · {item.state === 'EXPLANATION_PASSED' ? t('statusPassed') : t('statusIncomplete')}</h3><p>{item.question.text}</p>{item.attempts.map((attempt, index) => <div key={`${item.id}-${index}`}><strong>{attempt.stage === 'INITIAL' ? t('yourExplanation') : t('yourEdgeAnswer')}</strong><p>{attempt.answer}</p><strong>{t('diagnostic')}</strong><p>{attempt.evaluation.feedback}</p><AttemptAssistanceNote attempt={attempt} /></div>)}</article>)}</div></details>}
  </>;
}

function AttemptAssistanceNote({ attempt }: { attempt: Pick<Attempt, 'assisted' | 'solutionRevealed'> }) {
  const { locale } = useI18n();
  if (attempt.solutionRevealed) return <p className="tip">{locale === 'pt-BR' ? 'Resposta comentada revelada · resposta assistida.' : 'Worked answer revealed · assisted answer.'}</p>;
  if (attempt.assisted === undefined) return null;
  return <p className="tip">{attempt.assisted ? locale === 'pt-BR' ? 'Resposta com ajuda.' : 'Answer with help.' : locale === 'pt-BR' ? 'Resposta sem ajuda declarada.' : 'Answer without declared help.'}</p>;
}

function SourceDisclosure({ material, outline, node, onOpen }: { material?: Material | null; outline: EditorialUnit[]; node: KnowledgeNode; onOpen?: () => void }) {
  const { t } = useI18n();
  const openRequested = useSearchParams()?.get('source') === '1';
  const [open, setOpen] = useState(openRequested);
  const offset = node.concept.sourceOffset ?? material?.content.indexOf(node.concept.sourceExcerpt) ?? 0;
  const unit = outline.find((item) => item.startOffset <= offset && offset < item.endOffset);
  const sourceAvailable = Boolean(material && (material.sourceType === 'PDF' || offset >= 0 && material.content.slice(offset, offset + node.concept.sourceExcerpt.length) === node.concept.sourceExcerpt));
  return <details className="source-disclosure" open={open} onToggle={(event) => { setOpen(event.currentTarget.open); if (event.currentTarget.open) onOpen?.(); }}><summary><Icon name="book" /><span>{t('readSource')}</span><Icon name="chevron" /></summary>{open && (sourceAvailable && material ? material.sourceType === 'PDF' ? <PdfBookViewer materialId={material.id} title={material.title} excerpt={node.concept.sourceExcerpt} sourceOffset={offset} contentLength={material.content.length} outlinePage={unit?.pageNumber ?? undefined} /> : <SourceReader material={material} outline={outline} node={node} /> : <p role="status">{material ? material.locale === 'pt-BR' ? 'Trecho de origem indisponível nesta versão do material.' : 'Source passage unavailable in this version of the material.' : t('checkingMaterial')}</p>)}</details>;
}

function SourceReader({ material, outline, node }: { material?: Material | null; outline: EditorialUnit[]; node: KnowledgeNode }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const excerpt = node.concept.sourceExcerpt;
  if (!material) return <p className="study-loading" role="status">{t('checkingMaterial')}</p>;
  const content = material.content;
  const offset = node.concept.sourceOffset ?? content.indexOf(excerpt);
  const position = Math.max(0, offset);
  const unit = outline.find((item) => item.startOffset <= position && position < item.endOffset);
  const unitStart = unit?.startOffset ?? 0;
  const unitEnd = unit?.endOffset ?? content.length;
  const windowStart = Math.max(unitStart, position - 4000);
  const windowEnd = Math.min(unitEnd, position + Math.max(4000, excerpt.length));
  const expandedStart = unitEnd - unitStart <= 24000 ? unitStart : Math.max(unitStart, position - 12000);
  const expandedEnd = Math.min(unitEnd, expandedStart + 24000);
  const start = expanded ? expandedStart : windowStart;
  const end = expanded ? expandedEnd : windowEnd;
  const passage = content.slice(start, end);
  const selectedStart = content.slice(position, position + excerpt.length) === excerpt ? position - start : passage.indexOf(excerpt);
  const selectedEnd = selectedStart + excerpt.length;
  let cursor = 0;
  const readable = (value: string) => value.replace(/([^\n])\n([^\n])/g, '$1 $2');
  return <article className="source-reader"><header><span>{t('sourceFromMaterial')}</span><h4>{unit?.title ?? material.title}</h4>{unit?.pageNumber && <small>{t('sourcePage')} {unit.pageNumber}</small>}</header>{start > unitStart && <span className="source-reader-ellipsis" aria-hidden="true">…</span>}<div className="source-reader-text">{passage.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => {
    const paragraphStart = passage.indexOf(paragraph, cursor);
    cursor = paragraphStart + paragraph.length;
    const markStart = Math.max(0, selectedStart - paragraphStart);
    const markEnd = Math.min(paragraph.length, selectedEnd - paragraphStart);
    return <p key={index}>{selectedStart >= 0 && markEnd > markStart ? <>{readable(paragraph.slice(0, markStart))}<mark>{readable(paragraph.slice(markStart, markEnd))}</mark>{readable(paragraph.slice(markEnd))}</> : readable(paragraph)}</p>;
  })}</div>{end < unitEnd && <span className="source-reader-ellipsis" aria-hidden="true">…</span>}{(windowStart > unitStart || windowEnd < unitEnd) && <ActionButton variant="secondary" onClick={() => setExpanded((value) => !value)}>{expanded ? t('showLessSource') : t('showFullSection')}</ActionButton>}</article>;
}

function ExtractionProgressCard({ progress, connectionLost }: { progress: ExtractionProgress; connectionLost: boolean }) {
  const { t } = useI18n();
  const failed = progress.status === "FAILED";
  const [titleKey, descriptionKey] = extractionStageKeys[progress.stage];
  const title = t(titleKey);
  const failureMessage = progress.error?.trim() || t('extractionFailedDescription');
  const stages = [
    { key: 'PREPARING', label: t('extractionPreparingStage') }, { key: 'EXTRACTING', label: t('extractionExtractingStage') }, { key: 'REDUCING', label: t('extractionReducingStage') },
  ] as const;
  const currentStage = Math.max(0, stages.findIndex(({ key }) => key === progress.stage));
  return <section className={`extraction-progress ${failed ? "failed" : "active"}`} aria-live="polite"><div className="processing-symbol"><Icon name={failed ? "warning" : "brain"} /><i /></div><div className="progress-copy"><span className="eyebrow">{t('extractionHeading')}</span><h2>{failed ? t('extractionFailed') : title}</h2><p>{failed ? failureMessage : t(descriptionKey)}</p></div>{!failed && <><ol className="extraction-stages" aria-label={t('extractionStages')}>{stages.map((stage, index) => <li key={stage.key} className={index < currentStage ? 'done' : index === currentStage ? 'current' : ''}><i aria-hidden="true" /><span>{stage.label}</span></li>)}</ol><div className="progress-track indeterminate" role="progressbar" aria-label={`${title}. ${t('extractionInProgress')}`}><i /></div><p className="progress-note">{t('extractionWhileWaiting')}</p>{connectionLost && <p className="connection-note">{t('extractionConnectionLost')}</p>}</>}</section>;
}

export function MaterialForm({ title, content, creating, uploadProgress, onTitleChange, onContentChange, onSubmit, onUpload, error, compact = false }: { title: string; content: string; creating: boolean; uploadProgress: number | null; error: string; compact?: boolean; onTitleChange: (value: string) => void; onContentChange: (value: string) => void; onSubmit: () => void; onUpload: (file: File, title: string, materialKind?: MaterialKind) => Promise<void> }) {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<'text' | 'file'>('text');
  const [file, setFile] = useState<File | null>(null);
  const [materialKind, setMaterialKind] = useState<MaterialKind | ''>('');
  return <section className={`material-form ${compact ? "compact-form" : ""}`}>
    <div><span className="eyebrow">{t('studyBase')}</span><h1>{compact ? t('addMaterial') : t('startWithMaterial')}</h1><p>{t('materialFormDescription')}</p></div>
    <div className="material-mode" role="group" aria-label={t('addMaterial')}><button type="button" className={mode === 'text' ? 'selected' : ''} onClick={() => setMode('text')}>{t('pasteText')}</button><button type="button" className={mode === 'file' ? 'selected' : ''} onClick={() => setMode('file')}>{t('uploadFile')}</button></div>
    <label className="title-field">{t('title')}{mode === 'file' && <small>{t('optionalFilename')}</small>}<input value={title} maxLength={MAX_MATERIAL_TITLE_LENGTH} onChange={(event) => onTitleChange(event.target.value)} placeholder={t('titlePlaceholder')} /></label>
    {mode === 'text' ? <label>{t('content')}<textarea value={content} maxLength={MAX_PASTED_MATERIAL_LENGTH} onChange={(event) => onContentChange(event.target.value)} placeholder={t('contentPlaceholder')} rows={8} /></label> : <label>{t('file')}<input type="file" accept=".pdf,.md,.markdown,.txt,application/pdf,text/markdown,text/plain" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><small>{t('fileHelp')}</small></label>}
    {mode === 'file' && <SelectField label={locale === 'pt-BR' ? 'Tipo de material' : 'Material type'} value={materialKind} options={[{ value: '', label: locale === 'pt-BR' ? 'Detectar pela estrutura' : 'Detect from structure' }, { value: 'BOOK', label: locale === 'pt-BR' ? 'Livro' : 'Book' }, { value: 'ARTICLE', label: locale === 'pt-BR' ? 'Artigo' : 'Article' }, { value: 'TEXT', label: locale === 'pt-BR' ? 'Texto' : 'Text' }]} onValueChange={(value) => { if (value === '' || value === 'BOOK' || value === 'ARTICLE' || value === 'TEXT') setMaterialKind(value); }} />}
    {uploadProgress !== null && <div className="upload-progress" role="status">{uploadProgress < 100 ? `${t('uploadSending')}: ${uploadProgress}%` : t('uploadReceived')}<progress value={uploadProgress} max={100} /></div>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <ActionButton variant="primary" onClick={() => mode === 'file' ? file && void onUpload(file, title, materialKind || undefined) : onSubmit()} disabled={creating || (mode === 'text' ? !title.trim() || !content.trim() : !file)}>{creating ? t('savingQueue') : mode === 'file' ? t('uploadExtract') : t('createExtract')}</ActionButton>
  </section>;
}
