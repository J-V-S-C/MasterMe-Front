'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  api,
  uploadMaterial,
  type ChapterBlueprint,
  type ChapterReflowView,
  type EditorialUnit,
  type Material,
  type MaterialSummary,
  type PassageExplanation,
  type ReflowBlock,
  type ReflowPage,
  type ReviewStats,
  type StudyCard,
  type StudyCardType,
} from '../../lib/api'
import { useI18n } from '../../lib/localization/i18n'
import {
  CROSSFADE_TRANSITION,
  LAYOUT_TRANSITION,
  PANEL_TRANSITION,
  TAB_TRANSITION,
} from '../../lib/motion/presets'
import { useBilling } from '../providers/billing-provider'
import { PdfBookViewer } from '../study/pdf-book-viewer'
import { ActionButton } from '../ui/action-button'
import { Icon } from '../ui/icons'
import { InlineFeedback } from '../ui/inline-feedback'
import {
  combineSelectedBlocks,
  getSelectionState,
  toggleHierarchicalSelection,
} from './block-hierarchy'
import { readerCopy } from './reader-copy'
import styles from './book-reader-workspace.module.css'

type FontSize = 'sm' | 'md' | 'lg'
type ColumnWidth = 'narrow' | 'standard' | 'wide'
type BlueprintPass = 'skim' | 'deep' | 'master'

function localTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function BookReaderWorkspace() {
  const { locale } = useI18n()
  const copy = readerCopy(locale)
  const searchParams = useSearchParams()
  const urlMaterialId = searchParams.get('material')
  const urlUnitId = searchParams.get('unit')
  const urlOffsetParam = searchParams.get('offset')
  const { refresh: refreshBilling } = useBilling()

  const [materials, setMaterials] = useState<MaterialSummary[]>([])
  const [loadingMaterials, setLoadingMaterials] = useState(true)
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('')
  const [materialDetail, setMaterialDetail] = useState<Material | null>(null)
  const [units, setUnits] = useState<EditorialUnit[]>([])
  const [outlineLoadedFor, setOutlineLoadedFor] = useState<string>('')
  const [selectedUnitId, setSelectedUnitId] = useState<string | undefined>(undefined)
  const [reflow, setReflow] = useState<ChapterReflowView | null>(null)
  const [pageIndex, setPageIndex] = useState(0)
  const [pendingPageTarget, setPendingPageTarget] = useState<'first' | 'last' | { pageNumber: number } | { offset: number }>('first')
  const [blueprint, setBlueprint] = useState<ChapterBlueprint | null>(null)
  const [activePass, setActivePass] = useState<BlueprintPass>('master')
  const [chapterCards, setChapterCards] = useState<StudyCard[]>([])
  const [reviewStats, setReviewStats] = useState<ReviewStats | null>(null)

  const [loadingChapter, setLoadingChapter] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showAddBook, setShowAddBook] = useState(false)
  const [addMode, setAddMode] = useState<'file' | 'paste'>('file')
  const [titleInput, setTitleInput] = useState('')
  const [contentInput, setContentInput] = useState('')
  const [fileInput, setFileInput] = useState<File | null>(null)
  const [uploadPercent, setUploadPercent] = useState<number | null>(null)
  const [submittingBook, setSubmittingBook] = useState(false)

  // Reader ergonomics preferences: TOC drawer & floating Options popover closed by default
  const [showChapters, setShowChapters] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [viewMode, setViewMode] = useState<'reflow' | 'pdf'>('reflow')
  const [textTurnSide, setTextTurnSide] = useState<'left' | 'right' | null>(null)
  const [activeMode, setActiveMode] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [pdfPageCount, setPdfPageCount] = useState(0)
  const [pdfCurrentPage, setPdfCurrentPage] = useState(1)
  const [fontSize, setFontSize] = useState<FontSize>('md')
  const [columnWidth, setColumnWidth] = useState<ColumnWidth>('standard')
  const [fullscreenWidth, setFullscreenWidth] = useState<number>(920)
  const [showFullscreenChat, setShowFullscreenChat] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<Array<{ id: string; role: 'user' | 'assistant'; text: string }>>([])
  const fullscreenRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const savedWidth = Number(localStorage.getItem('masterme:reader:fullscreen-width'))
      if (Number.isFinite(savedWidth) && savedWidth >= 560 && savedWidth <= 1440) {
        setFullscreenWidth(savedWidth)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const updateFullscreenWidth = useCallback((nextWidth: number) => {
    const clamped = Math.round(Math.max(560, Math.min(1440, nextWidth)))
    setFullscreenWidth(clamped)
    try {
      localStorage.setItem('masterme:reader:fullscreen-width', String(clamped))
    } catch {
      // ignore storage errors
    }
  }, [])

  const startFullscreenResize = useCallback(
    (side: 'left' | 'right', event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault()
      event.stopPropagation()
      const startX = event.clientX
      const startWidth = fullscreenWidth
      const onPointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startX
        const signed = side === 'right' ? delta : -delta
        updateFullscreenWidth(startWidth + signed * 2)
      }
      const onPointerUp = () => {
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)
      }
      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerUp)
    },
    [fullscreenWidth, updateFullscreenWidth],
  )

  useEffect(() => {
    document.documentElement.dataset.readerFocus = !activeMode ? 'on' : 'off'
    return () => {
      delete document.documentElement.dataset.readerFocus
    }
  }, [activeMode])

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === fullscreenRef.current))
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  useEffect(() => {
    if (!isFullscreen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) {
        setIsFullscreen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isFullscreen])

  const toggleFullscreen = useCallback(async () => {
    const host = fullscreenRef.current
    if (!host) return
    if (document.fullscreenElement === host) {
      await document.exitFullscreen().catch(() => undefined)
      setIsFullscreen(false)
      return
    }
    if (typeof host.requestFullscreen === 'function') {
      try {
        await host.requestFullscreen()
        setIsFullscreen(true)
        return
      } catch {
        // Fallback to CSS fullscreen when native Fullscreen API is blocked
      }
    }
    setIsFullscreen((prev) => !prev)
  }, [])

  // Blueprint & inline micro-check state
  const [readingGoal, setReadingGoal] = useState('')
  const [generatingBlueprint, setGeneratingBlueprint] = useState(false)
  const [aiStageIndex, setAiStageIndex] = useState(0)
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null)
  const [revealedChecks, setRevealedChecks] = useState<Record<string, boolean>>({})
  const [skippedChecks, setSkippedChecks] = useState<Record<string, boolean>>({})
  const [savedChecks, setSavedChecks] = useState<Record<string, boolean>>({})
  const [savingCheckId, setSavingCheckId] = useState<string | null>(null)
  const [checkNotes, setCheckNotes] = useState<Record<string, string>>({})

  // Selected paragraph interaction (Zero-Spoiler Explain + Save to Memory)
  // Multi-select with recursive hierarchical section grouping & unified Explain / Card panel
  const [selectedBlockIds, setSelectedBlockIds] = useState<Set<string>>(() => new Set())
  const [jumpedBlockId, setJumpedBlockId] = useState<string | null>(null)
  const [explainingKey, setExplainingKey] = useState<string | null>(null)
  const [explanations, setExplanations] = useState<Record<string, PassageExplanation>>({})
  const [savedSuggestedKey, setSavedSuggestedKey] = useState<Record<string, boolean>>({})
  const [cardComposerKey, setCardComposerKey] = useState<string | null>(null)
  const [cardType, setCardType] = useState<StudyCardType>('BASIC')
  const [cardPrompt, setCardPrompt] = useState('')
  const [cardAnswer, setCardAnswer] = useState('')
  const [savingManualCard, setSavingManualCard] = useState(false)
  const [savedSelectionFeedback, setSavedSelectionFeedback] = useState<Record<string, boolean>>({})

  const progressBarRef = useRef<HTMLDivElement>(null)
  const sheetTopRef = useRef<HTMLDivElement>(null)
  const optionsRef = useRef<HTMLDivElement>(null)
  const blockRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  useEffect(() => {
    try {
      const savedFont = window.localStorage.getItem('masterme:reader:font')
      if (savedFont === 'sm' || savedFont === 'md' || savedFont === 'lg') setFontSize(savedFont)
      const savedWidth = window.localStorage.getItem('masterme:reader:width')
      if (savedWidth === 'narrow' || savedWidth === 'standard' || savedWidth === 'wide') setColumnWidth(savedWidth)
    } catch {}
  }, [])

  // Close floating options popover on outside pointerdown
  useEffect(() => {
    if (!showSettings) return
    const onPointerDown = (event: PointerEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(event.target as Node)) {
        setShowSettings(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [showSettings])

  const updateFontSize = (next: FontSize) => {
    setFontSize(next)
    try { window.localStorage.setItem('masterme:reader:font', next) } catch {}
  }

  const updateColumnWidth = (next: ColumnWidth) => {
    setColumnWidth(next)
    try { window.localStorage.setItem('masterme:reader:width', next) } catch {}
  }

  // Modern Web Guidance scroll progress fallback when CSS animation-timeline: scroll() is unsupported
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (typeof CSS !== 'undefined' && CSS.supports('animation-timeline', 'scroll()')) return
    const onScroll = () => {
      const bar = progressBarRef.current
      if (!bar) return
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0
      bar.style.transform = `scaleX(${ratio})`
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const loadMaterialsAndStats = useCallback(async (preferredId?: string) => {
    setLoadingMaterials(true)
    setError(null)
    try {
      const [list, stats] = await Promise.all([
        api.materials(),
        api.reviewStats(localTimezone()).catch(() => null),
      ])
      setMaterials(list)
      if (stats) setReviewStats(stats)
      let storedBookId: string | null = null
      try { storedBookId = window.localStorage.getItem('masterme:reader:active-book') } catch {}
      const candidate = preferredId ?? urlMaterialId ?? storedBookId ?? list.at(-1)?.id ?? ''
      if (candidate && list.some((item) => item.id === candidate)) {
        setSelectedMaterialId(candidate)
      } else if (list.at(-1)) {
        setSelectedMaterialId(list.at(-1)!.id)
      } else {
        setSelectedMaterialId('')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load materials.')
    } finally {
      setLoadingMaterials(false)
    }
  }, [urlMaterialId])

  useEffect(() => {
    void loadMaterialsAndStats()
  }, [loadMaterialsAndStats])

  // Load selected book outline & reading position
  useEffect(() => {
    if (!selectedMaterialId) {
      setMaterialDetail(null)
      setUnits([])
      setOutlineLoadedFor('')
      setSelectedUnitId(undefined)
      setReflow(null)
      setBlueprint(null)
      return
    }
    try { window.localStorage.setItem('masterme:reader:active-book', selectedMaterialId) } catch {}
    let cancelled = false
    setViewMode('reflow')
    setSelectedBlockIds(new Set())
    setExplanations({})
    setCardComposerKey(null)

    const loadBook = async () => {
      setLoadingChapter(true)
      setError(null)
      try {
        const [material, outline, position] = await Promise.all([
          api.material(selectedMaterialId),
          api.outline(selectedMaterialId).catch(() => [] as EditorialUnit[]),
          api.readingPosition(selectedMaterialId).catch(() => ({ offset: 0 })),
        ])
        if (cancelled) return
        setMaterialDetail(material)
        setUnits(outline)
        const urlOffset = Number(urlOffsetParam ?? '')
        const targetOffset = Number.isFinite(urlOffset) && urlOffset > 0 ? urlOffset : position.offset
        const matchedUnit =
          (urlUnitId ? outline.find((u) => u.id === urlUnitId) : undefined) ??
          outline.find((u) => targetOffset >= u.startOffset && targetOffset < u.endOffset) ??
          outline[0]
        setPendingPageTarget(targetOffset > 0 ? { offset: targetOffset } : 'first')
        setSelectedUnitId(matchedUnit?.id)
        setOutlineLoadedFor(selectedMaterialId)
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load chapter.')
      } finally {
        if (!cancelled) setLoadingChapter(false)
      }
    }
    void loadBook()
    return () => { cancelled = true }
  }, [selectedMaterialId, urlOffsetParam, urlUnitId])

  // Load reflowed book pages & saved cards for the active chapter
  useEffect(() => {
    if (!selectedMaterialId || outlineLoadedFor !== selectedMaterialId) return
    let cancelled = false
    const loadChapter = async () => {
      setLoadingChapter(true)
      setError(null)
      setRevealedChecks({})
      setSkippedChecks({})
      setSavedChecks({})
      setSelectedBlockIds(new Set())
      setCardComposerKey(null)
      try {
        const [chapterView, cards] = await Promise.all([
          api.chapterReflow(selectedMaterialId, selectedUnitId),
          api.studyCards(selectedMaterialId, selectedUnitId).catch(() => [] as StudyCard[]),
        ])
        if (cancelled) return
        setReflow(chapterView)
        setBlueprint(chapterView.blueprint)
        setChapterCards(cards.filter((card) => card.state !== 'DELETED'))

        const chapterPages = chapterView.pages.length
          ? chapterView.pages
          : [{
              pageNumber: chapterView.pageNumber ?? 1,
              startOffset: chapterView.startOffset,
              endOffset: chapterView.endOffset,
              blocks: chapterView.blocks,
              wordCount: chapterView.wordCount,
              estimatedMinutes: chapterView.estimatedMinutes,
            }]
        let resolvedIndex = 0
        if (pendingPageTarget === 'last') {
          resolvedIndex = Math.max(0, chapterPages.length - 1)
        } else if (typeof pendingPageTarget === 'object' && 'pageNumber' in pendingPageTarget) {
          const hit = chapterPages.findIndex((p) => p.pageNumber === pendingPageTarget.pageNumber)
          if (hit >= 0) resolvedIndex = hit
        } else if (typeof pendingPageTarget === 'object' && 'offset' in pendingPageTarget) {
          const hit = chapterPages.findIndex(
            (p) => pendingPageTarget.offset >= p.startOffset && pendingPageTarget.offset <= p.endOffset,
          )
          if (hit >= 0) resolvedIndex = hit
        }
        setPageIndex(resolvedIndex)
        const activeOffset = chapterPages[resolvedIndex]?.startOffset ?? chapterView.startOffset
        if (activeOffset > 0) {
          void api.setReadingPosition(selectedMaterialId, activeOffset).catch(() => undefined)
        }
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load chapter.')
      } finally {
        if (!cancelled) setLoadingChapter(false)
      }
    }
    void loadChapter()
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outlineLoadedFor, selectedMaterialId, selectedUnitId])

  // Sync site header & main shell width flush with Focus mode
  useEffect(() => {
    document.documentElement.dataset.readerFocus = activeMode ? 'off' : 'on'
    return () => {
      delete document.documentElement.dataset.readerFocus
    }
  }, [activeMode])

  const selectedMaterial = useMemo(
    () => materials.find((item) => item.id === selectedMaterialId) ?? null,
    [materials, selectedMaterialId],
  )

  const isPdf =
    selectedMaterial?.sourceType === 'PDF' ||
    materialDetail?.sourceType === 'PDF' ||
    reflow?.sourceType === 'PDF'

  const currentUnitIndex = useMemo(
    () => units.findIndex((unit) => unit.id === selectedUnitId),
    [selectedUnitId, units],
  )

  const pages: ReflowPage[] = useMemo(() => {
    if (!reflow) return []
    if (reflow.pages.length > 0) return reflow.pages
    return [{
      pageNumber: reflow.pageNumber ?? 1,
      startOffset: reflow.startOffset,
      endOffset: reflow.endOffset,
      blocks: reflow.blocks,
      wordCount: reflow.wordCount,
      estimatedMinutes: reflow.estimatedMinutes,
    }]
  }, [reflow])

  const activePage = pages[Math.min(pageIndex, Math.max(0, pages.length - 1))] ?? null
  const activeBlocks = useMemo(() => activePage?.blocks ?? [], [activePage])
  const selection = useMemo(
    () => combineSelectedBlocks(activeBlocks, selectedBlockIds),
    [activeBlocks, selectedBlockIds],
  )
  const currentBookPage = activePage?.pageNumber ?? reflow?.pageNumber ?? 1
  const totalBookPages = reflow?.totalBookPages ?? pages.length

  const pageBlockStartGlobalIndex = useMemo(() => {
    let count = 0
    for (let i = 0; i < Math.min(pageIndex, pages.length); i++) {
      count += pages[i]!.blocks.length
    }
    return count
  }, [pageIndex, pages])

  const pageMicroChecks = useMemo(() => {
    if (!blueprint || !activeMode) return [] as { check: ChapterBlueprint['microChecks'][number]; block: ReflowBlock | null }[]
    const pageBlocks = activePage?.blocks ?? []
    const pageEndGlobalIndex = pageBlockStartGlobalIndex + Math.max(0, pageBlocks.length - 1)
    const active = blueprint.microChecks.filter((check) => !skippedChecks[check.id])
    const onThisPage = active.filter(
      (check) => check.afterBlockIndex >= pageBlockStartGlobalIndex && check.afterBlockIndex <= pageEndGlobalIndex,
    )
    const chosen = onThisPage.length > 0 ? onThisPage : active.slice(0, 2)
    return chosen.map((check) => {
      const localIdx = check.afterBlockIndex - pageBlockStartGlobalIndex
      const block = pageBlocks[localIdx] ?? pageBlocks[0] ?? reflow?.blocks[0] ?? null
      return { check, block }
    })
  }, [activeMode, activePage, blueprint, pageBlockStartGlobalIndex, reflow, skippedChecks])

  const anchoredBlockIds = useMemo(() => {
    const ids = new Set<string>()
    for (const entry of pageMicroChecks) {
      if (entry.block) ids.add(entry.block.id)
    }
    return ids
  }, [pageMicroChecks])

  const selectPageIndex = useCallback((nextIndex: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, nextIndex))
    setPageIndex(clamped)
    setSelectedBlockIds(new Set())
    setCardComposerKey(null)
    const offset = pages[clamped]?.startOffset
    if (selectedMaterialId && offset !== undefined && offset >= 0) {
      void api.setReadingPosition(selectedMaterialId, offset).catch(() => undefined)
    }
  }, [pages, selectedMaterialId])

  const goPreviousPage = useCallback(() => {
    if (pageIndex > 0) {
      selectPageIndex(pageIndex - 1)
    } else if (currentUnitIndex > 0) {
      setPendingPageTarget('last')
      setSelectedUnitId(units[currentUnitIndex - 1]!.id)
    }
  }, [currentUnitIndex, pageIndex, selectPageIndex, units])

  const goNextPage = useCallback(() => {
    if (pageIndex < pages.length - 1) {
      selectPageIndex(pageIndex + 1)
    } else if (currentUnitIndex >= 0 && currentUnitIndex < units.length - 1) {
      setPendingPageTarget('first')
      setSelectedUnitId(units[currentUnitIndex + 1]!.id)
    }
  }, [currentUnitIndex, pageIndex, pages.length, selectPageIndex, units])

  const syncFromPdfPage = useCallback((pdfPageNumber: number) => {
    const inCurrent = pages.findIndex((p) => p.pageNumber === pdfPageNumber)
    if (inCurrent >= 0) {
      setPageIndex(inCurrent)
      return
    }
    const matchingUnit = units.findLast((u) => (u.pageNumber ?? 1) <= pdfPageNumber)
    if (matchingUnit && matchingUnit.id !== selectedUnitId) {
      setPendingPageTarget({ pageNumber: pdfPageNumber })
      setSelectedUnitId(matchingUnit.id)
    }
  }, [pages, selectedUnitId, units])

  // Keyboard shortcuts: Escape closes floating Options popover FIRST, then exits PDF mode; Left/Right turn pages in Clean Text
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showFullscreenChat) {
        event.preventDefault()
        setShowFullscreenChat(false)
        return
      }
      if (event.key === 'Escape' && showSettings) {
        event.preventDefault()
        setShowSettings(false)
        return
      }
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      if (event.key === 'Escape' && selectedBlockIds.size > 0) {
        event.preventDefault()
        setSelectedBlockIds(new Set())
        setCardComposerKey(null)
        return
      }
      if (viewMode === 'pdf' && event.key === 'Escape') {
        event.preventDefault()
        setViewMode('reflow')
        return
      }
      if (viewMode !== 'reflow') return
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goPreviousPage()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        goNextPage()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNextPage, goPreviousPage, selectedBlockIds.size, showFullscreenChat, showSettings, viewMode])

  useEffect(() => {
    setChatMessages([])
    setChatInput('')
    setChatError(null)
  }, [selectedMaterialId, selectedUnitId])

  useEffect(() => {
    if (!isFullscreen) setShowFullscreenChat(false)
  }, [isFullscreen])

  const handleFullscreenChatSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const question = chatInput.trim()
    if (!question || !selectedMaterialId || chatBusy) return
    const sourceBlocks = activePage?.blocks ?? reflow?.blocks ?? []
    const rawContext = sourceBlocks.map((b) => b.text).join('\n\n').trim() || reflow?.unitTitle || selectedMaterial?.title || ''
    const passage = (rawContext.length >= 15 ? rawContext : `${reflow?.unitTitle ?? selectedMaterial?.title ?? 'Chapter'}: ${rawContext}`).slice(0, 2800)
    const passageOffset = sourceBlocks[0]?.startOffset ?? activePage?.startOffset ?? 0
    setChatMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: question }])
    setChatInput('')
    setChatBusy(true)
    setChatError(null)
    try {
      const response = await api.explainPassage(selectedMaterialId, {
        unitId: selectedUnitId || undefined,
        passage,
        passageOffset,
        question,
        locale,
      })
      setChatMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: response.simpleExplanation }])
    } catch (err) {
      setChatError(err instanceof Error ? err.message : copy.chapterChatError)
    } finally {
      setChatBusy(false)
    }
  }

  const handleAddBook = async (event: React.FormEvent) => {
    event.preventDefault()
    setSubmittingBook(true)
    setError(null)
    try {
      if (addMode === 'file') {
        if (!fileInput) return
        const uploaded = await uploadMaterial(
          fileInput,
          titleInput,
          locale,
          (percent) => setUploadPercent(percent),
          'BOOK',
        )
        setShowAddBook(false)
        setTitleInput('')
        setFileInput(null)
        setUploadPercent(null)
        await loadMaterialsAndStats(uploaded.id)
      } else {
        const created = await api.createMaterial(
          titleInput.trim() || 'Untitled Reading',
          contentInput.trim(),
          locale,
        )
        setShowAddBook(false)
        setTitleInput('')
        setContentInput('')
        await loadMaterialsAndStats(created.id)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.loadError)
    } finally {
      setSubmittingBook(false)
    }
  }

  const handleDeleteBook = async () => {
    if (!selectedMaterialId) return
    if (!window.confirm(copy.deleteBookConfirm)) return
    setError(null)
    try {
      await api.deleteMaterial(selectedMaterialId)
      setShowSettings(false)
      await loadMaterialsAndStats()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.loadError)
    }
  }

  const handleGenerateBlueprint = async () => {
    if (!selectedMaterialId) return
    setGeneratingBlueprint(true)
    setError(null)
    try {
      const result = await api.chapterBlueprint(selectedMaterialId, {
        unitId: selectedUnitId,
        readingGoal: readingGoal.trim() || undefined,
        locale,
      })
      setBlueprint(result)
      void refreshBilling()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.blueprintError)
    } finally {
      setGeneratingBlueprint(false)
    }
  }

  const jumpToOffset = (offset: number | null) => {
    if (offset === null || !pages.length) return
    const targetPageIdx = pages.findIndex((p) => offset >= p.startOffset && offset <= p.endOffset)
    const resolvedPageIdx = targetPageIdx >= 0 ? targetPageIdx : 0
    const targetPage = pages[resolvedPageIdx]!
    const targetBlock =
      targetPage.blocks.find((block) => offset >= block.startOffset && offset <= block.endOffset) ??
      targetPage.blocks.find((block) => block.startOffset >= offset) ??
      targetPage.blocks[0]
    setViewMode('reflow')
    setPageIndex(resolvedPageIdx)
    if (targetBlock) {
      setJumpedBlockId(targetBlock.id)
      requestAnimationFrame(() => {
        blockRefs.current.get(targetBlock.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    }
  }

  const saveCardToMemory = async (input: {
    prompt: string
    answer: string
    sourceExcerpt: string
    sourceOffset: number
    type?: StudyCardType
  }) => {
    if (!selectedMaterialId) return
    const created = await api.createStudyCard(selectedMaterialId, {
      unitId: selectedUnitId,
      type: input.type ?? 'BASIC',
      prompt: input.prompt,
      answer: input.answer,
      sourceExcerpt: input.sourceExcerpt,
      sourceOffset: input.sourceOffset,
      activate: true,
    })
    setChapterCards((prev) => [...prev, created])
    setReviewStats((prev) => (prev ? { ...prev, activeCards: prev.activeCards + 1, dueNow: prev.dueNow + 1 } : prev))
    return created
  }

  const handleSaveMicroCheck = async (check: ChapterBlueprint['microChecks'][number], block: ReflowBlock | null) => {
    setSavingCheckId(check.id)
    setError(null)
    try {
      const excerpt = (block?.sourceExcerpt ?? check.sourceQuote ?? check.prompt).slice(0, 2900)
      await saveCardToMemory({
        prompt: check.prompt,
        answer: check.answer,
        sourceExcerpt: excerpt,
        sourceOffset: block?.startOffset ?? check.anchorOffset ?? 0,
        type: 'BASIC',
      })
      setSavedChecks((prev) => ({ ...prev, [check.id]: true }))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.cardSaveError)
    } finally {
      setSavingCheckId(null)
    }
  }

  const handleExplainSelection = async () => {
    if (!selectedMaterialId || !selection.combinedExcerpt || !selection.selectionKey) return
    const key = selection.selectionKey
    setExplainingKey(key)
    setError(null)
    try {
      const result = await api.explainPassage(selectedMaterialId, {
        unitId: selectedUnitId,
        passage: selection.combinedExcerpt,
        passageOffset: selection.startOffset,
        locale,
      })
      setExplanations((prev) => ({ ...prev, [key]: result }))
      void refreshBilling()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.explainError)
    } finally {
      setExplainingKey(null)
    }
  }

  const handleSaveManualCard = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selection.combinedExcerpt || !selection.selectionKey) return
    const key = selection.selectionKey
    setSavingManualCard(true)
    setError(null)
    try {
      await saveCardToMemory({
        type: cardType,
        prompt: cardPrompt.trim(),
        answer: cardAnswer.trim(),
        sourceExcerpt: selection.combinedExcerpt,
        sourceOffset: selection.startOffset,
      })
      setSavedSelectionFeedback((prev) => ({ ...prev, [key]: true }))
      setCardComposerKey(null)
      setCardPrompt('')
      setCardAnswer('')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.cardSaveError)
    } finally {
      setSavingManualCard(false)
    }
  }

  useEffect(() => {
    if (!generatingBlueprint) {
      setAiStageIndex(0)
      return
    }
    setAiStageIndex(0)
    const timer = window.setInterval(() => {
      setAiStageIndex((prev) => (prev < 2 ? prev + 1 : 2))
    }, 2200)
    return () => window.clearInterval(timer)
  }, [generatingBlueprint])

  const handleDeleteSavedCard = async (card: StudyCard) => {
    setDeletingCardId(card.id)
    setError(null)
    try {
      await api.reviseStudyCard(card.id, { expectedVersion: card.version, state: 'DELETED' })
      setChapterCards((prev) => prev.filter((item) => item.id !== card.id))
      if (reviewStats) {
        setReviewStats({ ...reviewStats, activeCards: Math.max(0, reviewStats.activeCards - 1) })
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.cardSaveError)
    } finally {
      setDeletingCardId(null)
    }
  }

  const renderHeading = (block: ReflowBlock) => {
    if (block.level === 1) return <h2 className={styles.blockHeading1}>{block.text}</h2>
    if (block.level === 3) return <h4 className={styles.blockHeading3}>{block.text}</h4>
    return <h3 className={styles.blockHeading2}>{block.text}</h3>
  }

  const renderAddBookForm = (inline = false) => (
    <form className={`material-form${inline ? ` compact-form ${styles.addBookForm}` : ''}`} onSubmit={handleAddBook}>
      <div className="material-mode" role="tablist">
        <button type="button" role="tab" aria-selected={addMode === 'file'} className={addMode === 'file' ? 'selected' : ''} onClick={() => setAddMode('file')}>
          {copy.uploadTab}
        </button>
        <button type="button" role="tab" aria-selected={addMode === 'paste'} className={addMode === 'paste' ? 'selected' : ''} onClick={() => setAddMode('paste')}>
          {copy.pasteTab}
        </button>
      </div>
      <div className={inline && addMode === 'file' ? styles.addBookFieldsRow : styles.addBookFieldsStack}>
        <label className="title-field">
          {copy.bookTitle}
          <input type="text" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder={copy.bookTitlePlaceholder} maxLength={160} />
        </label>
        {addMode === 'file' ? (
          <label>
            {copy.fileLabel}
            <input
              type="file"
              accept=".pdf,.epub,.md,.markdown,.txt,application/pdf,application/epub+zip,text/markdown,text/plain"
              onChange={(e) => setFileInput(e.target.files?.[0] ?? null)}
              required
            />
            <small>{copy.fileHint}</small>
          </label>
        ) : (
          <label>
            {copy.bookContent}
            <textarea value={contentInput} onChange={(e) => setContentInput(e.target.value)} placeholder={copy.bookContentPlaceholder} rows={6} required minLength={40} />
          </label>
        )}
      </div>
      {uploadPercent !== null && (
        <div className="upload-progress">
          <span>{copy.uploading} {uploadPercent}%</span>
          <progress max={100} value={uploadPercent} />
        </div>
      )}
      <div className={styles.panelActions}>
        <ActionButton type="submit" variant="primary" disabled={submittingBook || (addMode === 'file' ? !fileInput : contentInput.trim().length < 40)}>
          {submittingBook ? copy.uploading : addMode === 'file' ? copy.uploadSubmit : copy.pasteSubmit}
        </ActionButton>
        {inline && (
          <ActionButton type="button" variant="ghost" onClick={() => setShowAddBook(false)}>
            {copy.closeForm}
          </ActionButton>
        )}
      </div>
    </form>
  )

  if (!loadingMaterials && materials.length === 0) {
    return (
      <MotionConfig reducedMotion="user">
        <section className="onboarding">
          <div className="onboarding-shell">
            <div className="onboarding-intro">
              <h1>{copy.emptyTitle}</h1>
              <p>{copy.emptySubtitle}</p>
            </div>
            {renderAddBookForm(false)}
          </div>
          {error && <div className={styles.errorBox} role="alert">{error}</div>}
        </section>
      </MotionConfig>
    )
  }

  const canGoPrev = pageIndex > 0 || currentUnitIndex > 0
  const canGoNext = pageIndex < pages.length - 1 || (currentUnitIndex >= 0 && currentUnitIndex < units.length - 1)
  const passDirective =
    activePass === 'skim'
      ? copy.passSkimDirective
      : activePass === 'master'
        ? copy.passMasterDirective
        : copy.passDeepDirective

  const pdfSourceMaterial = materialDetail ?? selectedMaterial
  const effectivePdfTotal = pdfPageCount || totalBookPages
  const displayPage = viewMode === 'pdf' ? pdfCurrentPage : currentBookPage
  const displayTotal = viewMode === 'pdf' ? effectivePdfTotal : totalBookPages
  const folioAccessible = `${copy.pageLabel} ${displayPage}${displayTotal ? ` / ${displayTotal}` : ''}`
  const folioCompact = `${displayPage}${displayTotal ? ` / ${displayTotal}` : ''}`
  const navCanGoPrev = viewMode === 'pdf' ? pdfCurrentPage > 1 : canGoPrev
  const navCanGoNext = viewMode === 'pdf' ? (effectivePdfTotal > 0 && pdfCurrentPage < effectivePdfTotal) : canGoNext
  const handleNavPrev = () => {
    if (viewMode === 'pdf') {
      const next = Math.max(1, pdfCurrentPage - 1)
      setPdfCurrentPage(next)
      syncFromPdfPage(next)
      return
    }
    goPreviousPage()
  }
  const handleNavNext = () => {
    if (viewMode === 'pdf') {
      const next = effectivePdfTotal > 0 ? Math.min(effectivePdfTotal, pdfCurrentPage + 1) : pdfCurrentPage + 1
      setPdfCurrentPage(next)
      syncFromPdfPage(next)
      return
    }
    goNextPage()
  }

  const visiblePassTabs: readonly { id: 'master' | 'skim'; label: string; icon: 'sparkles' | 'fileText' }[] = [
    { id: 'master', label: copy.passMasterLabel, icon: 'sparkles' },
    { id: 'skim', label: copy.passSkimLabel, icon: 'fileText' },
  ]
  const effectivePass: 'master' | 'skim' = activePass === 'skim' ? 'skim' : 'master'
  const generateButtonLabel = `${blueprint ? copy.regenerateVerb : copy.generateVerb} ${copy.passMasterLabel} ${locale === 'en-US' ? 'and' : 'e'} ${copy.passSkimLabel}`
  const aiStageMessages = [copy.aiStage1, copy.aiStage2, copy.aiStage3]
  const allChapterQuestions = (blueprint?.microChecks ?? []).filter((check) => !skippedChecks[check.id])

  const renderPageNavBar = () => (
    <div className={`${styles.pageNavBar}${isFullscreen ? ` ${styles.fullscreenDock}` : ''}`}>
      <div className={styles.fullscreenDockGroup}>
        <button
          type="button"
          className={styles.pageArrowBtn}
          disabled={!navCanGoPrev}
          aria-label={copy.previousPage}
          title={copy.previousPage}
          onClick={handleNavPrev}
        >
          <Icon name="arrowLeft" />
        </button>
        <span className={styles.folioNumber} aria-label={folioAccessible}>
          {folioCompact}
        </span>
        <button
          type="button"
          className={`${styles.pageArrowBtn} ${styles.pageArrowPrimary}`}
          disabled={!navCanGoNext}
          aria-label={copy.nextPage}
          title={copy.nextPage}
          onClick={handleNavNext}
        >
          <Icon name="arrowRight" />
        </button>
      </div>

      {isFullscreen && (
        <>
          <span className={styles.dockDivider} aria-hidden="true" />
          <div className={styles.fullscreenDockGroup}>
            <button
              type="button"
              className={styles.dockBtn}
              disabled={fullscreenWidth <= 560}
              aria-label={copy.decreaseWidth}
              title={copy.decreaseWidth}
              onClick={() => updateFullscreenWidth(fullscreenWidth - 80)}
            >
              −
            </button>
            <span className={styles.dockWidthLabel} aria-hidden="true">
              {fullscreenWidth}px
            </span>
            <button
              type="button"
              className={styles.dockBtn}
              disabled={fullscreenWidth >= 1440}
              aria-label={copy.increaseWidth}
              title={copy.increaseWidth}
              onClick={() => updateFullscreenWidth(fullscreenWidth + 80)}
            >
              +
            </button>
          </div>

          {viewMode === 'reflow' && (
            <>
              <span className={styles.dockDivider} aria-hidden="true" />
              <div className={styles.fullscreenDockGroup} role="group" aria-label={copy.textSizeLabel}>
                <button
                  type="button"
                  className={`${styles.dockBtn}${fontSize === 'sm' ? ` ${styles.dockBtnActive}` : ''}`}
                  aria-label={copy.fontSmaller}
                  aria-pressed={fontSize === 'sm'}
                  onClick={() => updateFontSize('sm')}
                >
                  A-
                </button>
                <button
                  type="button"
                  className={`${styles.dockBtn}${fontSize === 'md' ? ` ${styles.dockBtnActive}` : ''}`}
                  aria-label={copy.fontDefault}
                  aria-pressed={fontSize === 'md'}
                  onClick={() => updateFontSize('md')}
                >
                  A
                </button>
                <button
                  type="button"
                  className={`${styles.dockBtn}${fontSize === 'lg' ? ` ${styles.dockBtnActive}` : ''}`}
                  aria-label={copy.fontLarger}
                  aria-pressed={fontSize === 'lg'}
                  onClick={() => updateFontSize('lg')}
                >
                  A+
                </button>
              </div>
            </>
          )}

          {isPdf && (
            <>
              <span className={styles.dockDivider} aria-hidden="true" />
              <div className={styles.fullscreenDockGroup} role="group" aria-label={copy.readingModeLabel}>
                <button
                  type="button"
                  className={`${styles.dockBtn}${viewMode === 'reflow' ? ` ${styles.dockBtnActive}` : ''}`}
                  aria-pressed={viewMode === 'reflow'}
                  onClick={() => setViewMode('reflow')}
                >
                  {copy.viewReflow}
                </button>
                <button
                  type="button"
                  className={`${styles.dockBtn}${viewMode === 'pdf' ? ` ${styles.dockBtnActive}` : ''}`}
                  aria-pressed={viewMode === 'pdf'}
                  onClick={() => {
                    setPdfCurrentPage(currentBookPage)
                    setViewMode('pdf')
                  }}
                >
                  {copy.viewPdf}
                </button>
              </div>
            </>
          )}

          <span className={styles.dockDivider} aria-hidden="true" />
          <div className={styles.fullscreenChatWrap}>
            <AnimatePresence initial={false}>
              {showFullscreenChat && (
                <motion.section
                  key="fullscreen-chapter-chat"
                  aria-label={copy.chapterChatLabel}
                  className={styles.fullscreenChatPanel}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={PANEL_TRANSITION}
                >
                  <header className={styles.fullscreenChatHead}>
                    <strong>{reflow?.unitTitle ?? selectedMaterial?.title ?? copy.chapterChatLabel}</strong>
                    <button
                      type="button"
                      className={styles.dockBtn}
                      aria-label={copy.closeForm}
                      onClick={() => setShowFullscreenChat(false)}
                    >
                      ×
                    </button>
                  </header>
                  <div className={styles.fullscreenChatList}>
                    {chatMessages.length === 0 ? (
                      <p className={styles.fullscreenChatEmpty}>{copy.chapterChatEmpty}</p>
                    ) : (
                      chatMessages.map((msg) => (
                        <p
                          key={msg.id}
                          className={`${styles.fullscreenChatMsg} ${msg.role === 'user' ? styles.fullscreenChatUser : styles.fullscreenChatBot}`}
                        >
                          {msg.text}
                        </p>
                      ))
                    )}
                    {chatBusy && <p className={styles.fullscreenChatEmpty}>{copy.chapterChatThinking}</p>}
                    {chatError && <p role="alert" className={styles.fullscreenChatError}>{chatError}</p>}
                  </div>
                  <form className={styles.fullscreenChatForm} onSubmit={handleFullscreenChatSubmit}>
                    <input
                      type="text"
                      value={chatInput}
                      maxLength={240}
                      disabled={chatBusy}
                      placeholder={copy.chapterChatPlaceholder}
                      aria-label={copy.chapterChatPlaceholder}
                      onChange={(event) => setChatInput(event.target.value)}
                    />
                    <button
                      type="submit"
                      className={styles.fullscreenChatSend}
                      disabled={chatBusy || !chatInput.trim()}
                      aria-label={copy.chapterChatSend}
                    >
                      ↑
                    </button>
                  </form>
                </motion.section>
              )}
            </AnimatePresence>
            <button
              type="button"
              className={`${styles.dockBtn} ${styles.dockAiBtn}${showFullscreenChat ? ` ${styles.dockBtnActive}` : ''}`}
              aria-label={copy.chapterChatLabel}
              title={copy.chapterChatLabel}
              aria-expanded={showFullscreenChat}
              onClick={() => setShowFullscreenChat((v) => !v)}
            >
              <Icon name="sparkles" />
              <span>{copy.chapterChatShort}</span>
            </button>
          </div>
          <span className={styles.dockDivider} aria-hidden="true" />
          <button
            type="button"
            className={styles.iconTrigger}
            aria-label={copy.exitFullscreen}
            title={copy.exitFullscreen}
            onClick={() => void toggleFullscreen()}
          >
            <Icon name="exitFullscreen" />
          </button>
        </>
      )}
    </div>
  )

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        layout
        transition={LAYOUT_TRANSITION}
        className={`${styles.shell}${!activeMode ? ` ${styles.shellFlow}` : ''}`}
      >
        <div ref={progressBarRef} className={styles.scrollProgress} aria-hidden="true" />

        {/* Visual-First Flush Single-Row Book Instrument Bar: [+] [Book ▾] [☰ N] | [Text|PDF] [Focus] [Aa] */}
        <motion.div layout transition={LAYOUT_TRANSITION} className={styles.instrumentBar}>
          <div className={styles.instrumentLeft}>
            <button
              type="button"
              className={`${styles.iconTrigger}${showAddBook ? ` ${styles.iconTriggerActive}` : ''}`}
              aria-label={showAddBook ? copy.closeForm : copy.addBook}
              title={showAddBook ? copy.closeForm : copy.addBook}
              aria-expanded={showAddBook}
              onClick={() => setShowAddBook((v) => !v)}
            >
              <Icon name={showAddBook ? 'close' : 'plus'} />
            </button>

            <div className={styles.inlineSelectWrap}>
              <span className={styles.inlineSelectIcon} aria-hidden="true"><Icon name="book" /></span>
              <select
                className={styles.inlineBookSelect}
                aria-label={copy.booksShelf}
                value={selectedMaterialId}
                onChange={(event) => setSelectedMaterialId(event.target.value)}
              >
                {materials.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}{item.sourceType ? ` (${item.sourceType})` : ''}
                  </option>
                ))}
              </select>
              <span className={styles.inlineSelectChevron} aria-hidden="true"><Icon name="chevron" /></span>
            </div>

            {units.length > 1 && (
              <button
                type="button"
                className={`${styles.countTrigger}${showChapters ? ` ${styles.iconTriggerActive}` : ''}`}
                aria-label={`${copy.toggleChapters} (${units.length})`}
                title={copy.toggleChapters}
                aria-expanded={showChapters}
                onClick={() => setShowChapters((v) => !v)}
              >
                <Icon name="list" />
                <span>{units.length}</span>
              </button>
            )}

            <button
              type="button"
              className={`${styles.iconTrigger} ${styles.iconTriggerDanger}`}
              aria-label={copy.deleteBook}
              title={copy.deleteBook}
              onClick={() => void handleDeleteBook()}
            >
              <Icon name="trash" />
            </button>
          </div>

          <div className={styles.instrumentRight}>
            {/* View Mode Tabs with Shared Sliding layoutId Pill */}
            {(isPdf || viewMode === 'pdf') && (
              <div className={styles.modeTabs} role="tablist" aria-label="View mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'reflow'}
                  onClick={() => setViewMode('reflow')}
                >
                  {viewMode === 'reflow' && (
                    <motion.span
                      layoutId="reader-view-pill"
                      className={styles.modeTabActiveBg}
                      transition={TAB_TRANSITION}
                    />
                  )}
                  <span className={styles.modeTabContent}>
                    <Icon name="fileText" />
                    <span>{copy.viewReflow}</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'pdf'}
                  onClick={() => {
                    setPdfCurrentPage(currentBookPage)
                    setViewMode('pdf')
                  }}
                >
                  {viewMode === 'pdf' && (
                    <motion.span
                      layoutId="reader-view-pill"
                      className={styles.modeTabActiveBg}
                      transition={TAB_TRANSITION}
                    />
                  )}
                  <span className={styles.modeTabContent}>
                    <Icon name="filePdf" />
                    <span>{copy.viewPdf}</span>
                  </span>
                </button>
              </div>
            )}

            {/* Tactile Dieter Rams Hardware Switch for Focus Mode */}
            <button
              type="button"
              role="switch"
              aria-checked={!activeMode}
              aria-label={copy.modeFlow}
              title={activeMode ? copy.readingModeFlowHint : copy.readingModeActiveHint}
              className={`${styles.focusSwitch}${!activeMode ? ` ${styles.focusSwitchOn}` : ''}`}
              onClick={() => setActiveMode((v) => !v)}
            >
              <Icon name="focus" />
              <span>{copy.modeFlow}</span>
              <span className={styles.switchTrack} aria-hidden="true">
                <motion.span
                  layout
                  transition={TAB_TRANSITION}
                  className={styles.switchThumb}
                />
              </span>
            </button>

            <button
              type="button"
              className={`${styles.iconTrigger}${isFullscreen ? ` ${styles.iconTriggerActive}` : ''}`}
              aria-label={isFullscreen ? copy.exitFullscreen : copy.fullscreen}
              title={isFullscreen ? copy.exitFullscreen : copy.fullscreen}
              aria-pressed={isFullscreen}
              onClick={() => void toggleFullscreen()}
            >
              <Icon name={isFullscreen ? 'exitFullscreen' : 'fullscreen'} />
            </button>

            {/* Glyph-Only Aa Floating Options Popover */}
            <div className={styles.optionsWrap} ref={optionsRef}>
              <button
                type="button"
                className={`${styles.glyphTrigger}${showSettings ? ` ${styles.iconTriggerActive}` : ''}`}
                aria-label={copy.readingSettingsTitle}
                title={copy.readingSettingsTitle}
                aria-expanded={showSettings}
                aria-haspopup="dialog"
                aria-controls="reader-options-popover"
                onClick={() => setShowSettings((v) => !v)}
              >
                Aa
              </button>

              <AnimatePresence initial={false}>
                {showSettings && (
                  <motion.div
                    key="reader-options-popover"
                    id="reader-options-popover"
                    role="dialog"
                    aria-label={copy.readingSettingsTitle}
                    className={styles.optionsPopover}
                    initial={{ opacity: 0, scale: 0.96, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -6 }}
                    transition={PANEL_TRANSITION}
                    style={{ transformOrigin: 'top right' }}
                  >
                    {viewMode === 'reflow' && (
                      <div className={styles.popoverRow}>
                        <span id="reader-text-size-label" className={styles.popoverLabel}>{copy.textSizeLabel}</span>
                        <div className={`${styles.segmented} ${styles.segmentedFull}`} role="group" aria-labelledby="reader-text-size-label">
                          <button type="button" aria-label={copy.fontSmaller} aria-pressed={fontSize === 'sm'} onClick={() => updateFontSize('sm')}>A-</button>
                          <button type="button" aria-label={copy.fontDefault} aria-pressed={fontSize === 'md'} onClick={() => updateFontSize('md')}>A</button>
                          <button type="button" aria-label={copy.fontLarger} aria-pressed={fontSize === 'lg'} onClick={() => updateFontSize('lg')}>A+</button>
                        </div>
                      </div>
                    )}

                    {selectedMaterialId && (
                      <div className={styles.popoverFooter}>
                        <button
                          type="button"
                          className={styles.deleteBookBtn}
                          aria-label={copy.deleteBook}
                          title={copy.deleteBook}
                          onClick={handleDeleteBook}
                        >
                          <Icon name="trash" />
                          <span>{copy.deleteShort}</span>
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>

        {/* Smoothly Animated Add Book Form */}
        <AnimatePresence initial={false}>
          {showAddBook && (
            <motion.div
              key="add-book-drawer"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={PANEL_TRANSITION}
              style={{ overflow: 'hidden' }}
            >
              {renderAddBookForm(true)}
            </motion.div>
          )}
        </AnimatePresence>

        {error && <div className={styles.errorBox} role="alert">{error}</div>}

        {/* Smoothly Animated Chapter TOC Drawer */}
        <AnimatePresence initial={false}>
          {showChapters && units.length > 1 && (
            <motion.aside
              key="chapter-toc-drawer"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={PANEL_TRANSITION}
              style={{ overflow: 'hidden' }}
              className={styles.chapterDrawer}
              aria-label={copy.chaptersTitle}
            >
              <div className={styles.railHeader}>
                <h2>{copy.chaptersTitle}</h2>
                <small>{units.length}</small>
              </div>
              <ul className={styles.chapterList}>
                {units.map((unit, idx) => (
                  <li key={unit.id}>
                    <button
                      type="button"
                      className={`${styles.chapterButton}${unit.id === selectedUnitId ? ` ${styles.chapterButtonActive}` : ''}`}
                      aria-current={unit.id === selectedUnitId ? 'true' : undefined}
                      onClick={() => {
                        setPendingPageTarget('first')
                        setSelectedUnitId(unit.id)
                      }}
                    >
                      <span>{unit.title || `${copy.chaptersTitle} ${idx + 1}`}</span>
                      {unit.pageNumber ? <span className={styles.chapterPage}>{unit.pageNumber}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Smooth FLIP Reading Folio + Marginalia Grid */}
        <div className={`${styles.spread}${!activeMode ? ` ${styles.spreadFlow}` : ''}`} ref={sheetTopRef}>
          <motion.section layout transition={LAYOUT_TRANSITION} className={styles.folioColumn}>
            <div
              ref={fullscreenRef}
              className={`${styles.fullscreenHost}${isFullscreen ? ` ${styles.fullscreenActive}` : ''}`}
            >
            <div
              className={styles.fullscreenSheetWrap}
              style={isFullscreen ? { maxWidth: `${fullscreenWidth}px` } : undefined}
            >
            {isFullscreen && (
              <>
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={copy.dragToResize}
                  title={copy.dragToResize}
                  className={`${styles.fullscreenResizeHandle} ${styles.fullscreenResizeLeft}`}
                  onPointerDown={(event) => startFullscreenResize('left', event)}
                />
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={copy.dragToResize}
                  title={copy.dragToResize}
                  className={`${styles.fullscreenResizeHandle} ${styles.fullscreenResizeRight}`}
                  onPointerDown={(event) => startFullscreenResize('right', event)}
                />
              </>
            )}
            <AnimatePresence mode="wait" initial={false}>
              {loadingChapter ? (
                <motion.div
                  key="chapter-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={CROSSFADE_TRANSITION}
                  className={styles.bookSheet}
                >
                  <p>{copy.loadingChapter}</p>
                </motion.div>
              ) : viewMode === 'pdf' && isPdf && pdfSourceMaterial ? (
                <motion.div
                  key="view-pdf"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={CROSSFADE_TRANSITION}
                  className={styles.viewFrame}
                >
                  <PdfBookViewer
                    materialId={pdfSourceMaterial.id}
                    title={pdfSourceMaterial.title}
                    excerpt=""
                    sourceOffset={activePage?.startOffset ?? reflow?.startOffset}
                    contentLength={materialDetail?.content.length ?? reflow?.endOffset ?? 1}
                    outlinePage={currentBookPage}
                    controlledPage={pdfCurrentPage}
                    onPageCountChange={setPdfPageCount}
                    hideToolbarPagination
                    isFullscreen={isFullscreen}
                    onToggleFullscreen={() => void toggleFullscreen()}
                    fullscreenLabel={copy.fullscreen}
                    exitFullscreenLabel={copy.exitFullscreen}
                    onPageChange={(p) => {
                      setPdfCurrentPage(p)
                      syncFromPdfPage(p)
                    }}
                    onBackToCleanText={() => setViewMode('reflow')}
                    backToCleanTextLabel={copy.backToCleanText}
                    backToCleanTextShort={copy.backToCleanTextShort}
                  />
                </motion.div>
              ) : (
                <motion.article
                  key="view-reflow"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={CROSSFADE_TRANSITION}
                  className={`${styles.bookSheet}${
                    textTurnSide === 'left'
                      ? ` ${styles.turnLeft}`
                      : textTurnSide === 'right'
                        ? ` ${styles.turnRight}`
                        : ''
                  }`}
                  title={
                    textTurnSide === 'left'
                      ? copy.previousPage
                      : textTurnSide === 'right'
                        ? copy.nextPage
                        : undefined
                  }
                  onPointerMove={(event) => {
                    const target = event.target instanceof Element ? event.target : null
                    if (target?.closest('button, a, input, select, textarea')) {
                      setTextTurnSide(null)
                      return
                    }
                    const bounds = event.currentTarget.getBoundingClientRect()
                    if (bounds.width <= 0) {
                      setTextTurnSide(null)
                      return
                    }
                    const ratio = (event.clientX - bounds.left) / bounds.width
                    if (ratio >= 0.9 && canGoNext) setTextTurnSide('right')
                    else if (ratio <= 0.1 && canGoPrev) setTextTurnSide('left')
                    else setTextTurnSide(null)
                  }}
                  onPointerLeave={() => setTextTurnSide(null)}
                  onClickCapture={(event) => {
                    const target = event.target instanceof Element ? event.target : null
                    if (target?.closest('button, a, input, select, textarea')) return
                    if (typeof window !== 'undefined' && window.getSelection()?.toString().trim()) return
                    const bounds = event.currentTarget.getBoundingClientRect()
                    if (bounds.width <= 0) return
                    const ratio = (event.clientX - bounds.left) / bounds.width
                    if (ratio >= 0.9 && canGoNext) {
                      event.stopPropagation()
                      goNextPage()
                    } else if (ratio <= 0.1 && canGoPrev) {
                      event.stopPropagation()
                      goPreviousPage()
                    }
                  }}
                >
                  {!isFullscreen && (
                    <header className={styles.folioHeader}>
                      <div className={styles.folioTitleGroup}>
                        <h1>{reflow?.unitTitle ?? selectedMaterial?.title ?? '…'}</h1>
                        {reflow && (
                          <small>
                            ~{activePage?.estimatedMinutes ?? reflow.estimatedMinutes} min
                            {' · '}{chapterCards.length} {copy.cardShort.toLowerCase()}
                          </small>
                        )}
                      </div>
                      <div className={styles.folioHeaderActions}>
                        <span className={styles.folioNumber} aria-label={folioAccessible}>
                          {folioCompact}
                        </span>
                        <button
                          type="button"
                          className={`${styles.iconTrigger}${isFullscreen ? ` ${styles.iconTriggerActive}` : ''}`}
                          aria-label={isFullscreen ? copy.exitFullscreen : copy.fullscreen}
                          title={isFullscreen ? copy.exitFullscreen : copy.fullscreen}
                          aria-pressed={isFullscreen}
                          onClick={() => void toggleFullscreen()}
                        >
                          <Icon name={isFullscreen ? 'exitFullscreen' : 'fullscreen'} />
                        </button>
                      </div>
                    </header>
                  )}

                  {(activePage?.blocks.length ?? 0) === 0 ? (
                    <div className={styles.emptyPageNotice}>
                      <span>{copy.emptyPageNote}</span>
                      {isPdf && (
                        <ActionButton type="button" variant="secondary" size="small" onClick={() => setViewMode('pdf')}>
                          <Icon name="filePdf" />
                          {copy.viewPdf}
                        </ActionButton>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`${styles.prose} ${
                        fontSize === 'sm' ? styles.fontSm : fontSize === 'lg' ? styles.fontLg : styles.fontMd
                      } ${
                        columnWidth === 'narrow'
                          ? styles.measureNarrow
                          : columnWidth === 'wide'
                            ? styles.measureWide
                            : styles.measureStandard
                      }`}
                    >
                      {activeBlocks.map((block, blockIndex) => {
                        const selectionState = getSelectionState(activeBlocks, selectedBlockIds, blockIndex)
                        const isSelected = selectionState === 'selected'
                        const isHeading = block.kind === 'heading'
                        const isJumped = jumpedBlockId === block.id
                        const isAnchored = anchoredBlockIds.has(block.id)
                        const showSelectionPanel =
                          selection.selectedBlocks.length > 0 && blockIndex === selection.lastSelectedIndex
                        const selectionExplanation = showSelectionPanel
                          ? explanations[selection.selectionKey]
                          : undefined

                        const handleToggleBlock = () => {
                          setSelectedBlockIds((prev) => toggleHierarchicalSelection(activeBlocks, prev, blockIndex))
                        }

                        return (
                          <motion.div key={block.id} layout="position" transition={LAYOUT_TRANSITION}>
                            <div
                              ref={(node) => {
                                if (node) blockRefs.current.set(block.id, node)
                                else blockRefs.current.delete(block.id)
                              }}
                              role="button"
                              tabIndex={0}
                              aria-pressed={isSelected}
                              className={`${styles.blockWrap} ${styles.blockInteractive}${
                                isHeading ? ` ${styles.blockHeadingWrap}` : ''
                              }${isSelected ? ` ${styles.blockSelected}` : ''}${
                                isJumped && !isSelected ? ` ${styles.blockJumped}` : ''
                              }${isAnchored && !isSelected && !isJumped ? ` ${styles.blockAnchored}` : ''}`}
                              onClick={handleToggleBlock}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault()
                                  handleToggleBlock()
                                }
                              }}
                            >
                              {isHeading ? (
                                renderHeading(block)
                              ) : block.kind === 'code' ? (
                                <pre className={styles.blockCode}><code>{block.text}</code></pre>
                              ) : block.kind === 'quote' ? (
                                <blockquote className={styles.blockQuote}>{block.text}</blockquote>
                              ) : block.kind === 'list_item' ? (
                                <p className={styles.blockListItem}>{block.text}</p>
                              ) : (
                                <p className={styles.blockParagraph}>{block.text}</p>
                              )}
                            </div>

                            <AnimatePresence initial={false}>
                              {showSelectionPanel && (
                                <motion.div
                                  key={`panel-${selection.selectionKey}`}
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  transition={PANEL_TRANSITION}
                                  style={{ overflow: 'hidden' }}
                                >
                                  <div className={styles.paragraphPanel} onClick={(e) => e.stopPropagation()}>
                                    <div className={styles.panelActions}>
                                      <span
                                        className={styles.selectionCountPill}
                                        aria-label={`${selection.selectedBlocks.length} ${copy.selectedCountLabel}`}
                                      >
                                        {selection.selectedBlocks.length}
                                      </span>
                                      <ActionButton
                                        type="button"
                                        variant="secondary"
                                        size="small"
                                        disabled={explainingKey === selection.selectionKey}
                                        aria-label={copy.explainPassage}
                                        title={copy.explainPassage}
                                        onClick={() => void handleExplainSelection()}
                                      >
                                        <Icon name="idea" />
                                        {explainingKey === selection.selectionKey ? copy.generatingVerb : copy.explainShort}
                                      </ActionButton>
                                      <ActionButton
                                        type="button"
                                        variant="primary"
                                        size="small"
                                        aria-label={copy.savePassageCard}
                                        title={copy.savePassageCard}
                                        onClick={() => {
                                          setCardComposerKey((prev) =>
                                            prev === selection.selectionKey ? null : selection.selectionKey,
                                          )
                                          setCardPrompt('')
                                          setCardAnswer('')
                                        }}
                                      >
                                        <Icon name="brain" />
                                        {copy.cardShort}
                                      </ActionButton>
                                      {savedSelectionFeedback[selection.selectionKey] && (
                                        <span className={styles.savedTag}>
                                          <Icon name="check" />
                                          {copy.savedToMemory}
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        className={styles.iconCloseBtn}
                                        aria-label={copy.closePanel}
                                        title={copy.clearSelection}
                                        onClick={() => {
                                          setSelectedBlockIds(new Set())
                                          setCardComposerKey(null)
                                        }}
                                      >
                                        <Icon name="close" />
                                      </button>
                                    </div>

                                    {explainingKey === selection.selectionKey && !selectionExplanation && (
                                      <div className={styles.aiLoadingBox} role="status" aria-live="polite">
                                        <div className={styles.aiLoadingHead}>
                                          <span className={styles.aiPulseDot} aria-hidden="true" />
                                          <span>{copy.aiExplainLoading}</span>
                                        </div>
                                        <div className={styles.aiShimmerStack} aria-hidden="true">
                                          <span className={styles.aiShimmerBar} />
                                          <span className={`${styles.aiShimmerBar} ${styles.aiShimmerShort}`} />
                                        </div>
                                      </div>
                                    )}

                                    {selectionExplanation && (
                                      <div className={styles.explainBox}>
                                        <p>{selectionExplanation.simpleExplanation}</p>
                                        {selectionExplanation.analogy && (
                                          <p><strong>{copy.analogyLabel}:</strong> {selectionExplanation.analogy}</p>
                                        )}
                                        {selectionExplanation.prerequisiteNote && (
                                          <p><strong>{copy.prerequisiteLabel}:</strong> {selectionExplanation.prerequisiteNote}</p>
                                        )}
                                        <div className={styles.suggestedCardBox}>
                                          <strong>{copy.suggestedCardTitle}</strong>
                                          <span><strong>Q:</strong> {selectionExplanation.suggestedCard.prompt}</span>
                                          <span><strong>A:</strong> {selectionExplanation.suggestedCard.answer}</span>
                                          <div>
                                            {savedSuggestedKey[selection.selectionKey] ? (
                                              <span className={styles.savedTag}>
                                                <Icon name="check" />
                                                {copy.savedToMemory}
                                              </span>
                                            ) : (
                                              <ActionButton
                                                type="button"
                                                variant="primary"
                                                size="small"
                                                aria-label={copy.saveSuggestedCard}
                                                title={copy.saveSuggestedCard}
                                                onClick={async () => {
                                                  const key = selection.selectionKey
                                                  try {
                                                    await saveCardToMemory({
                                                      prompt: selectionExplanation.suggestedCard.prompt,
                                                      answer: selectionExplanation.suggestedCard.answer,
                                                      sourceExcerpt: selection.combinedExcerpt,
                                                      sourceOffset: selection.startOffset,
                                                    })
                                                    setSavedSuggestedKey((prev) => ({ ...prev, [key]: true }))
                                                  } catch (err: unknown) {
                                                    setError(err instanceof Error ? err.message : copy.cardSaveError)
                                                  }
                                                }}
                                              >
                                                <Icon name="brain" />
                                                {copy.saveShort}
                                              </ActionButton>
                                            )}
                                          </div>
                                        </div>
                                        <InlineFeedback
                                          locale={locale}
                                          targetType="EXPLANATION"
                                          materialId={selectedMaterialId}
                                          unitId={selectedUnitId}
                                          targetSnippet={selectionExplanation.simpleExplanation}
                                        />
                                      </div>
                                    )}

                                    {cardComposerKey === selection.selectionKey && (
                                      <form className={styles.cardForm} onSubmit={(e) => void handleSaveManualCard(e)}>
                                        <div className={styles.segmented} role="group">
                                          <button type="button" aria-pressed={cardType === 'BASIC'} onClick={() => setCardType('BASIC')}>
                                            {copy.cardTypeBasic}
                                          </button>
                                          <button type="button" aria-pressed={cardType === 'CLOZE'} onClick={() => setCardType('CLOZE')}>
                                            {copy.cardTypeCloze}
                                          </button>
                                        </div>
                                        <label>
                                          {copy.questionPromptLabel}
                                          <textarea
                                            rows={2}
                                            value={cardPrompt}
                                            onChange={(e) => setCardPrompt(e.target.value)}
                                            placeholder={copy.questionPromptPlaceholder}
                                            required
                                          />
                                        </label>
                                        <label>
                                          {copy.answerPromptLabel}
                                          <textarea
                                            rows={2}
                                            value={cardAnswer}
                                            onChange={(e) => setCardAnswer(e.target.value)}
                                            placeholder={copy.answerPromptPlaceholder}
                                            required
                                          />
                                        </label>
                                        <div className={styles.panelActions}>
                                          <ActionButton type="submit" variant="primary" size="small" disabled={savingManualCard || !cardPrompt.trim() || !cardAnswer.trim()}>
                                            {savingManualCard ? '…' : copy.saveShort}
                                          </ActionButton>
                                        </div>
                                      </form>
                                    )}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </motion.div>
                        )
                      })}
                    </div>
                  )}

                </motion.article>
              )}
            </AnimatePresence>
            </div>
            {isFullscreen && selectedMaterial && renderPageNavBar()}
            </div>
          </motion.section>

          {/* Right 38% Marginalia & Active Recall Console with Smooth Exit/Enter */}
          <AnimatePresence initial={false}>
            {activeMode && (
              <motion.aside
                key="reader-marginalia"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 18 }}
                transition={PANEL_TRANSITION}
                className={styles.marginaliaColumn}
                aria-label={copy.marginaliaTitle}
              >
                <section className={styles.marginaliaSection}>
                  <div className={styles.marginaliaHeader}>
                    <span className={styles.marginaliaKicker}>{copy.blueprintTitle}</span>
                  </div>

                  <div className={styles.goalStack}>
                    <input
                      type="text"
                      value={readingGoal}
                      onChange={(e) => setReadingGoal(e.target.value)}
                      placeholder={copy.goalPlaceholder}
                      maxLength={240}
                    />
                    <ActionButton
                      type="button"
                      variant="primary"
                      disabled={generatingBlueprint || loadingChapter}
                      aria-label={generateButtonLabel}
                      onClick={handleGenerateBlueprint}
                    >
                      <Icon name="sparkles" />
                      <span>{generatingBlueprint ? copy.generatingVerb : generateButtonLabel}</span>
                      {!generatingBlueprint && <span className={styles.creditPill}>{copy.creditShort}</span>}
                    </ActionButton>
                  </div>

                  {/* Animated real-time AI generation progress */}
                  <AnimatePresence initial={false}>
                    {generatingBlueprint && (
                      <motion.div
                        key="blueprint-loading"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={PANEL_TRANSITION}
                        style={{ overflow: 'hidden' }}
                      >
                        <div className={styles.aiLoadingBox} role="status" aria-live="polite">
                          <div className={styles.aiLoadingHead}>
                            <span className={styles.aiPulseDot} aria-hidden="true" />
                            <span>{aiStageMessages[aiStageIndex]}</span>
                          </div>
                          <div className={styles.aiShimmerStack} aria-hidden="true">
                            <span className={styles.aiShimmerBar} />
                            <span className={styles.aiShimmerBar} />
                            <span className={`${styles.aiShimmerBar} ${styles.aiShimmerShort}`} />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Two Clean, High-Signal Tabs: Resumo | Perguntas */}
                  {blueprint && (
                    <>
                      <div className={styles.passTabs} role="tablist" aria-label={copy.blueprintTitle}>
                        {visiblePassTabs.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={effectivePass === tab.id}
                            onClick={() => setActivePass(tab.id)}
                          >
                            <span className={styles.passTabText}>
                              <Icon name={tab.icon} />
                              <span>{tab.label}</span>
                            </span>
                            {effectivePass === tab.id && (
                              <motion.span
                                layoutId="reader-pass-underline"
                                className={styles.passTabUnderline}
                                transition={TAB_TRANSITION}
                              />
                            )}
                          </button>
                        ))}
                      </div>

                      <div className={styles.blueprintContent}>
                        {effectivePass === 'skim' && (
                          <>
                            <div className={styles.thesisCard}>
                              <small>{copy.passOneTitle}</small>
                              <p>{blueprint.coreThesis}</p>
                            </div>
                            {blueprint.mentalModels.length > 0 && (
                              <div className={styles.modelList}>
                                {blueprint.mentalModels.slice(0, 3).map((model, idx) => (
                                  <article key={idx} className={styles.modelCard}>
                                    <strong>{model.title}</strong>
                                    <p>{model.summary}</p>
                                  </article>
                                ))}
                              </div>
                            )}
                            <InlineFeedback
                              locale={locale}
                              targetType="SUMMARY"
                              materialId={selectedMaterialId}
                              unitId={selectedUnitId}
                              targetSnippet={blueprint.coreThesis}
                            />
                          </>
                        )}

                        {effectivePass === 'master' && (
                          <div className={styles.questionsTabList}>
                            {allChapterQuestions.length === 0 ? (
                              <p className={styles.savedCardsEmpty}>{copy.noQuestionsYet}</p>
                            ) : (
                              allChapterQuestions.map((check) => {
                                const isRevealed = Boolean(revealedChecks[check.id])
                                const isSaved = Boolean(savedChecks[check.id])
                                const matchedBlock = activeBlocks[0] ?? null
                                return (
                                  <motion.article
                                    key={check.id}
                                    layout
                                    transition={LAYOUT_TRANSITION}
                                    className={styles.microCheck}
                                    aria-label={check.prompt}
                                  >
                                    <div className={styles.microCheckHeader}>
                                      <span className={styles.microCheckBadge}>
                                        {check.kind === 'PREDICT'
                                          ? copy.microCheckBadgePredict
                                          : check.kind === 'MECHANISM'
                                            ? copy.microCheckBadgeMechanism
                                            : copy.microCheckBadgeRecall}
                                      </span>
                                      <button
                                        type="button"
                                        className={styles.iconCloseBtn}
                                        aria-label={copy.skipCheck}
                                        title={copy.skipCheck}
                                        onClick={() => setSkippedChecks((prev) => ({ ...prev, [check.id]: true }))}
                                      >
                                        <Icon name="close" />
                                      </button>
                                    </div>
                                    <p className={styles.microCheckPrompt}>{check.prompt}</p>
                                    <AnimatePresence mode="wait" initial={false}>
                                      {!isRevealed ? (
                                        <motion.div
                                          key={`check-input-${check.id}`}
                                          initial={{ opacity: 0, y: 4 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          exit={{ opacity: 0, y: -4 }}
                                          transition={CROSSFADE_TRANSITION}
                                          className={styles.microCheckStage}
                                        >
                                          <textarea
                                            rows={2}
                                            className={styles.microCheckTextarea}
                                            value={checkNotes[check.id] ?? ''}
                                            onChange={(e) => setCheckNotes((prev) => ({ ...prev, [check.id]: e.target.value }))}
                                            placeholder={copy.microCheckPlaceholder}
                                          />
                                          <div className={styles.microCheckActions}>
                                            <ActionButton
                                              type="button"
                                              variant="primary"
                                              size="small"
                                              aria-label={copy.revealAnswer}
                                              onClick={() => setRevealedChecks((prev) => ({ ...prev, [check.id]: true }))}
                                            >
                                              {copy.revealShort}
                                            </ActionButton>
                                          </div>
                                        </motion.div>
                                      ) : (
                                        <motion.div
                                          key={`check-answer-${check.id}`}
                                          initial={{ opacity: 0, y: 4 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          exit={{ opacity: 0, y: -4 }}
                                          transition={PANEL_TRANSITION}
                                          className={styles.microCheckStage}
                                        >
                                          <div className={styles.microCheckAnswer}>{check.answer}</div>
                                          <div className={styles.microCheckActions}>
                                            {isSaved ? (
                                              <span className={styles.savedTag}>
                                                <Icon name="check" />
                                                {copy.savedToMemory}
                                              </span>
                                            ) : (
                                              <ActionButton
                                                type="button"
                                                variant="primary"
                                                size="small"
                                                disabled={savingCheckId === check.id}
                                                aria-label={copy.saveToMemory}
                                                onClick={() => void handleSaveMicroCheck(check, matchedBlock)}
                                              >
                                                <Icon name="brain" />
                                                {savingCheckId === check.id ? copy.savingCard : copy.saveShort}
                                              </ActionButton>
                                            )}
                                            <InlineFeedback
                                              locale={locale}
                                              targetType="QUESTION"
                                              materialId={selectedMaterialId}
                                              unitId={selectedUnitId}
                                              targetSnippet={check.prompt}
                                            />
                                          </div>
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </motion.article>
                                )
                              })
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </section>

                <section className={styles.marginaliaSection}>
                  <div className={styles.marginaliaHeader}>
                    <span className={styles.marginaliaKicker}>{copy.savedCardsSectionTitle}</span>
                    <span className={styles.marginaliaFolio}>{chapterCards.length}</span>
                  </div>
                  {chapterCards.length === 0 ? (
                    <p className={styles.savedCardsEmpty}>{copy.savedCardsEmpty}</p>
                  ) : (
                    <div className={styles.savedCardsList}>
                      {chapterCards.slice(0, 6).map((card) => (
                        <article key={card.id} className={styles.savedCardItem}>
                          <div className={styles.savedCardTopRow}>
                            <strong>{card.prompt}</strong>
                            <button
                              type="button"
                              className={styles.cardDeleteBtn}
                              disabled={deletingCardId === card.id}
                              aria-label={copy.deleteCard}
                              title={copy.deleteCard}
                              onClick={() => void handleDeleteSavedCard(card)}
                            >
                              <Icon name="trash" />
                            </button>
                          </div>
                          <small>{copy.pageLabel} {currentBookPage}</small>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </motion.aside>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
      {!isFullscreen && selectedMaterial && renderPageNavBar()}
    </MotionConfig>
  )
}
