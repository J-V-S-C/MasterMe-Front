import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { Window } from 'happy-dom'
import { MotionGlobalConfig } from 'motion/react'
import { BookReaderWorkspace } from '../../components/reader/book-reader-workspace'
import { BillingProvider } from '../../components/providers/billing-provider'
import { api, type ChapterBlueprint, type ChapterReflowView, type EditorialUnit, type Material } from '../../lib/api'
import { I18nProvider } from '../../lib/localization/i18n'

const stableSearchParams = new URLSearchParams()
mock.module('next/navigation', () => ({
  useSearchParams: () => stableSearchParams,
}))

const originalFetch = globalThis.fetch

const material: Material = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Make It Stick',
  locale: 'en-US',
  materialKind: 'BOOK',
  sourceType: 'PDF',
  content: 'Chapter 1\n\nRetrieval practice strengthens durable memory far better than passive rereading.',
  createdAt: '2026-12-11T00:00:00.000Z',
}

const unit: EditorialUnit = {
  id: '22222222-2222-4222-8222-222222222222',
  order: 0,
  title: 'Chapter 1: Durable Memory',
  level: 1,
  startOffset: 0,
  endOffset: material.content.length,
  provenance: 'PDF_OUTLINE',
  pageNumber: 1,
}

const blueprint: ChapterBlueprint = {
  materialId: material.id,
  unitId: unit.id,
  unitTitle: unit.title!,
  locale: 'en-US',
  readingGoal: null,
  coreThesis: 'Spaced retrieval beats passive rereading for durable memory.',
  mentalModels: [
    { title: 'Retrieval Practice', summary: 'Actively recalling strengthens traces.', whyItMatters: 'Prevents forgetting.' },
  ],
  sectionMap: [
    {
      heading: 'Why Retrieval Works',
      takeaway: 'Effortful recall builds long-term retention.',
      priority: 'CORE',
      anchorQuote: 'Retrieval practice strengthens durable memory',
      anchorOffset: 11,
    },
  ],
  microChecks: [
    {
      id: 'mc-1',
      kind: 'MECHANISM',
      prompt: 'Why does retrieval practice outperform rereading?',
      answer: 'Because actively pulling the idea from memory strengthens the trace.',
      sourceQuote: 'Retrieval practice strengthens durable memory',
      anchorOffset: 11,
      afterBlockIndex: 0,
    },
  ],
  cached: false,
}

const reflowView: ChapterReflowView = {
  materialId: material.id,
  unitId: unit.id,
  unitTitle: unit.title!,
  sourceType: 'PDF',
  pageNumber: 1,
  startOffset: 0,
  endOffset: material.content.length,
  wordCount: 14,
  estimatedMinutes: 1,
  totalBookPages: 1,
  hasOriginalPages: true,
  pages: [
    {
      pageNumber: 1,
      startOffset: 0,
      endOffset: material.content.length,
      wordCount: 14,
      estimatedMinutes: 1,
      blocks: [
        {
          id: 'b-1',
          kind: 'paragraph',
          text: 'Retrieval practice strengthens durable memory far better than passive rereading.',
          sourceExcerpt: 'Retrieval practice strengthens durable memory far better than passive rereading.',
          startOffset: 11,
          endOffset: material.content.length,
        },
      ],
    },
  ],
  blocks: [
    {
      id: 'b-1',
      kind: 'paragraph',
      text: 'Retrieval practice strengthens durable memory far better than passive rereading.',
      sourceExcerpt: 'Retrieval practice strengthens durable memory far better than passive rereading.',
      startOffset: 11,
      endOffset: material.content.length,
    },
  ],
  blueprint: null,
}

beforeEach(() => {
  MotionGlobalConfig.skipAnimations = true
  const window = new Window()
  Object.defineProperty(window.HTMLElement.prototype, 'animate', { configurable: true, value: undefined })
  window.localStorage.setItem('masterme:locale', 'en-US')
  Object.assign(globalThis, {
    window,
    document: window.document,
    navigator: window.navigator,
    HTMLElement: window.HTMLElement,
    SVGElement: window.SVGElement,
    Element: window.Element,
    Node: window.Node,
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  })
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  })
  spyOn(api, 'billingCatalog').mockResolvedValue({
    currency: 'BRL',
    billingType: 'ONE_TIME',
    plans: [],
    creditWeights: {} as never,
    fallbackPolicy: '',
  })
  spyOn(api, 'billingMe').mockResolvedValue({
    planId: 'FREE',
    dailyLimit: 100,
    dailyUsed: 0,
    dailyRemaining: 100,
    dailyResetsAt: '2026-12-12T00:00:00.000Z',
    periodLimit: 100,
    periodUsed: 0,
    periodRemaining: 100,
    periodStartsAt: '2026-12-11T00:00:00.000Z',
    periodEndsAt: '2026-12-12T00:00:00.000Z',
    validUntil: null,
    weights: {} as never,
    estimates: {} as never,
    estimateAssumption: { providerAttemptsPerOperation: 1 },
  })
  spyOn(api, 'materials').mockResolvedValue([material])
  spyOn(api, 'material').mockResolvedValue(material)
  spyOn(api, 'outline').mockResolvedValue([unit])
  spyOn(api, 'readingPosition').mockResolvedValue({ offset: 0 })
  spyOn(api, 'setReadingPosition').mockResolvedValue({ offset: 0 })
  spyOn(api, 'chapterReflow').mockResolvedValue(reflowView)
  spyOn(api, 'studyCards').mockResolvedValue([])
  spyOn(api, 'reviewStats').mockResolvedValue({
    activeCards: 3,
    dueNow: 2,
    reviewedToday: 1,
    longTermCards: 1,
    booksWithCards: 1,
  })
})

afterEach(() => {
  MotionGlobalConfig.skipAnimations = false
  cleanup()
  mock.restore()
  globalThis.fetch = originalFetch
})

test('renders reflowable chapter without hint-bar clutter, generates 3-pass blueprint, and saves a micro-check', async () => {
  const blueprintSpy = spyOn(api, 'chapterBlueprint').mockResolvedValue(blueprint)
  const createCardSpy = spyOn(api, 'createStudyCard').mockResolvedValue({
    id: '33333333-3333-4333-8333-333333333333',
    materialId: material.id,
    unitId: unit.id,
    type: 'BASIC',
    prompt: blueprint.microChecks[0]!.prompt,
    answer: blueprint.microChecks[0]!.answer,
    front: blueprint.microChecks[0]!.prompt,
    sourceExcerpt: reflowView.blocks[0]!.sourceExcerpt,
    sourceOffset: 11,
    state: 'ACTIVE',
    version: 1,
    sourceVersion: null,
    sourceAvailable: true,
    dueAt: '2026-12-12T00:00:00.000Z',
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
  })

  const view = render(
    <I18nProvider>
      <BillingProvider>
        <BookReaderWorkspace />
      </BillingProvider>
    </I18nProvider>,
  )

  await waitFor(() => expect(view.getByText(reflowView.blocks[0]!.text)).toBeTruthy())
  expect(view.queryByText(/Click any paragraph to get a zero-spoiler explanation/)).toBeNull()

  fireEvent.click(view.getByRole('button', { name: /Generate Questions and Summary/ }))
  await waitFor(() => expect(blueprintSpy).toHaveBeenCalled())
  await waitFor(() => expect(view.getByText(blueprint.microChecks[0]!.prompt)).toBeTruthy())

  fireEvent.click(view.getByRole('button', { name: 'Reveal answer' }))
  await waitFor(() => expect(view.getByText(blueprint.microChecks[0]!.answer)).toBeTruthy())

  fireEvent.click(view.getByRole('button', { name: 'Save to memory' }))
  await waitFor(() => expect(createCardSpy).toHaveBeenCalledWith(material.id, expect.objectContaining({ activate: true })))
  await waitFor(() => expect(view.getByText('Saved to review')).toBeTruthy())

  fireEvent.click(view.getByRole('tab', { name: 'Summary' }))
  await waitFor(() => expect(view.getByText(blueprint.coreThesis)).toBeTruthy())
})

test('Original PDF mode always exposes ← Text exit, top Text tab, and layered Escape behavior', async () => {
  globalThis.fetch = mock(async () => new Response(null, { status: 404 })) as unknown as typeof globalThis.fetch

  const view = render(
    <I18nProvider>
      <BillingProvider>
        <BookReaderWorkspace />
      </BillingProvider>
    </I18nProvider>,
  )

  await waitFor(() => expect(view.getByText(reflowView.blocks[0]!.text)).toBeTruthy())

  // 1. Switch to PDF tab -> return via in-viewer Back to clean text button
  fireEvent.click(view.getByRole('tab', { name: 'PDF' }))
  await waitFor(() => expect(view.getByRole('button', { name: '← Back to clean text' })).toBeTruthy())
  expect(view.getByRole('tab', { name: 'Text' })).toBeTruthy()
  await waitFor(() => expect(view.queryByText(reflowView.blocks[0]!.text) === null).toBe(true))

  fireEvent.click(view.getByRole('button', { name: '← Back to clean text' }))
  await waitFor(() => expect(view.getByText(reflowView.blocks[0]!.text)).toBeTruthy())

  // 2. Switch to PDF tab -> return via top Text tab
  fireEvent.click(view.getByRole('tab', { name: 'PDF' }))
  await waitFor(() => expect(view.getByRole('button', { name: '← Back to clean text' })).toBeTruthy())
  fireEvent.click(view.getByRole('tab', { name: 'Text' }))
  await waitFor(() => expect(view.getByText(reflowView.blocks[0]!.text)).toBeTruthy())

  // 3. Switch to PDF tab -> Escape closes Aa popover first, then exits PDF mode on next Escape
  fireEvent.click(view.getByRole('tab', { name: 'PDF' }))
  await waitFor(() => expect(view.getByRole('button', { name: '← Back to clean text' })).toBeTruthy())
  fireEvent.click(view.getByRole('button', { name: 'Reading options' }))
  await waitFor(() => expect(view.getByRole('dialog', { name: 'Reading options' })).toBeTruthy())

  fireEvent.keyDown(window, { key: 'Escape' })
  await waitFor(() => expect(view.queryByRole('dialog', { name: 'Reading options' }) === null).toBe(true))
  expect(view.getByRole('button', { name: '← Back to clean text' })).toBeTruthy()

  fireEvent.keyDown(window, { key: 'Escape' })
  await waitFor(() => expect(view.getByText(reflowView.blocks[0]!.text)).toBeTruthy())
})

test('places + Add book first on the left, exposes Text/PDF tabs, tactile Focus switch, and animated Aa popover', async () => {
  const view = render(
    <I18nProvider>
      <BillingProvider>
        <BookReaderWorkspace />
      </BillingProvider>
    </I18nProvider>,
  )

  await waitFor(() => expect(view.getByText(reflowView.blocks[0]!.text)).toBeTruthy())

  // Verify + Add book is placed BEFORE the book selector (far left)
  const addButton = view.getByRole('button', { name: 'Add book' })
  const bookSelect = view.getByRole('combobox', { name: 'Book' })
  expect(addButton.textContent).toBe('')
  expect(Boolean(addButton.compareDocumentPosition(bookSelect) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)

  expect(view.getByRole('tab', { name: 'Text' }).getAttribute('aria-selected')).toBe('true')
  expect(view.getByRole('tab', { name: 'PDF' }).getAttribute('aria-selected')).toBe('false')

  const focusSwitch = view.getByRole('switch', { name: 'Focus' })
  expect(focusSwitch.getAttribute('aria-checked')).toBe('false')
  expect(document.documentElement.dataset.readerFocus).toBe('off')
  fireEvent.click(focusSwitch)
  expect(focusSwitch.getAttribute('aria-checked')).toBe('true')
  expect(document.documentElement.dataset.readerFocus).toBe('on')
  await waitFor(() => expect(view.queryByRole('complementary', { name: 'Reading assistant' }) === null).toBe(true))

  fireEvent.click(focusSwitch)
  expect(focusSwitch.getAttribute('aria-checked')).toBe('false')
  expect(document.documentElement.dataset.readerFocus).toBe('off')
  await waitFor(() => expect(view.getByRole('complementary', { name: 'Reading assistant' })).toBeTruthy())

  // Glyph-only Aa trigger opens floating options popover
  const optionsTrigger = view.getByRole('button', { name: 'Reading options' })
  expect(optionsTrigger.textContent).toBe('Aa')
  expect(view.queryByRole('dialog', { name: 'Reading options' }) === null).toBe(true)

  fireEvent.click(optionsTrigger)
  await waitFor(() => expect(view.getByRole('dialog', { name: 'Reading options' })).toBeTruthy())
  fireEvent.click(view.getByRole('button', { name: 'Larger text' }))
  expect(view.getAllByRole('button', { name: 'Delete book' }).length).toBeGreaterThan(0)

  // Outside pointerdown closes popover cleanly
  fireEvent.pointerDown(document.body)
  await waitFor(() => expect(view.queryByRole('dialog', { name: 'Reading options' }) === null).toBe(true))
})

test('supports default multi-select and recursive heading grouping for unified Explain passage', async () => {
  const groupedBlocks = [
    { id: 'h2-1', kind: 'heading' as const, level: 2, text: 'Log-Structured Storage', sourceExcerpt: 'Log-Structured Storage', startOffset: 0, endOffset: 22 },
    { id: 'h3-1', kind: 'heading' as const, level: 3, text: 'Append-Only Logs', sourceExcerpt: 'Append-Only Logs', startOffset: 24, endOffset: 40 },
    { id: 'p-1', kind: 'paragraph' as const, text: 'Sequential appends sustain high write throughput.', sourceExcerpt: 'Sequential appends sustain high write throughput.', startOffset: 42, endOffset: 91 },
    { id: 'p-2', kind: 'paragraph' as const, text: 'Compaction merges old segments into SSTables.', sourceExcerpt: 'Compaction merges old segments into SSTables.', startOffset: 93, endOffset: 138 },
  ]
  spyOn(api, 'chapterReflow').mockResolvedValueOnce({
    ...reflowView,
    blocks: groupedBlocks,
    pages: [{ ...reflowView.pages[0]!, blocks: groupedBlocks }],
  })
  const explainSpy = spyOn(api, 'explainPassage').mockResolvedValueOnce({
    simpleExplanation: 'Append-only writes avoid random seeks while compaction reclaims stale keys.',
    analogy: 'Like appending ledger lines and summarizing closed pages at night.',
    prerequisiteNote: null,
    suggestedCard: {
      prompt: 'Why compact append-only segments?',
      answer: 'To discard overwritten keys and bound disk usage.',
    },
    cached: false,
  })

  const view = render(
    <I18nProvider>
      <BillingProvider>
        <BookReaderWorkspace />
      </BillingProvider>
    </I18nProvider>,
  )

  await waitFor(() => expect(view.getByText('Log-Structured Storage')).toBeTruthy())

  // Click H2 heading -> selects H2 + nested H3 + P1 + P2 recursively (4 blocks)
  fireEvent.click(view.getByText('Log-Structured Storage'))
  await waitFor(() => expect(view.getByLabelText('4 block(s) selected')).toBeTruthy())

  fireEvent.click(view.getByRole('button', { name: 'Explain simply (zero-spoiler)' }))
  await waitFor(() => expect(explainSpy).toHaveBeenCalledTimes(1))
  expect(explainSpy).toHaveBeenCalledWith(
    material.id,
    expect.objectContaining({
      passage: expect.stringContaining('Log-Structured Storage'),
      passageOffset: 0,
    }),
  )
  const sentPassage = explainSpy.mock.calls[0]![1].passage
  expect(sentPassage).toContain('Sequential appends sustain high write throughput.')
  expect(sentPassage).toContain('Compaction merges old segments into SSTables.')
  await waitFor(() =>
    expect(view.getByText('Append-only writes avoid random seeks while compaction reclaims stale keys.')).toBeTruthy(),
  )
})

test('clicking the right or left side of the sheet in text mode turns to the next or previous page', async () => {
  spyOn(api, 'chapterReflow').mockResolvedValue({
    ...reflowView,
    totalBookPages: 2,
    pages: [
      {
        pageNumber: 1,
        startOffset: 0,
        endOffset: 40,
        wordCount: 6,
        estimatedMinutes: 1,
        blocks: [
          {
            id: 'p1-b1',
            kind: 'paragraph',
            text: 'Page one content.',
            sourceExcerpt: 'Page one content.',
            startOffset: 0,
            endOffset: 17,
          },
        ],
      },
      {
        pageNumber: 2,
        startOffset: 41,
        endOffset: 80,
        wordCount: 6,
        estimatedMinutes: 1,
        blocks: [
          {
            id: 'p2-b1',
            kind: 'paragraph',
            text: 'Page two content.',
            sourceExcerpt: 'Page two content.',
            startOffset: 41,
            endOffset: 58,
          },
        ],
      },
    ],
  })

  const view = render(
    <I18nProvider>
      <BillingProvider>
        <BookReaderWorkspace />
      </BillingProvider>
    </I18nProvider>,
  )

  await waitFor(() => expect(view.getByText('Page one content.')).toBeTruthy())

  const article = view.container.querySelector('article')!
  spyOn(article, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 800,
    bottom: 600,
    width: 800,
    height: 600,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })

  fireEvent.pointerMove(article, { clientX: 720, clientY: 200 })
  expect(article.getAttribute('title')).toBe('Next page')

  fireEvent.click(article, { clientX: 720, clientY: 200 })
  await waitFor(() => expect(view.getByText('Page two content.')).toBeTruthy())

  fireEvent.pointerMove(article, { clientX: 80, clientY: 200 })
  expect(article.getAttribute('title')).toBe('Previous page')

  fireEvent.click(article, { clientX: 80, clientY: 200 })
  await waitFor(() => expect(view.getByText('Page one content.')).toBeTruthy())

  fireEvent.pointerLeave(article)
  expect(article.getAttribute('title')).toBeNull()
})
