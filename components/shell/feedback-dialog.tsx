'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { api, type FeedbackTargetType } from '../../lib/api'
import { useI18n } from '../../lib/localization/i18n'
import { Icon } from '../ui/icons'
import styles from './feedback-dialog.module.css'

const copyByLocale = {
  'pt-BR': {
    triggerLabel: 'Enviar feedback',
    triggerShort: 'Feedback',
    title: 'Enviar feedback',
    subtitle: 'Conte como está a experiência no MasterMe — leitura, perguntas geradas, resumos ou sugestões.',
    areaLabel: 'Sobre o que você quer falar?',
    ratingLabel: 'Como você avalia essa parte?',
    commentLabel: 'Seu comentário (opcional)',
    commentPlaceholder: 'Ex.: as perguntas do capítulo ficaram muito boas, mas o PDF cortou um título…',
    submit: 'Enviar feedback',
    sending: 'Enviando…',
    close: 'Fechar',
    successTitle: 'Feedback enviado!',
    successBody: 'Obrigado — usamos cada retorno para melhorar a leitura e a geração de perguntas.',
    errorText: 'Não foi possível enviar agora. Tente novamente.',
    areas: [
      { id: 'GENERAL', label: 'Experiência geral' },
      { id: 'QUESTION', label: 'Geração de perguntas' },
      { id: 'SUMMARY', label: 'Resumos' },
      { id: 'EXTRACTION', label: 'Leitura / PDF' },
    ] as const,
  },
  'en-US': {
    triggerLabel: 'Send feedback',
    triggerShort: 'Feedback',
    title: 'Send feedback',
    subtitle: 'Tell us how MasterMe feels — reading, generated questions, summaries, or ideas.',
    areaLabel: 'What is this about?',
    ratingLabel: 'How would you rate it?',
    commentLabel: 'Your comment (optional)',
    commentPlaceholder: 'e.g., Chapter questions were great, or a PDF heading did not split cleanly…',
    submit: 'Send feedback',
    sending: 'Sending…',
    close: 'Close',
    successTitle: 'Feedback sent!',
    successBody: 'Thank you — every note helps us improve reading and question quality.',
    errorText: 'Could not send right now. Please try again.',
    areas: [
      { id: 'GENERAL', label: 'Overall experience' },
      { id: 'QUESTION', label: 'Question generation' },
      { id: 'SUMMARY', label: 'Summaries' },
      { id: 'EXTRACTION', label: 'Reading / PDF' },
    ] as const,
  },
} as const

export function FeedbackDialog() {
  const { locale } = useI18n()
  const copy = copyByLocale[locale]
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [area, setArea] = useState<FeedbackTargetType>('GENERAL')
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Light-dismiss fallback for browsers without native dialog closedby="any" (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || typeof HTMLDialogElement === 'undefined') return
    if ('closedBy' in HTMLDialogElement.prototype) return
    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    let pressedOutside = false
    const onDown = (e: PointerEvent) => { pressedOutside = outside(e) }
    const onUp = (e: PointerEvent) => { if (pressedOutside && outside(e)) dialog.close() }
    dialog.addEventListener('pointerdown', onDown)
    dialog.addEventListener('pointerup', onUp)
    return () => {
      dialog.removeEventListener('pointerdown', onDown)
      dialog.removeEventListener('pointerup', onUp)
    }
  }, [])

  const openModal = () => {
    setSent(false)
    setError(null)
    dialogRef.current?.showModal()
  }

  const closeModal = () => {
    dialogRef.current?.close()
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      let activeMaterialId: string | null = null
      try { activeMaterialId = window.localStorage.getItem('masterme:reader:active-book') } catch {}
      await api.submitFeedback({
        targetType: area,
        rating,
        comment: comment.trim() || null,
        materialId: activeMaterialId,
        routePath: typeof window !== 'undefined' ? window.location.pathname : null,
      })
      setSent(true)
      setComment('')
    } catch {
      setError(copy.errorText)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        aria-label={copy.triggerLabel}
        title={copy.triggerLabel}
        onClick={openModal}
      >
        <Icon name="message" />
        <span className={styles.triggerText}>{copy.triggerShort}</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className={styles.dialog}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div className={styles.panel}>
          <header className={styles.head}>
            <h1 id={titleId} className={styles.title}>{copy.title}</h1>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label={copy.close}
              onClick={closeModal}
            >
              <Icon name="close" />
            </button>
          </header>

          {sent ? (
            <div className={styles.successBox} role="status">
              <strong>{copy.successTitle}</strong>
              <p>{copy.successBody}</p>
              <button type="button" className={styles.primaryBtn} onClick={closeModal}>
                {copy.close}
              </button>
            </div>
          ) : (
            <form className={styles.form} onSubmit={handleSubmit}>
              <p className={styles.subtitle}>{copy.subtitle}</p>

              <fieldset className={styles.fieldset}>
                <legend>{copy.areaLabel}</legend>
                <div className={styles.chips}>
                  {copy.areas.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`${styles.chip}${area === item.id ? ` ${styles.chipActive}` : ''}`}
                      aria-pressed={area === item.id}
                      onClick={() => setArea(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className={styles.fieldset}>
                <legend>{copy.ratingLabel}</legend>
                <div className={styles.ratingRow}>
                  {([1, 2, 3, 4, 5] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`${styles.ratingBtn}${rating === n ? ` ${styles.ratingBtnActive}` : ''}`}
                      aria-pressed={rating === n}
                      onClick={() => setRating(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className={styles.field}>
                <span>{copy.commentLabel}</span>
                <textarea
                  rows={3}
                  autoFocus
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={copy.commentPlaceholder}
                  maxLength={1000}
                />
              </label>

              {error && <p className={styles.error} role="alert">{error}</p>}

              <div className={styles.actions}>
                <button type="button" className={styles.secondaryBtn} onClick={closeModal}>
                  {copy.close}
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={submitting}>
                  {submitting ? copy.sending : copy.submit}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  )
}
