'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  api,
  type CardRating,
  type CardReveal,
  type MaterialSummary,
  type ReviewQueue,
  type ReviewQueueItem,
  type ReviewStats,
  type StudyCard,
} from '../../lib/api'
import { useI18n } from '../../lib/localization/i18n'
import { CROSSFADE_TRANSITION, LAYOUT_TRANSITION, PANEL_TRANSITION } from '../../lib/motion/presets'
import { readerCopy } from '../reader/reader-copy'
import { ActionButton } from '../ui/action-button'
import { Icon } from '../ui/icons'
import styles from './retention-hub.module.css'

function localTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return '00000000-0000-4000-8000-000000000000'.replace(/[0]/g, () => Math.floor(Math.random() * 16).toString(16))
}

export function RetentionHub() {
  const { locale } = useI18n()
  const copy = readerCopy(locale)

  const [stats, setStats] = useState<ReviewStats | null>(null)
  const [queue, setQueue] = useState<ReviewQueue | null>(null)
  const [materials, setMaterials] = useState<MaterialSummary[]>([])
  const [bankMaterialId, setBankMaterialId] = useState<string>('')
  const [bankCards, setBankCards] = useState<StudyCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Active card session state
  const [typedRecall, setTypedRecall] = useState('')
  const [revealed, setRevealed] = useState<CardReveal | null>(null)
  const [revealing, setRevealing] = useState(false)
  const [ratingBusy, setRatingBusy] = useState(false)
  const [lastFeedback, setLastFeedback] = useState<string | null>(null)
  const [sessionReviewedCount, setSessionReviewedCount] = useState(0)

  // Memory bank inline edit state
  const [editingCardId, setEditingCardId] = useState<string | null>(null)
  const [editPrompt, setEditPrompt] = useState('')
  const [editAnswer, setEditAnswer] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const loadHub = useCallback(async () => {
    setLoading(true)
    setError(null)
    const tz = localTimezone()
    try {
      const [nextStats, nextQueue, nextMaterials] = await Promise.all([
        api.reviewStats(tz),
        api.reviewQueue(tz, 30),
        api.materials(),
      ])
      setStats(nextStats)
      setQueue(nextQueue)
      setMaterials(nextMaterials)
      let activeBookId: string | null = null
      try { activeBookId = window.localStorage.getItem('masterme:reader:active-book') } catch {}
      setBankMaterialId((prev) => {
        if (prev && nextMaterials.some((m) => m.id === prev)) return prev
        if (activeBookId && nextMaterials.some((m) => m.id === activeBookId)) return activeBookId
        return nextMaterials.at(-1)?.id || ''
      })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load review queue.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadHub()
  }, [loadHub])

  useEffect(() => {
    if (!bankMaterialId) {
      setBankCards([])
      return
    }
    let cancelled = false
    api.studyCards(bankMaterialId)
      .then((cards) => { if (!cancelled) setBankCards(cards.filter((c) => c.state !== 'DELETED')) })
      .catch(() => { if (!cancelled) setBankCards([]) })
    return () => { cancelled = true }
  }, [bankMaterialId])

  const cardItems = useMemo(
    () => (queue?.items ?? []).filter((item): item is Extract<ReviewQueueItem, { kind: 'CARD' }> => item.kind === 'CARD'),
    [queue],
  )
  const currentCard = cardItems[0] ?? null

  const handleReveal = useCallback(async () => {
    if (!currentCard || revealing || revealed) return
    setRevealing(true)
    setError(null)
    try {
      const result = await api.revealStudyCard(currentCard.id, {
        requestId: makeUuid(),
        expectedVersion: currentCard.cardVersion,
        ...(typedRecall.trim() ? { answer: typedRecall.trim() } : {}),
      })
      setRevealed(result)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.loadError)
    } finally {
      setRevealing(false)
    }
  }, [copy.loadError, currentCard, revealed, revealing, typedRecall])

  const handleRate = useCallback(async (rating: CardRating) => {
    if (!currentCard || !revealed || ratingBusy) return
    setRatingBusy(true)
    setError(null)
    try {
      const result = await api.rateStudyCard(currentCard.id, {
        requestId: makeUuid(),
        reviewId: revealed.reviewId,
        rating,
      })
      const nextDate = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(new Date(result.dueAt))
      setLastFeedback(`${copy.nextDuePrefix} ${nextDate} (${result.intervalDays}d)`)
      setSessionReviewedCount((count) => count + 1)
      setRevealed(null)
      setTypedRecall('')
      const tz = localTimezone()
      const [nextStats, nextQueue] = await Promise.all([
        api.reviewStats(tz),
        api.reviewQueue(tz, 30),
      ])
      setStats(nextStats)
      setQueue(nextQueue)
      if (bankMaterialId === currentCard.materialId) {
        const refreshed = await api.studyCards(bankMaterialId).catch(() => null)
        if (refreshed) setBankCards(refreshed.filter((c) => c.state !== 'DELETED'))
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.loadError)
    } finally {
      setRatingBusy(false)
    }
  }, [bankMaterialId, copy.loadError, copy.nextDuePrefix, currentCard, locale, ratingBusy, revealed])

  const handleSnooze = async () => {
    if (!currentCard) return
    setError(null)
    try {
      await api.studyCardReminder(currentCard.id, { action: 'POSTPONE', days: 2 })
      setRevealed(null)
      setTypedRecall('')
      await loadHub()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.loadError)
    }
  }

  const handleArchiveCurrent = async () => {
    if (!currentCard) return
    setError(null)
    try {
      await api.reviseStudyCard(currentCard.id, {
        expectedVersion: currentCard.cardVersion,
        state: 'ARCHIVED',
      })
      setRevealed(null)
      setTypedRecall('')
      await loadHub()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.loadError)
    }
  }

  // Keyboard shortcuts for effortless daily review: Space to reveal, 1-4 to rate
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      if (!currentCard) return
      if (!revealed && event.code === 'Space') {
        event.preventDefault()
        void handleReveal()
      } else if (revealed) {
        if (event.key === '1') void handleRate('AGAIN')
        else if (event.key === '2') void handleRate('HARD')
        else if (event.key === '3') void handleRate('GOOD')
        else if (event.key === '4') void handleRate('EASY')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentCard, handleRate, handleReveal, revealed])

  const handleSaveBankEdit = async (card: StudyCard) => {
    setSavingEdit(true)
    setError(null)
    try {
      const updated = await api.reviseStudyCard(card.id, {
        expectedVersion: card.version,
        prompt: editPrompt.trim(),
        answer: editAnswer.trim(),
      })
      setBankCards((prev) => prev.map((item) => (item.id === card.id ? updated : item)))
      setEditingCardId(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.cardSaveError)
    } finally {
      setSavingEdit(false)
    }
  }

  const handleToggleCardState = async (card: StudyCard, nextState: 'ACTIVE' | 'ARCHIVED') => {
    setError(null)
    try {
      const updated = await api.reviseStudyCard(card.id, {
        expectedVersion: card.version,
        state: nextState,
      })
      setBankCards((prev) => prev.map((item) => (item.id === card.id ? updated : item)))
      const tz = localTimezone()
      const [nextStats, nextQueue] = await Promise.all([api.reviewStats(tz), api.reviewQueue(tz, 30)])
      setStats(nextStats)
      setQueue(nextQueue)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.loadError)
    }
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className={styles.hub}>
      {/* Full-Width Flush Review Instrument Strip */}
      <div className={styles.topStrip}>
        <header className={styles.header}>
          <h1>{copy.reviewTitle}</h1>
        </header>

        {stats && (
          <section className={styles.statsGrid} aria-label="Retention summary">
            <div className={styles.statCard}>
              <span>{copy.statActive}</span>
              <strong>{stats.activeCards}</strong>
            </div>
            <div className={`${styles.statCard} ${styles.statHighlight}`}>
              <span>{copy.statDue}</span>
              <strong>{stats.dueNow}</strong>
            </div>
            <div className={styles.statCard}>
              <span>{copy.statReviewed}</span>
              <strong>{stats.reviewedToday}</strong>
            </div>
            <div className={`${styles.statCard} ${styles.statLongTerm}`}>
              <span>{copy.statLongTerm}</span>
              <strong>{stats.longTermCards}</strong>
            </div>
          </section>
        )}
      </div>

      {lastFeedback && <div className={styles.toastBar} role="status">{lastFeedback}</div>}
      {error && <div className={styles.errorBox} role="alert">{error}</div>}

      {/* Cohesive 62/38 Instrument Spread */}
      <div className={styles.spread}>
        <div className={styles.deckColumn}>
          <AnimatePresence mode="wait" initial={false}>
            {loading ? (
              <motion.div
                key="review-loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={CROSSFADE_TRANSITION}
                className={styles.caughtUp}
              >
                <p>…</p>
              </motion.div>
            ) : currentCard ? (
              <motion.section
                key={currentCard.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={PANEL_TRANSITION}
                className={styles.reviewDeck}
                aria-label="Active memory card"
              >
          <div className={styles.deckMeta}>
            <span className={styles.bookBadge}>
              <Icon name="book" />
              {currentCard.materialTitle}
            </span>
            <span>
              {copy.cardProgress} 1 {copy.of} {cardItems.length}
            </span>
          </div>

          <h2 className={styles.cardFront}>{currentCard.front}</h2>

          <AnimatePresence mode="wait" initial={false}>
          {!revealed ? (
            <motion.div
              key="recall-prompt"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={CROSSFADE_TRANSITION}
              className={styles.deckStage}
            >
              <textarea
                rows={3}
                className={styles.recallTextarea}
                value={typedRecall}
                onChange={(e) => setTypedRecall(e.target.value)}
                placeholder={copy.optionalRecallInput}
              />
              <div className={styles.deckActions}>
                <ActionButton
                  type="button"
                  variant="primary"
                  disabled={revealing}
                  aria-label={copy.revealShortcut}
                  onClick={() => void handleReveal()}
                >
                  <span>{copy.revealShort}</span>
                  <kbd className={styles.kbdHint}>Space</kbd>
                </ActionButton>
                <div className={styles.inlineGroup}>
                  <button
                    type="button"
                    className={styles.iconActionBtn}
                    aria-label={copy.snoozeCard}
                    title={copy.snoozeCard}
                    onClick={() => void handleSnooze()}
                  >
                    <Icon name="clock" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconActionBtn}
                    aria-label={copy.archiveCard}
                    title={copy.archiveCard}
                    onClick={() => void handleArchiveCurrent()}
                  >
                    <Icon name="archive" />
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="recall-answer"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={PANEL_TRANSITION}
              className={styles.deckStage}
            >
              <div className={styles.answerBox}>{revealed.answer}</div>

              <div className={styles.sourceExcerpt}>
                <small>{copy.sourceContext}</small>
                <span>{revealed.sourceExcerpt}</span>
                <div>
                  <Link
                    href={`/study?material=${encodeURIComponent(currentCard.materialId)}${
                      currentCard.unitId ? `&unit=${encodeURIComponent(currentCard.unitId)}` : ''
                    }&offset=${revealed.sourceOffset}`}
                    className="app-button secondary small"
                    aria-label={copy.openInBook}
                    title={copy.openInBook}
                  >
                    <Icon name="book" />
                    {copy.bookShort}
                  </Link>
                </div>
              </div>

              <div>
                <p className="eyebrow">{copy.ratePrompt}</p>
                <div className={styles.ratingGrid}>
                  <button type="button" className={`${styles.ratingButton} ${styles.ratingAgain}`} disabled={ratingBusy} onClick={() => void handleRate('AGAIN')}>
                    <strong>{copy.rateAgain}</strong>
                    <small>{copy.rateAgainHint}</small>
                  </button>
                  <button type="button" className={styles.ratingButton} disabled={ratingBusy} onClick={() => void handleRate('HARD')}>
                    <strong>{copy.rateHard}</strong>
                    <small>{copy.rateHardHint}</small>
                  </button>
                  <button type="button" className={`${styles.ratingButton} ${styles.ratingGood}`} disabled={ratingBusy} onClick={() => void handleRate('GOOD')}>
                    <strong>{copy.rateGood}</strong>
                    <small>{copy.rateGoodHint}</small>
                  </button>
                  <button type="button" className={`${styles.ratingButton} ${styles.ratingEasy}`} disabled={ratingBusy} onClick={() => void handleRate('EASY')}>
                    <strong>{copy.rateEasy}</strong>
                    <small>{copy.rateEasyHint}</small>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </motion.section>
      ) : (
            <motion.section
              key="review-caught-up"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={PANEL_TRANSITION}
              className={styles.caughtUp}
            >
              <h2>{sessionReviewedCount > 0 ? copy.sessionCompleteTitle : copy.reviewCaughtUpTitle}</h2>
              <p>{sessionReviewedCount > 0 ? copy.sessionCompleteBody : copy.reviewCaughtUpBody}</p>
              <Link href="/study" className="app-button primary">
                <Icon name="book" />
                {copy.backToReader}
              </Link>
            </motion.section>
          )}
          </AnimatePresence>
        </div>

        {/* Redesigned Memory Bank Instrument Panel (38fr Right Column) */}
        {materials.length > 0 && (
          <aside className={styles.bankSection} aria-label={copy.memoryBankTitle}>
            <div className={styles.bankHeader}>
              <div className={styles.bankTitleRow}>
                <h2>{copy.memoryBankTitle}</h2>
                <span className={styles.countBadge}>{bankCards.length}</span>
              </div>
              <div className={styles.inlineSelectWrap}>
                <span className={styles.inlineSelectIcon} aria-hidden="true"><Icon name="book" /></span>
                <select
                  className={styles.inlineBookSelect}
                  aria-label={copy.booksShelf}
                  value={bankMaterialId}
                  onChange={(event) => setBankMaterialId(event.target.value)}
                >
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>{m.title}</option>
                  ))}
                </select>
                <span className={styles.inlineSelectChevron} aria-hidden="true"><Icon name="chevron" /></span>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {bankCards.length === 0 ? (
                <motion.div
                  key={`bank-empty-${bankMaterialId}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={CROSSFADE_TRANSITION}
                  className={styles.bankEmpty}
                >
                  <span className={styles.bankEmptyIcon} aria-hidden="true">
                    <Icon name="brain" />
                  </span>
                  <strong>{copy.memoryBankEmptyTitle}</strong>
                  <p>{copy.memoryBankEmpty}</p>
                  <Link
                    href={`/study?material=${encodeURIComponent(bankMaterialId)}`}
                    className="app-button secondary small"
                  >
                    <Icon name="book" />
                    {copy.readShort}
                  </Link>
                </motion.div>
              ) : (
                <motion.div
                  key={`bank-list-${bankMaterialId}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={CROSSFADE_TRANSITION}
                  className={styles.bankList}
                >
                  {bankCards.map((card) => (
                    <motion.article
                      key={card.id}
                      layout="position"
                      transition={LAYOUT_TRANSITION}
                      className={styles.bankCard}
                    >
                      <div className={styles.bankCardTop}>
                        <span className={`${styles.statePill}${card.state === 'ACTIVE' ? ` ${styles.statePillActive}` : ''}`}>
                          {card.state === 'ACTIVE' ? copy.stateActive : card.state === 'DRAFT' ? copy.stateDraft : copy.stateArchived}
                        </span>
                        <div className={styles.inlineGroup}>
                          <Link
                            href={`/study?material=${encodeURIComponent(card.materialId)}${
                              card.unitId ? `&unit=${encodeURIComponent(card.unitId)}` : ''
                            }&offset=${card.sourceOffset}`}
                            className={styles.iconActionBtn}
                            aria-label={copy.openInBook}
                            title={copy.openInBook}
                          >
                            <Icon name="book" />
                          </Link>
                          {card.state !== 'ACTIVE' ? (
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              aria-label={copy.activateCard}
                              title={copy.activateCard}
                              onClick={() => void handleToggleCardState(card, 'ACTIVE')}
                            >
                              <Icon name="check" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              aria-label={copy.archiveCard}
                              title={copy.archiveCard}
                              onClick={() => void handleToggleCardState(card, 'ARCHIVED')}
                            >
                              <Icon name="archive" />
                            </button>
                          )}
                          <button
                            type="button"
                            className={styles.iconActionBtn}
                            aria-label={copy.editCard}
                            title={copy.editCard}
                            onClick={() => {
                              setEditingCardId(card.id)
                              setEditPrompt(card.prompt)
                              setEditAnswer(card.answer)
                            }}
                          >
                            <Icon name="edit" />
                          </button>
                        </div>
                      </div>

                      {editingCardId === card.id ? (
                        <div className={styles.editForm}>
                          <textarea rows={2} value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} />
                          <textarea rows={2} value={editAnswer} onChange={(e) => setEditAnswer(e.target.value)} />
                          <div className={styles.inlineGroup}>
                            <ActionButton type="button" variant="primary" size="small" disabled={savingEdit} onClick={() => void handleSaveBankEdit(card)}>
                              {copy.saveEdit}
                            </ActionButton>
                            <ActionButton type="button" variant="ghost" size="small" onClick={() => setEditingCardId(null)}>
                              {copy.cancelEdit}
                            </ActionButton>
                          </div>
                        </div>
                      ) : (
                        <>
                          <strong className={styles.bankPrompt}>{card.prompt}</strong>
                          <span className={styles.bankAnswer}>{card.answer}</span>
                        </>
                      )}
                    </motion.article>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </aside>
        )}
      </div>
    </div>
    </MotionConfig>
  )
}
