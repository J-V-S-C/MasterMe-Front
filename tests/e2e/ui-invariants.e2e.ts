import { expect, test } from '@playwright/test'

async function mockReaderApis(page: import('@playwright/test').Page) {
  await page.route('**/api/events', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { user: { id: 'u1', email: 'test@example.com' } } }),
    }),
  )
  await page.route('**/api/billing/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { planId: 'FREE', dailyRemaining: 5, periodRemaining: 5 } }),
    }),
  )
  await page.route('**/api/learning/reviews/stats*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { dueNow: 2, activeCards: 10, reviewedToday: 1, matureCards: 3 } }),
    }),
  )
  await page.route('**/api/materials', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            title: 'Designing Data-Intensive Applications',
            locale: 'en-US',
            materialKind: 'BOOK',
            sourceType: 'PDF',
            content: 'Chapter 1\n\nRetrieval practice strengthens durable memory.',
            createdAt: '2026-12-11T00:00:00.000Z',
          },
        ],
      }),
    }),
  )
  await page.route('**/api/materials/11111111-1111-4111-8111-111111111111', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: '11111111-1111-4111-8111-111111111111',
          title: 'Designing Data-Intensive Applications',
          locale: 'en-US',
          materialKind: 'BOOK',
          sourceType: 'PDF',
          content: 'Chapter 1\n\nRetrieval practice strengthens durable memory.',
          createdAt: '2026-12-11T00:00:00.000Z',
        },
      }),
    }),
  )
  await page.route('**/api/learning/materials/*/outline*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'u1',
            order: 0,
            title: 'Chapter 1: Reliable, Scalable, and Maintainable Applications',
            level: 1,
            startOffset: 0,
            endOffset: 500,
            provenance: 'PDF_OUTLINE',
            pageNumber: 1,
          },
          {
            id: 'u2',
            order: 1,
            title: 'Chapter 2: Data Models and Query Languages',
            level: 1,
            startOffset: 500,
            endOffset: 1000,
            provenance: 'PDF_OUTLINE',
            pageNumber: 12,
          },
        ],
      }),
    }),
  )
  await page.route('**/api/learning/materials/*/reading-position', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { offset: 0 } }),
    }),
  )
  await page.route('**/api/learning/materials/*/study-cards*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [] }),
    }),
  )
  await page.route('**/api/reader/materials/*/reflow*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          materialId: '11111111-1111-4111-8111-111111111111',
          unitId: 'u1',
          unitTitle: 'Chapter 1: Reliable, Scalable, and Maintainable Applications',
          sourceType: 'PDF',
          pageNumber: 1,
          startOffset: 0,
          endOffset: 500,
          wordCount: 80,
          estimatedMinutes: 8,
          totalBookPages: 24,
          hasOriginalPages: true,
          pages: [
            {
              pageNumber: 1,
              startOffset: 0,
              endOffset: 250,
              wordCount: 60,
              estimatedMinutes: 4,
              blocks: [
                { id: 'b1', kind: 'heading', level: 1, text: 'Thinking About Data Systems', startOffset: 0, endOffset: 28 },
                {
                  id: 'b2',
                  kind: 'paragraph',
                  text: 'Many applications today are data-intensive, as opposed to compute-intensive. Raw CPU power is rarely a limiting factor for these applications—bigger problems are usually the amount of data, the complexity of data, and the speed at which it is changing.',
                  startOffset: 29,
                  endOffset: 200,
                },
                {
                  id: 'b3',
                  kind: 'paragraph',
                  text: 'A data system typically needs to store data so that it can be found again later (databases), remember the result of an expensive operation (caches), and allow users to search data by keyword.',
                  startOffset: 201,
                  endOffset: 250,
                },
              ],
            },
            {
              pageNumber: 2,
              startOffset: 250,
              endOffset: 500,
              wordCount: 10,
              estimatedMinutes: 1,
              blocks: [{ id: 'b4', kind: 'paragraph', text: 'Page 2 has much shorter content.', startOffset: 250, endOffset: 282 }],
            },
          ],
        },
      }),
    }),
  )
}

for (const width of [390, 768, 984, 1440]) {
  test(`UI invariants hold at ${width}px (INV-1..INV-7)`, async ({ page }) => {
    await mockReaderApis(page)
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/study', { waitUntil: 'networkidle' })

    const nextBtn = page.locator('[class*="pageNavBar"] button').last()
    await expect(nextBtn).toBeVisible()

    // INV-4 & INV-5: zero horizontal overflow and logout contained within header-content
    const layout = await page.evaluate(() => {
      const hc = document.querySelector('.header-content')?.getBoundingClientRect()
      const lo = document.querySelector('.header-logout')?.getBoundingClientRect()
      return {
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        hcRight: hc?.right ?? 0,
        loRight: lo?.right ?? 0,
        hasChapterFooter: !!document.querySelector('[class*="chapterFooter"]'),
      }
    })
    expect(layout.scrollW).toBeLessThanOrEqual(layout.innerW)
    expect(layout.hasChapterFooter).toBe(false)
    if (width > 850) {
      expect(layout.loRight).toBeGreaterThan(0)
      expect(layout.loRight).toBeLessThanOrEqual(layout.hcRight - 16)
    }

    // INV-1 & INV-2: turning page does not scroll viewport or move fixed nav buttons
    const beforeBox = await nextBtn.boundingBox()
    const scrollBefore = await page.evaluate(() => window.scrollY)
    await nextBtn.click()
    await page.waitForTimeout(250)
    const afterBox = await nextBtn.boundingBox()
    const scrollAfter = await page.evaluate(() => window.scrollY)

    expect(Math.abs((afterBox?.x ?? 0) - (beforeBox?.x ?? 0))).toBeLessThanOrEqual(1)
    expect(Math.abs((afterBox?.y ?? 0) - (beforeBox?.y ?? 0))).toBeLessThanOrEqual(1)
    expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThanOrEqual(1)
  })
}

test('Text and PDF modes share the exact same fixed nav position and fullscreen works (INV-3, INV-6)', async ({ page }) => {
  await mockReaderApis(page)
  await page.setViewportSize({ width: 1440, height: 844 })
  await page.goto('/study', { waitUntil: 'networkidle' })

  const navBar = page.locator('[class*="pageNavBar"]')
  await expect(navBar).toBeVisible()
  const textBox = await navBar.boundingBox()

  await page.getByRole('tab', { name: 'PDF' }).click()
  await expect(page.locator('.pdf-book-controls')).toHaveCount(0)
  const pdfBox = await navBar.boundingBox()

  expect(Math.abs((pdfBox?.x ?? 0) - (textBox?.x ?? 0))).toBeLessThanOrEqual(1)
  expect(Math.abs((pdfBox?.y ?? 0) - (textBox?.y ?? 0))).toBeLessThanOrEqual(1)

  const fsBtn = page.locator('.pdf-book-toolbar button[aria-label="Tela cheia"], .pdf-book-toolbar button[aria-label="Sair da tela cheia"], .pdf-book-toolbar button[aria-label="Full screen"], .pdf-book-toolbar button[aria-label="Exit full screen"]')
  await expect(fsBtn).toBeVisible()
  await fsBtn.click()
  await expect(fsBtn).toHaveAttribute('aria-pressed', 'true')

  // Exclusive fullscreen: instrumentBar and marginaliaColumn must NOT be inside fullscreenHost
  const exclusiveFullscreen = await page.evaluate(() => {
    const host = document.querySelector('[class*="fullscreenHost"]')
    return {
      hasInstrumentBarInside: !!host?.querySelector('[class*="instrumentBar"]'),
      hasMarginaliaInside: !!host?.querySelector('[class*="marginaliaColumn"]'),
    }
  })
  expect(exclusiveFullscreen.hasInstrumentBarInside).toBe(false)
  expect(exclusiveFullscreen.hasMarginaliaInside).toBe(false)
})

test('Reader typography options have accessible labels, >=14px min font, and SEO/GEO endpoints work', async ({ page, request }) => {
  await mockReaderApis(page)
  await page.setViewportSize({ width: 1440, height: 844 })
  await page.goto('/study', { waitUntil: 'networkidle' })

  // Aa popover: only text size row with visible label, no line-width row
  await page.locator('button[aria-controls="reader-options-popover"]').click()
  const popover = page.locator('#reader-options-popover')
  await expect(popover).toBeVisible()
  await expect(popover.locator('#reader-text-size-label')).toBeVisible()
  await expect(popover.locator('[role="group"]')).toHaveCount(1)

  // Minimum font size >= 14px
  await popover.locator('button').first().click()
  const proseFontSize = await page.locator('[class*="prose"]').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(proseFontSize).toBeGreaterThanOrEqual(14)

  // SEO & GEO endpoints
  const [robotsRes, sitemapRes, llmsRes, homeRes] = await Promise.all([
    request.get('/robots.txt'),
    request.get('/sitemap.xml'),
    request.get('/llms.txt'),
    request.get('/'),
  ])
  expect(robotsRes.status()).toBe(200)
  expect(await robotsRes.text()).toContain('Sitemap:')
  expect(sitemapRes.status()).toBe(200)
  expect(await sitemapRes.text()).toContain('<urlset')
  expect(llmsRes.status()).toBe(200)
  expect(await llmsRes.text()).toContain('# MasterMe')
  expect(homeRes.status()).toBe(200)
  expect(await homeRes.text()).toContain('application/ld+json')
})
