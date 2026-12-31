import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { Window } from 'happy-dom'
import { MotionGlobalConfig } from 'motion/react'
import { RetentionHub } from '../../components/review/retention-hub'
import { api } from '../../lib/api'
import { I18nProvider } from '../../lib/localization/i18n'

const MATERIAL_ID = '11111111-1111-4111-8111-111111111111'
const CARD_ID = '22222222-2222-4222-8222-222222222222'
const REVIEW_ID = '33333333-3333-4333-8333-333333333333'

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
  spyOn(api, 'materials').mockResolvedValue([
    { id: MATERIAL_ID, title: 'Make It Stick', locale: 'en-US', createdAt: '2026-12-11T00:00:00.000Z', sourceType: 'PDF' },
  ])
  spyOn(api, 'studyCards').mockResolvedValue([])
})

afterEach(() => {
  MotionGlobalConfig.skipAnimations = false
  cleanup()
  mock.restore()
})

test('reveals due card with source jump-back and schedules next spaced interval on rating', async () => {
  const statsSpy = spyOn(api, 'reviewStats')
    .mockResolvedValueOnce({ activeCards: 5, dueNow: 1, reviewedToday: 2, longTermCards: 2, booksWithCards: 1 })
    .mockResolvedValueOnce({ activeCards: 5, dueNow: 0, reviewedToday: 3, longTermCards: 2, booksWithCards: 1 })
  const queueSpy = spyOn(api, 'reviewQueue')
    .mockResolvedValueOnce({
      items: [
        {
          kind: 'CARD',
          id: CARD_ID,
          materialId: MATERIAL_ID,
          materialTitle: 'Make It Stick',
          unitId: null,
          cardVersion: 1,
          cardType: 'BASIC',
          front: 'Why does spaced retrieval beat rereading?',
          dueAt: '2026-12-11T00:00:00.000Z',
        },
      ],
      totalDue: 1,
      remainingToday: 18,
      policyVersion: 'card-self-rating-v1',
    })
    .mockResolvedValueOnce({ items: [], totalDue: 0, remainingToday: 17, policyVersion: 'card-self-rating-v1' })

  spyOn(api, 'revealStudyCard').mockResolvedValue({
    reviewId: REVIEW_ID,
    cardId: CARD_ID,
    cardVersion: 1,
    front: 'Why does spaced retrieval beat rereading?',
    answer: 'Reconstructing from memory strengthens retrieval pathways over time.',
    sourceExcerpt: 'Retrieval practice strengthens memory traces.',
    sourceOffset: 42,
  })

  const rateSpy = spyOn(api, 'rateStudyCard').mockResolvedValue({
    id: '44444444-4444-4444-8444-444444444444',
    cardId: CARD_ID,
    cardVersion: 1,
    rating: 'GOOD',
    selfReported: true,
    intervalDays: 7,
    dueAt: '2026-12-18T00:00:00.000Z',
    policyVersion: 'card-self-rating-v1',
  })

  const view = render(
    <I18nProvider>
      <RetentionHub />
    </I18nProvider>,
  )

  await waitFor(() => expect(view.getByText('Why does spaced retrieval beat rereading?')).toBeTruthy())
  expect(statsSpy).toHaveBeenCalled()
  // Structured Memory Bank empty state links straight back to /study for the selected book
  expect(view.getByText('No cards saved yet')).toBeTruthy()
  const readCta = view.getByRole('link', { name: 'Read' }) as HTMLAnchorElement
  expect(readCta.getAttribute('href')).toBe(`/study?material=${MATERIAL_ID}`)
  expect(queueSpy).toHaveBeenCalled()

  fireEvent.click(view.getByRole('button', { name: /Reveal answer/ }))
  await waitFor(() => expect(view.getByText('Reconstructing from memory strengthens retrieval pathways over time.')).toBeTruthy())
  expect(view.getByText('Retrieval practice strengthens memory traces.')).toBeTruthy()
  expect(view.getByRole('link', { name: 'Open in book' }).getAttribute('href')).toContain(`material=${MATERIAL_ID}`)

  fireEvent.click(view.getByRole('button', { name: /3 · Recalled/ }))
  await waitFor(() => expect(rateSpy).toHaveBeenCalledWith(CARD_ID, expect.objectContaining({ reviewId: REVIEW_ID, rating: 'GOOD' })))
  await waitFor(() => expect(view.getByText('Review session complete')).toBeTruthy())
})
