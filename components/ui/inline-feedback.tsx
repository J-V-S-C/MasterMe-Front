'use client'

import { useState } from 'react'
import { api, type FeedbackReasonTag, type FeedbackTargetType } from '../../lib/api'
import type { Locale } from '../../lib/localization/i18n'
import { Icon } from './icons'
import styles from './inline-feedback.module.css'

const copyByLocale = {
  'pt-BR': {
    helpful: 'Útil',
    notHelpful: 'Pode melhorar',
    thanks: 'Obrigado pelo feedback',
    whatHappened: 'O que pode melhorar?',
    notePlaceholder: 'Detalhe opcional…',
    send: 'Enviar',
    cancel: 'Cancelar',
    reasons: [
      { id: 'IRRELEVANT_QUESTION', label: 'Irrelevante' },
      { id: 'TOO_LONG', label: 'Muito longo' },
      { id: 'BROKEN_TEXT', label: 'Texto estranho' },
      { id: 'WRONG_LANGUAGE', label: 'Idioma errado' },
      { id: 'OTHER', label: 'Outro' },
    ] as const,
  },
  'en-US': {
    helpful: 'Helpful',
    notHelpful: 'Needs work',
    thanks: 'Thanks for the feedback',
    whatHappened: 'What could be better?',
    notePlaceholder: 'Optional note…',
    send: 'Send',
    cancel: 'Cancel',
    reasons: [
      { id: 'IRRELEVANT_QUESTION', label: 'Irrelevant' },
      { id: 'TOO_LONG', label: 'Too long' },
      { id: 'BROKEN_TEXT', label: 'Broken text' },
      { id: 'WRONG_LANGUAGE', label: 'Wrong language' },
      { id: 'OTHER', label: 'Other' },
    ] as const,
  },
} as const

export function InlineFeedback({
  locale,
  targetType,
  materialId,
  unitId,
  targetSnippet,
}: {
  locale: Locale
  targetType: Exclude<FeedbackTargetType, 'GENERAL'>
  materialId?: string | null
  unitId?: string | null
  targetSnippet?: string | null
}) {
  const copy = copyByLocale[locale]
  const [vote, setVote] = useState<'up' | 'down' | null>(null)
  const [showReasonBox, setShowReasonBox] = useState(false)
  const [reason, setReason] = useState<FeedbackReasonTag>('IRRELEVANT_QUESTION')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const submit = async (rating: -1 | 1, reasonTag?: FeedbackReasonTag | null, note?: string) => {
    setSubmitting(true)
    try {
      await api.submitFeedback({
        targetType,
        rating,
        reasonTag: reasonTag ?? null,
        comment: note?.trim() || null,
        materialId: materialId || null,
        unitId: unitId || null,
        targetSnippet: targetSnippet?.slice(0, 380) || null,
        routePath: typeof window !== 'undefined' ? window.location.pathname : '/study',
      })
      setSubmitted(true)
      setShowReasonBox(false)
    } catch {
      // Keep UI quiet; user can retry if desired
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className={styles.thanks} role="status">
        <Icon name="check" />
        <span>{copy.thanks}</span>
      </div>
    )
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.bar}>
        <button
          type="button"
          className={`${styles.voteBtn}${vote === 'up' ? ` ${styles.voteActive}` : ''}`}
          aria-label={copy.helpful}
          title={copy.helpful}
          disabled={submitting}
          onClick={() => {
            setVote('up')
            setShowReasonBox(false)
            void submit(1)
          }}
        >
          <Icon name="thumbUp" />
        </button>
        <button
          type="button"
          className={`${styles.voteBtn}${vote === 'down' ? ` ${styles.voteDownActive}` : ''}`}
          aria-label={copy.notHelpful}
          title={copy.notHelpful}
          aria-expanded={showReasonBox}
          disabled={submitting}
          onClick={() => {
            setVote('down')
            setShowReasonBox((open) => !open)
          }}
        >
          <Icon name="thumbDown" />
        </button>
      </div>

      {showReasonBox && (
        <div className={styles.reasonBox}>
          <span className={styles.reasonLabel}>{copy.whatHappened}</span>
          <div className={styles.reasonChips}>
            {copy.reasons.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`${styles.reasonChip}${reason === item.id ? ` ${styles.reasonChipActive}` : ''}`}
                aria-pressed={reason === item.id}
                onClick={() => setReason(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            className={styles.noteInput}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={copy.notePlaceholder}
            maxLength={300}
          />
          <div className={styles.reasonActions}>
            <button
              type="button"
              className={styles.sendBtn}
              disabled={submitting}
              onClick={() => void submit(-1, reason, comment)}
            >
              {copy.send}
            </button>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => {
                setShowReasonBox(false)
                setVote(null)
              }}
            >
              {copy.cancel}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
