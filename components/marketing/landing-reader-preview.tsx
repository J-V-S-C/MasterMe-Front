'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import type { ReflowBlock } from '../../lib/api'
import {
  combineSelectedBlocks,
  getSelectionState,
  toggleHierarchicalSelection,
} from '../reader/block-hierarchy'
import { Icon } from '../ui/icons'
import {
  CROSSFADE_TRANSITION,
  LAYOUT_TRANSITION,
  PANEL_TRANSITION,
  TAB_TRANSITION,
} from '../../lib/motion/presets'
import styles from './landing-page.module.css'

export type SpecimenSavedCard = {
  id: string
  question: string
  answer: string
  citation: string
}

export type SpecimenExplainMock = {
  summary: string
  analogyLabel: string
  analogy: string
  suggestedQuestion: string
  suggestedAnswer: string
}

export type LandingReaderPreviewCopy = {
  figureLabel: string
  bookTitle: string
  interactiveHint: string
  clickToSelectHint: string
  selectedBadge: string
  selectedCountLabel: string
  viewText: string
  viewPdf: string
  focusLabel: string
  fontSmaller: string
  fontDefault: string
  fontLarger: string
  chapterTitle: string
  sectionTitle: string
  paragraphs: readonly [string, string]
  codeHeader: string
  codeLines: readonly string[]
  pdfCaption: string
  pdfNote: string
  explainAction: string
  createCardAction: string
  clearSelectionLabel: string
  saveSuggestedCardAction: string
  cardSavedTag: string
  cardPromptLabel: string
  cardAnswerLabel: string
  saveManualCardAction: string
  cancelAction: string
  explainByBlock: {
    group: SpecimenExplainMock
    p1: SpecimenExplainMock
    p2: SpecimenExplainMock
    code: SpecimenExplainMock
  }
  sidebarLabel: string
  summaryHeading: string
  summaryLead: string
  summaryTakeaway: string
  questionsHeading: string
  cardsHeading: string
  microCheckPrompt: string
  microCheckPlaceholder: string
  revealAction: string
  hideAction: string
  saveAction: string
  savedAction: string
  groundedFeedbackTitle: string
  groundedFeedbackBody: string
  cardFrontHint: string
  cardBackLabel: string
  cardBackHint: string
  initialSavedCard: SpecimenSavedCard
  microCheckCardQuestion: string
  defaultCardCitation: string
}

export function LandingReaderPreview({ copy }: { copy: LandingReaderPreviewCopy }) {
  const [viewMode, setViewMode] = useState<'clean' | 'pdf'>('clean')
  const [focusMode, setFocusMode] = useState(false)
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md')

  // Real hierarchical multi-select state
  const [selectedBlockIds, setSelectedBlockIds] = useState<Set<string>>(() => new Set())
  const [explainedKeys, setExplainedKeys] = useState<Record<string, boolean>>({})
  const [savedSuggestedKeys, setSavedSuggestedKeys] = useState<Record<string, boolean>>({})
  const [composerOpenFor, setComposerOpenFor] = useState<string | null>(null)
  const [draftPrompt, setDraftPrompt] = useState('')
  const [draftAnswer, setDraftAnswer] = useState('')

  // Micro-check + live Saved Cards list (100% local state)
  const [recallText, setRecallText] = useState('')
  const [checked, setChecked] = useState(false)
  const [microCheckSaved, setMicroCheckSaved] = useState(false)
  const [addedCards, setAddedCards] = useState<SpecimenSavedCard[]>([])
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({})

  const specimenBlocks: ReflowBlock[] = useMemo(() => {
    const codeText = `${copy.codeHeader}\n${copy.codeLines.join('\n')}`
    return [
      {
        id: 'sp-h1',
        kind: 'heading',
        level: 1,
        text: copy.chapterTitle,
        sourceExcerpt: copy.chapterTitle,
        startOffset: 0,
        endOffset: copy.chapterTitle.length,
      },
      {
        id: 'sp-h2',
        kind: 'heading',
        level: 2,
        text: copy.sectionTitle,
        sourceExcerpt: copy.sectionTitle,
        startOffset: 60,
        endOffset: 60 + copy.sectionTitle.length,
      },
      {
        id: 'sp-p1',
        kind: 'paragraph',
        text: copy.paragraphs[0],
        sourceExcerpt: copy.paragraphs[0],
        startOffset: 120,
        endOffset: 120 + copy.paragraphs[0].length,
      },
      {
        id: 'sp-p2',
        kind: 'paragraph',
        text: copy.paragraphs[1],
        sourceExcerpt: copy.paragraphs[1],
        startOffset: 420,
        endOffset: 420 + copy.paragraphs[1].length,
      },
      {
        id: 'sp-code',
        kind: 'code',
        text: codeText,
        sourceExcerpt: codeText,
        startOffset: 760,
        endOffset: 760 + codeText.length,
      },
    ]
  }, [copy.chapterTitle, copy.codeHeader, copy.codeLines, copy.paragraphs, copy.sectionTitle])

  const selection = useMemo(
    () => combineSelectedBlocks(specimenBlocks, selectedBlockIds),
    [selectedBlockIds, specimenBlocks],
  )

  const resolveExplainMock = (): SpecimenExplainMock => {
    if (selection.selectedBlocks.length > 1) return copy.explainByBlock.group
    const only = selection.selectedBlocks[0]?.id
    if (only === 'sp-p1') return copy.explainByBlock.p1
    if (only === 'sp-p2') return copy.explainByBlock.p2
    if (only === 'sp-code') return copy.explainByBlock.code
    return copy.explainByBlock.group
  }

  const activeExplainMock = resolveExplainMock()
  const isExplained = Boolean(selection.selectionKey && explainedKeys[selection.selectionKey])
  const isSuggestedSaved = Boolean(selection.selectionKey && savedSuggestedKeys[selection.selectionKey])
  const isComposerOpen = Boolean(selection.selectionKey && composerOpenFor === selection.selectionKey)

  const liveSavedCards = [...addedCards, copy.initialSavedCard]

  const appendSavedCard = (id: string, question: string, answer: string) => {
    setAddedCards((prev) => {
      if (prev.some((card) => card.id === id)) return prev
      return [{ id, question, answer, citation: copy.defaultCardCitation }, ...prev]
    })
  }

  const handleOpenComposer = () => {
    if (!selection.selectionKey) return
    if (composerOpenFor === selection.selectionKey) {
      setComposerOpenFor(null)
      return
    }
    setDraftPrompt(activeExplainMock.suggestedQuestion)
    setDraftAnswer(activeExplainMock.suggestedAnswer)
    setComposerOpenFor(selection.selectionKey)
  }

  const saveManualCard = () => {
    const cleanPrompt = draftPrompt.trim()
    const cleanAnswer = draftAnswer.trim()
    if (!cleanPrompt) return
    appendSavedCard(
      `manual-${selection.selectionKey}-${addedCards.length}`,
      `P: ${cleanPrompt}`,
      cleanAnswer || activeExplainMock.suggestedAnswer,
    )
    setComposerOpenFor(null)
  }

  const handleSaveManualCard = (event: React.FormEvent) => {
    event.preventDefault()
    saveManualCard()
  }

  const handleToggleMicroCheckSave = () => {
    if (microCheckSaved) {
      setMicroCheckSaved(false)
      setAddedCards((prev) => prev.filter((card) => card.id !== 'microcheck-card'))
    } else {
      setMicroCheckSaved(true)
      appendSavedCard('microcheck-card', copy.microCheckCardQuestion, copy.groundedFeedbackBody)
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.figure
        id="specimen"
        layout
        transition={LAYOUT_TRANSITION}
        className={`${styles.specimen}${focusMode ? ` ${styles.specimenFocus}` : ''}`}
        aria-label={copy.figureLabel}
      >
        {/* Visual-First Single-Row Instrument Bar matching /study */}
        <motion.div layout transition={LAYOUT_TRANSITION} className={styles.specimenRail}>
          <div className={styles.specimenRailLeft}>
            <span className={styles.specimenBook}>
              <Icon name="book" />
              <span>{copy.bookTitle}</span>
            </span>
          </div>

          <div className={styles.specimenRailControls}>
            <div className={styles.modeTabs} role="tablist" aria-label={copy.viewText}>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'clean'}
                onClick={() => setViewMode('clean')}
              >
                {viewMode === 'clean' && (
                  <motion.span
                    layoutId="landing-view-pill"
                    className={styles.modeTabActiveBg}
                    transition={TAB_TRANSITION}
                  />
                )}
                <span className={styles.modeTabContent}>
                  <Icon name="fileText" />
                  <span>{copy.viewText}</span>
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'pdf'}
                onClick={() => setViewMode('pdf')}
              >
                {viewMode === 'pdf' && (
                  <motion.span
                    layoutId="landing-view-pill"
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

            <button
              type="button"
              role="switch"
              aria-checked={focusMode}
              aria-label={copy.focusLabel}
              className={`${styles.focusSwitch}${focusMode ? ` ${styles.focusSwitchOn}` : ''}`}
              onClick={() => setFocusMode((v) => !v)}
            >
              <Icon name="focus" />
              <span>{copy.focusLabel}</span>
              <span className={styles.switchTrack} aria-hidden="true">
                <motion.span layout transition={TAB_TRANSITION} className={styles.switchThumb} />
              </span>
            </button>

            {viewMode === 'clean' && (
              <div className={styles.segmented} role="group" aria-label={copy.fontDefault}>
                <button
                  type="button"
                  aria-label={copy.fontSmaller}
                  aria-pressed={fontScale === 'sm'}
                  onClick={() => setFontScale('sm')}
                >
                  A-
                </button>
                <button
                  type="button"
                  aria-label={copy.fontDefault}
                  aria-pressed={fontScale === 'md'}
                  onClick={() => setFontScale('md')}
                >
                  A
                </button>
                <button
                  type="button"
                  aria-label={copy.fontLarger}
                  aria-pressed={fontScale === 'lg'}
                  onClick={() => setFontScale('lg')}
                >
                  A+
                </button>
              </div>
            )}
          </div>
        </motion.div>

        {/* Interactive Discovery Cue */}
        {viewMode === 'clean' && (
          <div className={styles.specimenPromptStrip}>
            <Icon name="sparkles" />
            <span>{copy.interactiveHint}</span>
          </div>
        )}

        {/* 62% Reading Folio + 38% Marginalia Console */}
        <div className={`${styles.specimenSpread}${focusMode ? ` ${styles.specimenSpreadFocus}` : ''}`}>
          <motion.div layout transition={LAYOUT_TRANSITION} className={styles.specimenFolioPane}>
            <AnimatePresence mode="wait" initial={false}>
              {viewMode === 'clean' ? (
                <motion.div
                  key="specimen-clean"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={CROSSFADE_TRANSITION}
                  className={`${styles.specimenProse} ${
                    fontScale === 'sm'
                      ? styles.specimenFontSm
                      : fontScale === 'lg'
                        ? styles.specimenFontLg
                        : styles.specimenFontMd
                  }`}
                >
                  {specimenBlocks.map((block, index) => {
                    const state = getSelectionState(specimenBlocks, selectedBlockIds, index)
                    const isSelected = state === 'selected'
                    const isLastSelected =
                      selection.selectedBlocks.length > 0 && index === selection.lastSelectedIndex

                    const handleToggle = () => {
                      setSelectedBlockIds((prev) => toggleHierarchicalSelection(specimenBlocks, prev, index))
                    }

                    return (
                      <motion.div key={block.id} layout="position" transition={LAYOUT_TRANSITION}>
                        <div
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          className={`${styles.specimenBlock}${isSelected ? ` ${styles.specimenBlockSelected}` : ''}`}
                          onClick={handleToggle}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              handleToggle()
                            }
                          }}
                        >
                          <span className={styles.specimenBlockTag} aria-hidden="true">
                            {isSelected ? copy.selectedBadge : copy.clickToSelectHint}
                          </span>

                          {block.kind === 'heading' && block.level === 1 ? (
                            <h2 className={styles.specimenH1}>{block.text}</h2>
                          ) : block.kind === 'heading' ? (
                            <h3 className={styles.specimenH2}>{block.text}</h3>
                          ) : block.kind === 'code' ? (
                            <pre className={styles.specimenCode}>
                              <span className={styles.specimenCodeHeader}>{copy.codeHeader}</span>
                              <code>{copy.codeLines.join('\n')}</code>
                            </pre>
                          ) : (
                            <p>{block.text}</p>
                          )}
                        </div>

                        {/* Unified Inline Action Panel anchored below the last selected block */}
                        <AnimatePresence initial={false}>
                          {isLastSelected && (
                            <motion.div
                              key={`specimen-panel-${selection.selectionKey}`}
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={PANEL_TRANSITION}
                              style={{ overflow: 'hidden' }}
                            >
                              <div className={styles.specimenInlinePanel} onClick={(e) => e.stopPropagation()}>
                                <div className={styles.specimenInlineBar}>
                                  <span
                                    className={styles.selectionCountPill}
                                    aria-label={`${selection.selectedBlocks.length} ${copy.selectedCountLabel}`}
                                  >
                                    {selection.selectedBlocks.length}
                                  </span>
                                  <button
                                    type="button"
                                    className={styles.specimenSecondaryBtn}
                                    onClick={() =>
                                      setExplainedKeys((prev) => ({ ...prev, [selection.selectionKey]: true }))
                                    }
                                  >
                                    <Icon name="idea" />
                                    <span>{copy.explainAction}</span>
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.specimenPrimaryBtn}
                                    onClick={handleOpenComposer}
                                  >
                                    <Icon name="brain" />
                                    <span>{copy.createCardAction}</span>
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.specimenCloseBtn}
                                    aria-label={copy.clearSelectionLabel}
                                    title={copy.clearSelectionLabel}
                                    onClick={() => {
                                      setSelectedBlockIds(new Set())
                                      setComposerOpenFor(null)
                                    }}
                                  >
                                    <Icon name="close" />
                                  </button>
                                </div>

                                {isExplained && (
                                  <div className={styles.specimenExplainResult} role="status">
                                    <p>{activeExplainMock.summary}</p>
                                    <p>
                                      <strong>{activeExplainMock.analogyLabel}:</strong> {activeExplainMock.analogy}
                                    </p>
                                    <div className={styles.specimenSuggestedCard}>
                                      <span><strong>Q:</strong> {activeExplainMock.suggestedQuestion}</span>
                                      <span><strong>A:</strong> {activeExplainMock.suggestedAnswer}</span>
                                      {isSuggestedSaved ? (
                                        <span className={styles.specimenSavedTag}>
                                          <Icon name="check" />
                                          {copy.cardSavedTag}
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          className={styles.specimenPrimaryBtn}
                                          onClick={() => {
                                            setSavedSuggestedKeys((prev) => ({
                                              ...prev,
                                              [selection.selectionKey]: true,
                                            }))
                                            appendSavedCard(
                                              `suggested-${selection.selectionKey}`,
                                              `P: ${activeExplainMock.suggestedQuestion}`,
                                              activeExplainMock.suggestedAnswer,
                                            )
                                          }}
                                        >
                                          <Icon name="brain" />
                                          <span>{copy.saveSuggestedCardAction}</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {isComposerOpen && (
                                  <form className={styles.specimenCardForm} onSubmit={handleSaveManualCard}>
                                    <label>
                                      <span>{copy.cardPromptLabel}</span>
                                      <textarea
                                        rows={2}
                                        value={draftPrompt}
                                        onChange={(e) => setDraftPrompt(e.target.value)}
                                        onInput={(e) => setDraftPrompt((e.target as HTMLTextAreaElement).value)}
                                        required
                                      />
                                    </label>
                                    <label>
                                      <span>{copy.cardAnswerLabel}</span>
                                      <textarea
                                        rows={2}
                                        value={draftAnswer}
                                        onChange={(e) => setDraftAnswer(e.target.value)}
                                        onInput={(e) => setDraftAnswer((e.target as HTMLTextAreaElement).value)}
                                        required
                                      />
                                    </label>
                                    <div className={styles.microCheckActions}>
                                      <button
                                        type="submit"
                                        className={styles.specimenPrimaryBtn}
                                        onClick={(event) => {
                                          event.preventDefault()
                                          saveManualCard()
                                        }}
                                      >
                                        <Icon name="check" />
                                        <span>{copy.saveManualCardAction}</span>
                                      </button>
                                      <button
                                        type="button"
                                        className={styles.specimenSecondaryBtn}
                                        onClick={() => setComposerOpenFor(null)}
                                      >
                                        {copy.cancelAction}
                                      </button>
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
                </motion.div>
              ) : (
                <motion.div
                  key="specimen-pdf"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={CROSSFADE_TRANSITION}
                  className={styles.specimenPdfPane}
                >
                  <div className={styles.specimenPdfPage}>
                    <div className={styles.specimenPdfTop}>
                      <span>{copy.chapterTitle}</span>
                    </div>
                    <p className={styles.specimenPdfTitle}>{copy.sectionTitle}</p>
                    <p className={styles.specimenPdfText}>{copy.paragraphs[0]}</p>
                    <p className={styles.specimenPdfHighlight}>{copy.paragraphs[1]}</p>
                    <small className={styles.specimenPdfNote}>{copy.pdfNote}</small>
                  </div>
                  <p className={styles.specimenPdfCaption}>{copy.pdfCaption}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <AnimatePresence initial={false}>
            {!focusMode && (
              <motion.aside
                key="specimen-marginalia"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={PANEL_TRANSITION}
                className={styles.specimenMarginalia}
                aria-label={copy.sidebarLabel}
              >
                {/* Chapter Summary */}
                <div className={styles.marginaliaBlock}>
                  <span className={styles.marginaliaKicker}>{copy.summaryHeading}</span>
                  <div className={styles.passSummary}>
                    <p>{copy.summaryLead}</p>
                    <small>{copy.summaryTakeaway}</small>
                  </div>
                </div>

                {/* Generated Question */}
                <div className={styles.marginaliaBlock}>
                  <span className={styles.marginaliaKicker}>{copy.questionsHeading}</span>
                  <p className={styles.microCheckQuestion}>{copy.microCheckPrompt}</p>
                  <textarea
                    className={styles.microCheckTextarea}
                    rows={2}
                    value={recallText}
                    onChange={(event) => setRecallText(event.target.value)}
                    placeholder={copy.microCheckPlaceholder}
                    aria-label={copy.microCheckPrompt}
                  />
                  <div className={styles.microCheckActions}>
                    <button
                      type="button"
                      className={styles.specimenPrimaryBtn}
                      onClick={() => setChecked((prev) => !prev)}
                    >
                      {checked ? copy.hideAction : copy.revealAction}
                    </button>
                    <button
                      type="button"
                      className={microCheckSaved ? styles.specimenSavedBtn : styles.specimenSecondaryBtn}
                      aria-pressed={microCheckSaved}
                      onClick={handleToggleMicroCheckSave}
                    >
                      <Icon name={microCheckSaved ? 'check' : 'brain'} />
                      <span>{microCheckSaved ? copy.savedAction : copy.saveAction}</span>
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {checked && (
                      <motion.div
                        key="specimen-feedback"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={PANEL_TRANSITION}
                        style={{ overflow: 'hidden' }}
                      >
                        <div className={styles.microCheckFeedback} role="status">
                          <strong>{copy.groundedFeedbackTitle}</strong>
                          <p>{copy.groundedFeedbackBody}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Saved 3D Flip Cards */}
                <div className={styles.marginaliaBlock}>
                  <div className={styles.marginaliaHeadRow}>
                    <span className={styles.marginaliaKicker}>{copy.cardsHeading}</span>
                    <span className={styles.savedCountBadge} aria-label={`${liveSavedCards.length}`}>
                      {liveSavedCards.length}
                    </span>
                  </div>
                  <div className={styles.savedCardsStack}>
                    {liveSavedCards.map((card, idx) => {
                      const isFlipped = Boolean(expandedCardIds[card.id])
                      return (
                        <motion.div
                          key={card.id}
                          layout="position"
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={CROSSFADE_TRANSITION}
                          className={styles.savedFlipScene}
                        >
                          <button
                            type="button"
                            className={`${styles.savedFlipCard}${idx === 0 && addedCards.length > 0 ? ` ${styles.savedFlipCardNew}` : ''}${isFlipped ? ` ${styles.savedFlipCardFlipped}` : ''}`}
                            aria-pressed={isFlipped}
                            onClick={() =>
                              setExpandedCardIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                            }
                          >
                            <span className={styles.savedFlipInner}>
                              <span
                                className={`${styles.savedFlipFace} ${styles.savedFlipFront}`}
                                aria-hidden={isFlipped}
                              >
                                <strong>{card.question}</strong>
                                <span className={styles.savedFlipMeta}>
                                  <small>{card.citation}</small>
                                  <span className={styles.savedFlipHint}>{copy.cardFrontHint} ↻</span>
                                </span>
                              </span>
                              <span
                                className={`${styles.savedFlipFace} ${styles.savedFlipBack}`}
                                aria-hidden={!isFlipped}
                              >
                                <span className={styles.savedFlipBackLabel}>{copy.cardBackLabel}</span>
                                <span className={styles.savedFlipAnswer}>{card.answer}</span>
                                <span className={styles.savedFlipMeta}>
                                  <small>{card.citation}</small>
                                  <span className={styles.savedFlipHint}>↺ {copy.cardBackHint}</span>
                                </span>
                              </span>
                            </span>
                          </button>
                        </motion.div>
                      )
                    })}
                  </div>
                </div>
              </motion.aside>
            )}
          </AnimatePresence>
        </div>

      </motion.figure>
    </MotionConfig>
  )
}
