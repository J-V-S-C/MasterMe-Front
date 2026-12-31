import { reportApiRequest } from '../observability/client-observability';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MIB } from '../validation/input-limits';
export { MAX_UPLOAD_BYTES } from '../validation/input-limits';

export type SupportedLocale = 'pt-BR' | 'en-US';
export type MaterialKind = 'BOOK' | 'ARTICLE' | 'TEXT';
export type MaterialSummary = {
  id: string;
  title: string;
  locale: SupportedLocale;
  createdAt: string;
  sourceType?: 'TEXT' | 'PDF' | 'EPUB' | 'MARKDOWN' | 'TXT';
  materialKind?: MaterialKind;
};
export type Material = MaterialSummary & { content: string };
export type EvaluationStatus = 'PASSED' | 'LOGICAL_BREAK' | 'INCOMPLETE';
export type AnswerAssistance = {
  assisted: boolean;
  assistanceLevel?: number;
  hintsUsed?: string[];
  solutionRevealed?: boolean;
};
export type StudyGuidanceLevel = 1 | 2 | 3;
export type StudyGuidanceView = {
  level: StudyGuidanceLevel;
  hints: Array<{ text: string; sourceQuote: string }>;
  workedExample: {
    steps: Array<{ text: string; sourceQuote: string }>;
    conclusion: string;
  } | null;
  assistance: AnswerAssistance;
};
export type Attempt = {
  stage: 'INITIAL' | 'EDGE_CASE_REPLY' | 'STRESS_REPLY';
  answer: string;
  evaluation: {
    status: EvaluationStatus;
    missingPremises: string[];
    logicalBreak: string | null;
    feedback: string;
    strength?: string;
    gap?: string | null;
    nextAction?: string;
    evidenceQuote?: string | null;
  };
  assisted?: boolean;
  assistanceLevel?: number;
  hintsUsed?: string[];
  solutionRevealed?: boolean;
  createdAt: string;
};
export type InstructionPurpose = 'RECALL' | 'EXPLAIN' | 'PREDICT' | 'COMPARE' | 'APPLY' | 'EDGE_CASE' | 'PREQUESTION' | 'FREE_RECALL' | 'ELABORATE' | 'TEACH_BACK' | 'FADED_EXAMPLE' | 'MNEMONIC' | 'DIAGRAM';
export type InstructionQuestion = {
  id: string; materialId: string; conceptId: string; purpose: InstructionPurpose;
  difficulty: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED';
  prompt: string; objective: string; uncertainty: string; promptVersion: string;
  selfReported: boolean; sourceExcerpt: string; sourceOffset: number | null; sourceExtractionJobId: string | null;
  guidanceLevel: number; createdAt: string;
};
export type InstructionGuidance = { level: number; hints: string[]; solution: string | null; sourceQuotes: string[]; assistance: AnswerAssistance };
export type AssessmentRevision = { id: string; evidenceId: string; reason: string; evaluatorVersion: string; evaluation: Attempt['evaluation']; createdAt: string };
export type AssessmentHistory = { original: { id: string; prompt: string; answer: string; sourceExcerpt: string; criteria: string[]; evaluation: Attempt['evaluation']; createdAt: string }; revisions: AssessmentRevision[] };
export type Concept = {
  id: string;
  materialId: string;
  name: string;
  description: string;
  kind: 'AXIOM' | 'NODE' | 'EDGE';
  sourceExcerpt: string;
  sourceOffset?: number;
  fundamentalPremises: string[];
  edgeCases: string[];
  edgeCaseQuestion?: string;
  prerequisiteIds: string[];
  nextIds: string[];
  generatedLocale: SupportedLocale | 'und';
};
export type KnowledgeNode = {
  concept: Concept;
  status: 'READY' | 'REVIEW' | 'EXPLAINED';
  edgeCaseStatus: EdgeCaseStatus;
  lastAttempt: Attempt | null;
  question: {
    text: string;
    targetPremise: string;
    expectedReasoningSteps: string[];
    learningObjective?: string;
    requiredIdeas?: string[];
    commonMisconceptions?: string[];
  } | null;
};
export type EdgeCaseStatus = 'NOT_REQUESTED' | 'READY' | 'REVIEW' | 'PASSED';
export type EdgeCaseChallenge = {
  scenario: string;
  edgeCaseTested: string;
  question: string;
};
export type StudySession = {
  id: string;
  conceptId: string;
  state: 'QUESTION_READY' | 'RETRY_INITIAL' | 'EXPLANATION_PASSED';
  question: {
    text: string;
    bundleVariant?: number;
    targetPremise: string;
    expectedReasoningSteps: string[];
    learningObjective?: string;
    requiredIdeas?: string[];
    commonMisconceptions?: string[];
  };
  edgeCaseStatus: EdgeCaseStatus;
  edgeCaseChallenge: EdgeCaseChallenge | null;
  attempts: Attempt[];
  createdAt: string;
  updatedAt: string;
};
export type ConceptConfidence = {
  conceptId: string;
  value: number;
  createdAt: string;
  updatedAt: string;
};
export type ConceptPerformance = {
  conceptId: string;
  passedAttempts: number;
  logicalBreaks: number;
  incompleteAttempts: number;
  totalInitialAttempts: number;
  failedInitialAttempts: number;
  weakness: number | null;
  latestStatus: EvaluationStatus | null;
  performanceNeed: number | null;
};
export type PracticeFocusMode =
  | 'OVERVIEW'
  | 'MANUAL'
  | 'CONFIDENCE'
  | 'PERFORMANCE'
  | 'COMBINED';
export type PracticeProject = {
  id: string;
  materialId: string;
  title: string;
  context: string;
  goal: string;
  deliverables: string[];
  constraints: string[];
  firstStep: string;
  prioritizedConcepts: Array<{
    conceptId: string;
    name: string;
    reason: string;
  }>;
  focusMode: PracticeFocusMode;
  createdAt: string;
};
export type PracticeFocusPreview = {
  focusMode: PracticeFocusMode;
  priorities: PracticeProject['prioritizedConcepts'];
};
export type PracticeContext = {
  knowledgeMap: KnowledgeNode[];
  confidences: ConceptConfidence[];
  performance: ConceptPerformance[];
  projects: PracticeProject[];
};
export type ExtractionStage =
  | 'QUEUED'
  | 'RETRYING'
  | 'PREPARING'
  | 'EXTRACTING'
  | 'REDUCING'
  | 'READY';
export type ProcessingState =
  | 'PENDING'
  | 'PROCESSING'
  | 'READY'
  | 'FAILED'
  | 'CANCELLED';
export type ExtractionJob = {
  id: string;
  stage: ExtractionStage;
  progressPercent: number;
};
export type MaterialProcessingStatus = {
  id: string;
  status: ProcessingState;
  error: string | null;
  processedAt: string | null;
  jobId: string | null;
  stage: ExtractionStage | null;
  totalChunks: number | null;
  completedChunks: number | null;
  progressPercent: number | null;
  attempts: number | null;
  startedAt: string | null;
  finishedAt: string | null;
};
export type BillingPlanId = 'FREE' | 'ESSENTIAL' | 'PRO';
export type PaidBillingPlanId = Exclude<BillingPlanId, 'FREE'>;
export type AiCreditOperation =
  | 'EXTRACTION'
  | 'QUESTION_SET_GENERATION'
  | 'INITIAL_EVALUATION'
  | 'EDGE_CASE_GENERATION'
  | 'EDGE_CASE_EVALUATION'
  | 'PRACTICE_PROJECT'
  | 'LOCALIZATION'
  | 'STRESS_EVALUATION'
  | 'ISOMORPHIC_PROBLEM';
export type BillingPlan = {
  id: BillingPlanId;
  name: string;
  priceInCents: number;
  durationDays: number | null;
  dailyCreditLimit: number;
  periodCreditLimit: number;
};
export type BillingCatalog = {
  currency: 'BRL';
  billingType: 'ONE_TIME';
  plans: BillingPlan[];
  creditWeights: Record<AiCreditOperation, number>;
  fallbackPolicy: string;
};
export type BillingOrder = {
  id: string;
  planId: PaidBillingPlanId;
  amountInCents: number;
  status: 'PENDING' | 'CHECKOUT_READY' | 'CHECKOUT_FAILED' | 'PAID';
  checkoutUrl: string | null;
  createdAt: string;
  updatedAt: string;
};
export type BillingSummary = {
  planId: BillingPlanId;
  dailyLimit: number;
  dailyUsed: number;
  dailyRemaining: number;
  dailyResetsAt: string;
  periodLimit: number;
  periodUsed: number;
  periodRemaining: number;
  periodStartsAt: string;
  periodEndsAt: string;
  validUntil: string | null;
  weights: Record<AiCreditOperation, number>;
  estimates: Record<AiCreditOperation, number>;
  estimateAssumption: { providerAttemptsPerOperation: number };
};
export type UploadedMaterial = {
  id: string;
  title: string;
  status: ProcessingState;
};
export type EditorialUnit = {
  id: string;
  order: number;
  title: string | null;
  originalTitle?: string | null;
  originalOrder?: number;
  level: number;
  startOffset: number;
  endOffset: number;
  provenance: 'HEADING' | 'PDF_OUTLINE' | 'UNSTRUCTURED' | 'STUDENT';
  pageNumber: number | null;
};
export type OutlineState = { revision: number; units: EditorialUnit[] };
export type OutlineEdit = {
  expectedRevision: number;
  units: Array<{ id: string; title: string | null } | { title: string; startOffset: number; endOffset: number }>;
};
export type FeedbackTargetType = 'GENERAL' | 'QUESTION' | 'SUMMARY' | 'EXPLANATION' | 'EXTRACTION';
export type FeedbackReasonTag =
  | 'IRRELEVANT_QUESTION'
  | 'TOO_LONG'
  | 'BROKEN_TEXT'
  | 'WRONG_LANGUAGE'
  | 'UX_ISSUE'
  | 'BUG'
  | 'IDEA'
  | 'OTHER';

export type SubmitFeedbackInput = {
  targetType: FeedbackTargetType;
  rating: -1 | 1 | 2 | 3 | 4 | 5;
  reasonTag?: FeedbackReasonTag | null;
  comment?: string | null;
  materialId?: string | null;
  unitId?: string | null;
  targetSnippet?: string | null;
  routePath?: string | null;
};

export type StudyCardType = 'BASIC' | 'CLOZE';
export type StudyCardState = 'DRAFT' | 'ACTIVE' | 'ARCHIVED' | 'DELETED';
export type CardRating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY';
export type StudyCardContent = { type: StudyCardType; prompt: string; answer: string; sourceExcerpt: string; sourceOffset: number };
export type StudyCard = StudyCardContent & {
  id: string; materialId: string; unitId: string | null; front: string; state: StudyCardState; version: number;
  sourceVersion: string | null; sourceAvailable: boolean; dueAt: string | null; createdAt: string; updatedAt: string;
};
export type ManualStudyCardInput = Omit<StudyCardContent, 'sourceOffset'> & {
  unitId?: string;
  sourceOffset?: number;
  activate?: boolean;
};
export type ReviewStats = {
  activeCards: number;
  dueNow: number;
  reviewedToday: number;
  longTermCards: number;
  booksWithCards: number;
};
export type ReflowBlockKind = 'heading' | 'paragraph' | 'list_item' | 'code' | 'quote';
export type ReflowBlock = {
  id: string;
  kind: ReflowBlockKind;
  level?: number;
  text: string;
  sourceExcerpt: string;
  startOffset: number;
  endOffset: number;
};
export type ChapterBlueprint = {
  materialId: string;
  unitId: string | null;
  unitTitle: string;
  locale: SupportedLocale;
  readingGoal: string | null;
  coreThesis: string;
  mentalModels: Array<{ title: string; summary: string; whyItMatters: string }>;
  sectionMap: Array<{
    heading: string;
    takeaway: string;
    priority: 'CORE' | 'SUPPORTING' | 'SKIM';
    anchorQuote: string;
    anchorOffset: number | null;
  }>;
  microChecks: Array<{
    id: string;
    kind: 'RECALL' | 'PREDICT' | 'MECHANISM';
    prompt: string;
    answer: string;
    sourceQuote: string;
    anchorOffset: number | null;
    afterBlockIndex: number;
  }>;
  cached: boolean;
};
export type ReflowPage = {
  pageNumber: number;
  startOffset: number;
  endOffset: number;
  blocks: ReflowBlock[];
  wordCount: number;
  estimatedMinutes: number;
};
export type ChapterReflowView = {
  materialId: string;
  unitId: string | null;
  unitTitle: string;
  sourceType: string;
  pageNumber: number | null;
  startOffset: number;
  endOffset: number;
  wordCount: number;
  estimatedMinutes: number;
  totalBookPages: number;
  hasOriginalPages: boolean;
  pages: ReflowPage[];
  blocks: ReflowBlock[];
  blueprint: ChapterBlueprint | null;
};
export type PassageExplanation = {
  simpleExplanation: string;
  analogy: string | null;
  prerequisiteNote: string | null;
  suggestedCard: { prompt: string; answer: string };
  cached: boolean;
};
export type StudyCardRevision = { expectedVersion: number; prompt?: string; answer?: string; state?: StudyCardState };
export type CardReveal = { reviewId: string; cardId: string; cardVersion: number; answer: string; sourceExcerpt: string; sourceOffset: number; front: string };
export type CardReviewResult = { id: string; cardId: string; cardVersion: number; rating: CardRating; selfReported: true; intervalDays: number; dueAt: string; policyVersion: string };
export type ReviewQueueItem = {
  kind: 'CARD'; id: string; materialId: string; materialTitle: string; unitId: string | null; cardVersion: number; cardType: StudyCardType; front: string; dueAt: string;
} | {
  kind: 'OBJECTIVE'; id: string; materialId: string; materialTitle: string; conceptId: string; conceptName: string; objectiveId: string | null; dueAt: string;
};
export type ReviewQueue = { items: ReviewQueueItem[]; totalDue: number; remainingToday: number; policyVersion: string };
export type StudyCardHistory = {
  versions: Array<StudyCardContent & { version: number; state: StudyCardState; createdAt: string }>;
  reveals: Array<{ id: string; cardVersion: number; answer: string | null; createdAt: string }>;
  reviews: CardReviewResult[];
};
export type ConceptRelation = {
  id: string;
  material_id: string;
  from_concept_id: string;
  to_concept_id: string;
  relation_type: string;
  statement: string;
  justification: string;
  source_excerpt: string;
  source_offset?: number | null;
  provenance: 'EXTRACTED' | 'STUDENT';
};
export type Shelf = {
  id: string;
  name: string;
  shelf_materials: Array<{ material_id: string }>;
};
export type ConceptCard = {
  concept_id: string;
  note: string;
  concepts: { name: string; material_id: string; source_excerpt: string };
};
export type LearningGoal = {
  id: string;
  title: string;
  description: string;
  deadline: string | null;
};
export type StudyPlan = {
  id: string;
  title: string;
  goal_id: string | null;
  study_plan_materials: Array<{ material_id: string; ordinal: number }>;
};
export type TaskActivity =
  | 'READ'
  | 'EXPLAIN'
  | 'RELATE'
  | 'APPLY'
  | 'REVISIT'
  | 'PRACTICE';
export type StudyTask = {
  id: string;
  revision?: number;
  link?: {
    status: 'AVAILABLE' | 'HISTORICAL' | 'UNAVAILABLE';
    reason: 'CURRENT' | 'SOURCE_REPLACED' | 'MATERIAL_REMOVED' | 'CONCEPT_REMOVED' | 'UNIT_REMOVED' | 'REVIEW_CANCELLED' | 'REVIEW_REMOVED' | 'PROJECT_REMOVED' | 'PROCESSING_INCOMPLETE' | 'NO_REFERENCE' | 'REFERENCE_MISMATCH';
    href: string | null;
  };
  sort_order: number;
  title: string;
  description?: string;
  activity_type: TaskActivity;
  plan_id: string | null;
  material_id: string | null;
  concept_id: string | null;
  review_id?: string | null;
  project_id?: string | null;
  concepts?: { name: string } | null;
  unit_id: string | null;
  duration_minutes: number | null;
  scheduled_at: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'REMOVED';
  reason: string;
  study_suggestions?: Array<{
    learning_evidence: {
      id: string;
      prompt: string;
      diagnosis: string;
      source_excerpt: string;
      source_offset?: number | null;
      status: string;
      created_at: string;
    };
  }>;
};
export type StudyAvailability = {
  weekday: number;
  minutes: number;
  timezone: string;
};
export type StudySuggestion = {
  id: string;
  title: string;
  reason: string;
  status: 'PENDING' | 'ACCEPTED' | 'IGNORED';
  task_id: string | null;
  learning_evidence: {
    id: string;
    material_id: string;
    concept_id: string | null;
    prompt: string;
    diagnosis: string;
    source_excerpt: string;
    source_offset?: number | null;
    activity_type: string;
    status: string;
    created_at: string;
  };
};
export type LearningEvidence = {
  id: string;
  material_id: string;
  concept_id: string | null;
  relation_id: string | null;
  task_id?: string | null;
  review_id?: string | null;
  previous_evidence_id: string | null;
  attempt_context?: 'STUDY' | 'REVIEW' | 'DRILL' | null;
  activity_type:
    | 'COMPREHENSION'
    | 'REASONING'
    | 'RELATION'
    | 'APPLICATION'
    | 'RETENTION';
  prompt: string;
  prompt_version: string;
  criteria: string[];
  hints_used: string[];
  answer: string;
  status: EvaluationStatus | 'SELF_REPORTED' | 'CONTESTED';
  assisted: boolean;
  assistance_level: number;
  solution_revealed: boolean;
  diagnosis: string;
  strength?: string | null;
  gap?: string | null;
  next_action?: string | null;
  evidence_quote?: string | null;
  missing_premises?: string[];
  logical_break?: string | null;
  source_excerpt: string;
  source_offset?: number | null;
  created_at: string;
  evidence_contestations?: Array<{
    id: string;
    reason: string;
    created_at: string;
  }>;
};
export type FocusedDrillPreview = {
  materialId: string;
  conceptId: string;
  conceptName: string;
  objectiveId: string | null;
  objectiveText: string;
  observedGap: string | null;
  sourceExcerpt: string;
  sourceOffset: number | null;
  criteria: string[];
  locale: SupportedLocale;
  previousEvidenceId: string | null;
  questionVariant: number;
  activityType: 'APPLICATION';
  prompt: string;
  estimatedMinutes: number;
};
export type DueReview = {
  id: string;
  materialId: string;
  materialTitle: string;
  conceptId: string;
  conceptName: string;
  dueAt: string;
  intervalDays: number;
  reviewCount: number;
  lastStatus: string | null;
  lastDiagnosis: string | null;
};
export type TodayAction = {
  id: string;
  kind: 'TASK' | 'REVIEW' | 'GAP' | 'READ';
  title: string;
  reason:
    | 'SCHEDULED'
    | 'DUE_REVIEW'
    | 'OPEN_GAP'
    | 'CONTINUE_BOOK'
    | 'CONTINUE_MATERIAL';
  estimatedMinutes: number;
  href: string;
};
export type TodayPlan = { availableMinutes: number; actions: TodayAction[] };

export class ApiError extends Error {
  public constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly requestId?: string,
  ) {
    super(message);
  }
}

type ResponseCacheEntry = {
  data: unknown;
  etag: string | null;
  expiresAt: number;
};
const responseCache = new Map<string, ResponseCacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();
const CACHE_TTL_MS = 15_000;

export function invalidateApiCache(prefix?: string): void {
  for (const key of responseCache.keys())
    if (!prefix || key.startsWith(prefix)) responseCache.delete(key);
}

async function executeCall<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  requestHeaders?: Readonly<Record<string, string>>,
  signal?: AbortSignal,
): Promise<T> {
  const stableGet =
    method === 'GET' &&
    !path.endsWith('/status') &&
    !path.endsWith('/guidance') &&
    !path.endsWith('/concept-visibility') &&
    !path.endsWith('/outline-state') &&
    !path.endsWith('/reading-position') &&
    !path.includes('/study-cards') &&
    !path.startsWith('/learning/reviews/') &&
    !path.startsWith('/reader/') &&
    !path.startsWith('/learning/today?');
  const cached = stableGet ? responseCache.get(path) : undefined;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      cache: stableGet ? 'no-cache' : 'no-store',
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(cached?.etag ? { 'if-none-match': cached.etag } : {}),
        ...requestHeaders,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    reportApiRequest('network_error');
    throw error;
  }
  if (response.status === 304 && cached) {
    reportApiRequest('success');
    cached.expiresAt = Date.now() + CACHE_TTL_MS;
    return cached.data as T;
  }
  if (!response.ok) {
    reportApiRequest(response.status >= 500 ? 'server_error' : 'client_error');
    const payload = (await response.json().catch(() => null)) as {
      message?: string;
      code?: string;
      requestId?: string;
    } | null;
    throw new ApiError(
      payload?.message ?? 'Não foi possível concluir a solicitação.',
      response.status,
      payload?.code,
      payload?.requestId,
    );
  }
  reportApiRequest('success');
  if (response.status === 204) {
    if (method !== 'GET') invalidateApiCache();
    return undefined as T;
  }
  const payload = (await response.json()) as { data: T };
  if (stableGet)
    responseCache.set(path, {
      data: payload.data,
      etag: response.headers.get('etag'),
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  else if (method !== 'GET') invalidateApiCache();
  return payload.data;
}

function call<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  requestHeaders?: Readonly<Record<string, string>>,
  signal?: AbortSignal,
): Promise<T> {
  const stableGet =
    method === 'GET' &&
    !path.endsWith('/status') &&
    !path.endsWith('/guidance') &&
    !path.endsWith('/concept-visibility') &&
    !path.endsWith('/outline-state') &&
    !path.endsWith('/reading-position') &&
    !path.includes('/study-cards') &&
    !path.startsWith('/learning/reviews/') &&
    !path.startsWith('/reader/') &&
    !path.startsWith('/learning/today?');
  const cached = stableGet ? responseCache.get(path) : undefined;
  if (cached && cached.expiresAt > Date.now())
    return Promise.resolve(cached.data as T);
  if (!stableGet) return executeCall<T>(path, method, body, requestHeaders, signal);
  const pending = inFlight.get(path);
  if (pending) return pending as Promise<T>;
  const request = executeCall<T>(path, method, body, requestHeaders).finally(
    () => inFlight.delete(path),
  );
  inFlight.set(path, request);
  return request;
}

const uploadTypes: Record<string, string> = {
  pdf: 'application/pdf',
  epub: 'application/epub+zip',
  md: 'text/markdown',
  markdown: 'text/markdown',
  txt: 'text/plain',
};
export function uploadMaterial(
  file: File,
  title: string,
  locale: SupportedLocale,
  onProgress: (percent: number | null) => void,
  materialKind?: MaterialKind,
): Promise<UploadedMaterial> {
  const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
  const mime = uploadTypes[extension];
  if (!mime)
    return Promise.reject(
      new Error('Selecione um arquivo PDF, EPUB, Markdown ou TXT.'),
    );
  if (file.size > MAX_UPLOAD_BYTES)
    return Promise.reject(
      new Error(`O arquivo deve ter no máximo ${MAX_UPLOAD_MIB} MiB.`),
    );
  const data = new FormData();
  data.append('file', new File([file], file.name, { type: mime }));
  if (title.trim()) data.append('title', title.trim());
  data.append('locale', locale);
  if (materialKind) data.append('materialKind', materialKind);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/materials/upload');
    xhr.upload.onprogress = (event) =>
      onProgress(
        event.lengthComputable
          ? Math.round((event.loaded / event.total) * 100)
          : null,
      );
    xhr.onerror = () => {
      reportApiRequest('network_error');
      reject(new Error('Falha de conexão durante o envio do arquivo.'));
    };
    xhr.onload = () => {
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(xhr.responseText);
      } catch {}
      const payload =
        parsed && typeof parsed === 'object'
          ? (parsed as { data?: UploadedMaterial; message?: string })
          : null;
      if (xhr.status >= 200 && xhr.status < 300 && payload?.data) {
        reportApiRequest('success');
        invalidateApiCache();
        resolve(payload.data);
      } else {
        reportApiRequest(
          xhr.status >= 500 || xhr.status === 0
            ? 'server_error'
            : 'client_error',
        );
        reject(
          new Error(payload?.message ?? 'Não foi possível enviar o arquivo.'),
        );
      }
    };
    xhr.send(data);
  });
}

export const api = {
  studyCards: (materialId: string, unitId?: string) => call<StudyCard[]>(`/learning/materials/${materialId}/study-cards${unitId ? `?unitId=${encodeURIComponent(unitId)}` : ''}`),
  generateStudyCards: (materialId: string, input: { requestId: string; unitId?: string; count?: number }) => call<{ cards: StudyCard[]; cached: boolean }>(`/learning/materials/${materialId}/study-cards/generate`, 'POST', input),
  createStudyCard: (materialId: string, input: ManualStudyCardInput) => call<StudyCard>(`/learning/materials/${materialId}/study-cards`, 'POST', input),
  reviseStudyCard: (id: string, input: StudyCardRevision) => call<StudyCard>(`/learning/study-cards/${id}`, 'PATCH', input),
  studyCardHistory: (id: string) => call<StudyCardHistory>(`/learning/study-cards/${id}/history`),
  reviewQueue: (timezone: string, limit = 20) => call<ReviewQueue>(`/learning/reviews/queue?timezone=${encodeURIComponent(timezone)}&limit=${limit}`),
  reviewStats: (timezone: string) => call<ReviewStats>(`/learning/reviews/stats?timezone=${encodeURIComponent(timezone)}`),
  chapterReflow: (materialId: string, unitId?: string) =>
    call<ChapterReflowView>(`/reader/materials/${materialId}/reflow${unitId ? `?unitId=${encodeURIComponent(unitId)}` : ''}`),
  chapterBlueprint: (materialId: string, input: { unitId?: string; readingGoal?: string; locale?: SupportedLocale }) =>
    call<ChapterBlueprint>(`/reader/materials/${materialId}/blueprint`, 'POST', input),
  explainPassage: (materialId: string, input: { unitId?: string; passage: string; passageOffset: number; question?: string; locale?: SupportedLocale }) =>
    call<PassageExplanation>(`/reader/materials/${materialId}/explain-passage`, 'POST', input),
  revealStudyCard: (id: string, input: { requestId: string; expectedVersion: number; answer?: string }) => call<CardReveal>(`/learning/study-cards/${id}/reveal`, 'POST', input),
  rateStudyCard: (id: string, input: { requestId: string; reviewId: string; rating: CardRating }) => call<CardReviewResult>(`/learning/study-cards/${id}/reviews`, 'POST', input),
  studyCardReminder: (id: string, input: { action: 'POSTPONE'; days: number } | { action: 'SKIP' }) => call<{ cardId: string; dueAt: string; status: 'SCHEDULED' | 'CANCELLED' }>(`/learning/study-cards/${id}/reminder`, 'POST', input),
  generateInstruction: (conceptId: string, input: { requestId: string; purpose: InstructionPurpose; difficulty?: InstructionQuestion['difficulty']; comparisonConceptId?: string; previousQuestionId?: string }) =>
    call<InstructionQuestion>(`/learning/concepts/${conceptId}/instruction-questions`, 'POST', input),
  instructionQuestion: (id: string) => call<InstructionQuestion>(`/learning/instruction-questions/${id}`),
  instructionGuidance: (id: string) => call<InstructionGuidance | null>(`/learning/instruction-questions/${id}/guidance`),
  revealInstructionGuidance: (id: string, level: 1 | 2 | 3 | 4) => call<InstructionGuidance>(`/learning/instruction-questions/${id}/guidance`, 'POST', { level }),
  answerInstruction: (id: string, input: { requestId: string; answer: string; confidence?: number } & AnswerAssistance) =>
    call<{ event: LearningEvidence; suggestion: unknown }>(`/learning/instruction-questions/${id}/answers`, 'POST', input),
  assessments: (evidenceId: string) => call<AssessmentHistory>(`/learning/evidence/${evidenceId}/assessments`),
  reassess: (evidenceId: string, requestId: string, reason: string) => call<AssessmentRevision>(`/learning/evidence/${evidenceId}/assessments`, 'POST', { requestId, reason }),
  outline: (materialId: string) =>
    call<EditorialUnit[]>(`/learning/materials/${materialId}/outline`),
  outlineState: (materialId: string) =>
    call<OutlineState>(`/learning/materials/${materialId}/outline-state`),
  updateOutline: (materialId: string, input: OutlineEdit) =>
    call<OutlineState>(`/learning/materials/${materialId}/outline`, 'PATCH', input),
  conceptVisibility: (materialId: string) =>
    call<{ hiddenConceptIds: string[] }>(`/learning/materials/${materialId}/concept-visibility`),
  setConceptVisibility: (conceptId: string, hidden: boolean) =>
    call<{ conceptId: string; hidden: boolean }>(`/learning/concepts/${conceptId}/visibility`, 'PATCH', { hidden }),
  readingPosition: (materialId: string) =>
    call<{ offset: number }>(
      `/learning/materials/${materialId}/reading-position`,
    ),
  setReadingPosition: (materialId: string, offset: number) =>
    call<{ offset: number }>(
      `/learning/materials/${materialId}/reading-position`,
      'PUT',
      { offset },
    ),
  relations: (materialId: string) =>
    call<ConceptRelation[]>(`/learning/materials/${materialId}/relations`),
  createRelation: (input: {
    materialId: string;
    fromConceptId: string;
    toConceptId: string;
    relationType: string;
    statement: string;
    justification: string;
    sourceExcerpt: string;
  }) => call<ConceptRelation>('/learning/relations', 'POST', input),
  shelves: () => call<Shelf[]>('/learning/shelves'),
  createShelf: (name: string) =>
    call<Shelf>('/learning/shelves', 'POST', { name }),
  deleteShelf: (id: string) => call<void>(`/learning/shelves/${id}`, 'DELETE'),
  setShelfMaterial: (shelfId: string, materialId: string, included: boolean) =>
    call<void>(
      `/learning/shelves/${shelfId}/materials/${materialId}`,
      included ? 'PUT' : 'DELETE',
    ),
  cards: () => call<ConceptCard[]>('/learning/cards'),
  saveCard: (conceptId: string, note: string) =>
    call<ConceptCard>(`/learning/cards/${conceptId}`, 'PUT', { note }),
  deleteCard: (conceptId: string) =>
    call<void>(`/learning/cards/${conceptId}`, 'DELETE'),
  goals: () => call<LearningGoal[]>('/learning/goals'),
  createGoal: (title: string, description: string, deadline?: string) =>
    call<LearningGoal>('/learning/goals', 'POST', {
      title,
      description,
      deadline,
    }),
  updateGoal: (
    id: string,
    input: { title?: string; description?: string; deadline?: string | null },
  ) => call<LearningGoal>(`/learning/goals/${id}`, 'PATCH', input),
  plans: () => call<StudyPlan[]>('/learning/plans'),
  createPlan: (title: string, goalId?: string, materialIds: string[] = []) =>
    call<StudyPlan>('/learning/plans', 'POST', { title, goalId, materialIds }),
  updatePlan: (
    id: string,
    input: { title?: string; goalId?: string | null; materialIds?: string[] },
  ) => call<StudyPlan>(`/learning/plans/${id}`, 'PATCH', input),
  reorderPlanTasks: (id: string, taskIds: string[]) =>
    call<StudyTask[]>(`/learning/plans/${id}/tasks/order`, 'PUT', { taskIds }),
  reorderTasks: (
    taskIds: string[],
    statuses?: Record<string, 'PENDING' | 'IN_PROGRESS' | 'DONE'>,
  ) => call<StudyTask[]>('/learning/tasks/order', 'PUT', { taskIds, statuses }),
  tasks: () => call<StudyTask[]>('/learning/tasks'),
  createTask: (input: {
    title: string;
    description?: string;
    activityType: TaskActivity;
    planId?: string;
    materialId?: string;
    conceptId?: string;
    unitId?: string;
    reviewId?: string;
    projectId?: string;
    durationMinutes?: number;
    scheduledAt?: string;
    reason?: string;
  }) => call<StudyTask>('/learning/tasks', 'POST', input),
  updateTask: (
    id: string,
    input: {
      title?: string;
      description?: string;
      materialId?: string | null;
      conceptId?: string | null;
      projectId?: string | null;
      unitId?: string | null;
      reviewId?: string | null;
      expectedRevision?: number;
      durationMinutes?: number | null;
      scheduledAt?: string | null;
      status?: StudyTask['status'];
    },
  ) => call<StudyTask>(`/learning/tasks/${id}`, 'PATCH', input),
  availability: () => call<StudyAvailability[]>('/learning/availability'),
  setAvailability: (weekday: number, minutes: number, timezone: string) =>
    call<StudyAvailability>('/learning/availability', 'PUT', {
      weekday,
      minutes,
      timezone,
    }),
  desk: (date: string, timezone: string) =>
    call<{
      tasks: StudyTask[];
      load: {
        plannedMinutes: number;
        availableMinutes: number;
        excessMinutes: number;
      };
    }>(
      `/learning/desk?date=${encodeURIComponent(date)}&timezone=${encodeURIComponent(timezone)}`,
    ),
  today: (date: string, timezone: string, availableMinutes?: number) =>
    call<TodayPlan>(
      `/learning/today?date=${encodeURIComponent(date)}&timezone=${encodeURIComponent(timezone)}${availableMinutes === undefined ? '' : `&availableMinutes=${availableMinutes}`}`,
    ),
  suggestions: () => call<StudySuggestion[]>('/learning/suggestions'),
  decideSuggestion: (
    id: string,
    input: {
      decision: 'ACCEPTED' | 'IGNORED';
      title?: string;
      durationMinutes?: number;
      scheduledAt?: string;
      planId?: string;
    },
  ) =>
    call<StudySuggestion>(
      `/learning/suggestions/${id}/decision`,
      'POST',
      input,
    ),
  evidence: (materialId: string) =>
    call<LearningEvidence[]>(`/learning/materials/${materialId}/evidence`),
  focusedDrill: (
    materialId: string,
    conceptId: string,
    locale: SupportedLocale,
  ) =>
    call<FocusedDrillPreview>(
      `/learning/materials/${materialId}/drill?conceptId=${encodeURIComponent(conceptId)}&locale=${encodeURIComponent(locale)}`,
      'POST',
    ),
  savedFocusedDrill: (
    materialId: string,
    conceptId: string,
    locale: SupportedLocale,
  ) =>
    call<FocusedDrillPreview | null>(
      `/learning/materials/${materialId}/drill?conceptId=${encodeURIComponent(conceptId)}&locale=${encodeURIComponent(locale)}`,
    ),
  dueReviews: () => call<DueReview[]>('/learning/reviews/due'),
  reviewReminder: (
    id: string,
    input: { action: 'POSTPONE'; days: number } | { action: 'SKIP' },
  ) =>
    call<{ id: string; status: string; dueAt: string }>(
      `/learning/reviews/${id}/reminder`,
      'POST',
      input,
    ),
  activityPrompts: (conceptId: string, variant = 0) =>
    call<{ reasoning: string; application: string; retention: string }>(
      `/learning/concepts/${conceptId}/activity-prompts?variant=${variant}`,
      'POST',
    ),
  requestRevisit: (evidenceId: string) =>
    call<StudySuggestion>(`/learning/evidence/${evidenceId}/revisit`, 'POST'),
  contestEvidence: (id: string, reason: string) =>
    call<{ id: string; reason: string }>(
      `/learning/evidence/${id}/contestations`,
      'POST',
      { reason },
    ),
  evaluateActivity: (input: {
    requestId: string;
    conceptId?: string;
    relationId?: string;
    taskId?: string;
    reviewId?: string;
    questionVariant?: number;
    attemptContext?: 'STUDY' | 'DRILL';
    promptLocale?: SupportedLocale;
    activityType: LearningEvidence['activity_type'];
    answer: string;
    assisted: boolean;
    assistanceLevel?: number;
    hintsUsed?: string[];
    solutionRevealed?: boolean;
    previousEvidenceId?: string;
  }) =>
    call<{ event: LearningEvidence; suggestion: StudySuggestion | null }>(
      '/learning/activities/answers',
      'POST',
      input,
    ),
  materials: () => call<MaterialSummary[]>('/materials'),
  submitFeedback: (input: SubmitFeedbackInput) =>
    call<{ id: string; createdAt: string }>('/feedback', 'POST', input),
  updateMaterialKind: (id: string, materialKind: MaterialKind) =>
    call<Material>(`/materials/${id}/kind`, 'PATCH', { materialKind }),
  material: (id: string) => call<Material>(`/materials/${id}`),
  deleteMaterial: (id: string) => call<void>(`/materials/${id}`, 'DELETE'),
  createMaterial: (
    title: string,
    content: string,
    locale: SupportedLocale = 'pt-BR',
  ) => call<Material>('/materials', 'POST', { title, content, locale }),
  extractConcepts: (materialId: string) =>
    call<ExtractionJob>(`/materials/${materialId}/extract`, 'POST'),
  extractionPreview: (materialId: string) =>
    call<{
      plannedTopics: number;
      estimatedCredits: number;
      repairsTextIndex: boolean;
    }>(`/materials/${materialId}/extract/preview`),
  cancelExtraction: (materialId: string) =>
    call<{ id: string; status: 'CANCELLED' }>(
      `/materials/${materialId}/extract`,
      'DELETE',
    ),
  materialStatus: (materialId: string) =>
    call<MaterialProcessingStatus>(`/materials/${materialId}/status`),
  knowledgeMap: (id: string) =>
    call<KnowledgeNode[]>(`/materials/${id}/knowledge-map`),
  concepts: (id: string) => call<Concept[]>(`/materials/${id}/concepts`),
  localizeMaterial: (id: string, locale: SupportedLocale) =>
    call<Concept[]>(`/materials/${id}/localize`, 'POST', { locale }),
  startSession: (conceptId: string) =>
    call<StudySession>(`/concepts/${conceptId}/sessions`, 'POST'),
  conceptSessions: (conceptId: string) =>
    call<StudySession[]>(`/concepts/${conceptId}/sessions`),
  materialSessions: (materialId: string) =>
    call<{
      concepts: Concept[];
      activeConceptIds: string[];
      sessions: StudySession[];
    }>(`/materials/${materialId}/sessions`),
  getSession: (sessionId: string) =>
    call<StudySession>(`/sessions/${sessionId}`),
  sessionGuidance: (sessionId: string, signal?: AbortSignal) =>
    call<StudyGuidanceView | null>(`/sessions/${sessionId}/guidance`, 'GET', undefined, undefined, signal),
  revealSessionGuidance: (sessionId: string, level: StudyGuidanceLevel) =>
    call<StudyGuidanceView>(`/sessions/${sessionId}/guidance`, 'POST', { level }),
  answer: (
    sessionId: string,
    answer: string,
    assistance: AnswerAssistance = { assisted: false },
  ) =>
    call<StudySession>(`/sessions/${sessionId}/answers`, 'POST', {
      answer,
      ...assistance,
    }),
  requestEdgeCase: (sessionId: string) =>
    call<StudySession>(`/sessions/${sessionId}/edge-case`, 'POST'),
  answerEdgeCase: (
    sessionId: string,
    answer: string,
    assistance: AnswerAssistance = { assisted: false },
  ) =>
    call<StudySession>(`/sessions/${sessionId}/edge-case/answers`, 'POST', {
      answer,
      ...assistance,
    }),
  confidences: (materialId: string) =>
    call<ConceptConfidence[]>(`/materials/${materialId}/confidences`),
  saveConfidence: (conceptId: string, value: number) =>
    call<ConceptConfidence>(`/concepts/${conceptId}/confidence`, 'PUT', {
      value,
    }),
  deleteConfidence: (conceptId: string) =>
    call<void>(`/concepts/${conceptId}/confidence`, 'DELETE'),
  performance: (materialId: string) =>
    call<ConceptPerformance[]>(`/materials/${materialId}/performance`),
  practiceContext: (materialId: string) =>
    call<PracticeContext>(`/materials/${materialId}/practice-context`),
  practiceFocus: (
    materialId: string,
    focusMode: PracticeFocusMode,
    conceptIds?: string[],
    excludedConceptIds?: string[],
  ) =>
    call<PracticeFocusPreview>(
      `/materials/${materialId}/practice-focus`,
      'POST',
      {
        focusMode,
        ...(conceptIds === undefined ? {} : { conceptIds }),
        ...(excludedConceptIds?.length ? { excludedConceptIds } : {}),
      },
    ),
  generatePracticeProject: (
    materialId: string,
    focusMode: PracticeFocusMode,
    conceptIds?: string[],
    preferences?: {
      difficulty: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED';
      size: 'SMALL' | 'MEDIUM';
    },
    excludedConceptIds?: string[],
  ) =>
    call<PracticeProject>(
      `/materials/${materialId}/practice-projects`,
      'POST',
      {
        focusMode,
        ...(conceptIds === undefined ? {} : { conceptIds }),
        ...(excludedConceptIds?.length ? { excludedConceptIds } : {}),
        ...preferences,
      },
    ),
  practiceProjects: (materialId: string) =>
    call<PracticeProject[]>(`/materials/${materialId}/practice-projects`),
  practiceProject: (id: string) =>
    call<PracticeProject>(`/practice-projects/${id}`),
  billingCatalog: () => call<BillingCatalog>('/billing/catalog'),
  billingMe: () => call<BillingSummary>('/billing/me'),
  createCheckout: (planId: PaidBillingPlanId, idempotencyKey: string) =>
    call<BillingOrder>(
      '/billing/checkouts',
      'POST',
      { planId },
      { 'idempotency-key': idempotencyKey },
    ),
  reconcileOrder: (
    orderId: string,
    reference?: { transactionNsu: string; slug: string },
  ) =>
    call<BillingOrder>(
      `/billing/orders/${orderId}/reconcile`,
      'POST',
      reference ?? {},
    ),
};
