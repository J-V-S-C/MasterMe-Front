import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react'
import { Window } from 'happy-dom'
import { MotionGlobalConfig } from 'motion/react'
import { LandingPage } from '../../components/marketing/landing-page'

const originalFetch = globalThis.fetch
const originalEventSource = globalThis.EventSource

const chooseLanguage = (root: Element, label: string, option: string, hidden = false) => {
  const controls = within(root as HTMLElement)
  const select = controls.getByRole('combobox', { name: label, hidden }) as HTMLSelectElement
  const choice = within(select).getByRole('option', { name: option, hidden }) as HTMLOptionElement
  fireEvent.change(select, { target: { value: choice.value } })
}

beforeEach(() => {
  MotionGlobalConfig.skipAnimations = true
  const window = new Window({ url: 'https://masterme.test/' })
  Object.defineProperty(window.HTMLElement.prototype, 'animate', { configurable: true, value: undefined })
  Object.assign(globalThis, {
    window,
    document: window.document,
    navigator: window.navigator,
    localStorage: window.localStorage,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    HTMLTextAreaElement: window.HTMLTextAreaElement,
    SVGElement: window.SVGElement,
    Element: window.Element,
    Node: window.Node,
    Event: window.Event,
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  })
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  })
})

afterEach(() => {
  MotionGlobalConfig.skipAnimations = false
  cleanup()
  globalThis.fetch = originalFetch
  globalThis.EventSource = originalEventSource
})

describe('public landing page', () => {
  test('renders MasterMe v4 Reader, Method, Retention, and FAQ without the pricing wall by default', () => {
    const view = render(<LandingPage />)
    // The header carries only actions; section links live in the footer and the mobile menu.
    expect(view.queryByRole('navigation', { name: 'Seções da página' })).toBeNull()
    const navigation = within(view.getByRole('navigation', { name: 'Navegação do rodapé' }))
    expect(navigation.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Leitor',
      'Método',
      'Revisão',
      'FAQ',
    ])
    expect(view.getAllByRole('link', { name: 'Entrar' }).length).toBeGreaterThan(0)
    expect(view.queryByRole('link', { name: 'Ver demo' })).toBeNull()
    expect(view.queryByText('Começar grátis')).toBeNull()
    expect(view.getByText('Geração de perguntas')).toBeTruthy()
    expect(view.getByText('Gere perguntas do texto')).toBeTruthy()
    expect(view.queryByText(/LEITOR MNEMÔNICO/)).toBeNull()
    expect(
      view.getByRole('figure', { name: 'Exemplo interativo do leitor refluível e marginalia do MasterMe' }),
    ).toBeTruthy()
    expect(
      view.getByRole('figure', { name: 'Exemplo ilustrativo de cartão de revisão espaçada' }),
    ).toBeTruthy()
    // Free pricing / credits block is omitted by default
    expect(view.queryByText('ACESSO')).toBeNull()
    expect(view.queryByText('R$ 0')).toBeNull()
    expect(view.container.querySelector('#plans')).toBeNull()
  })

  test('mobile menu closes after navigating to a section', () => {
    const view = render(<LandingPage />)
    const menu = view.container.querySelector<HTMLDetailsElement>('header details')!
    menu.setAttribute('open', '')
    fireEvent.click(within(menu).getByRole('link', { name: 'Método', hidden: true }))
    expect(menu.hasAttribute('open')).toBe(false)
  })

  test('payment availability gates the #plans section and paid plan links', () => {
    const view = render(<LandingPage />)
    const planIds = () =>
      [...view.container.querySelectorAll<HTMLAnchorElement>('[data-plan-id]')].map((link) => link.dataset.planId)
    expect(new Set(planIds())).toEqual(new Set(['FREE']))
    expect(view.container.querySelector('#plans')).toBeNull()

    view.rerender(<LandingPage paymentsEnabled />)
    expect(view.container.querySelector('#plans')).toBeTruthy()
    expect(new Set(planIds())).toEqual(new Set(['FREE', 'ESSENTIAL', 'PRO']))
    for (const link of view.container.querySelectorAll<HTMLAnchorElement>('[data-plan-id]')) {
      const login = new URL(link.href)
      expect(login.pathname).toBe('/login')
      expect(new URL(login.searchParams.get('next')!, login.origin).searchParams.get('plan')).toBe(
        link.dataset.planId ?? null,
      )
    }
  })

  test('locale changes stay synchronized between controls and survive a new session', () => {
    const view = render(<LandingPage />)
    const menu = view.container.querySelector<HTMLDetailsElement>('header details')!
    const footer = view.container.querySelector('footer')!

    chooseLanguage(menu, 'Idioma', 'EN', true)
    expect(view.getByRole('heading', { level: 1 }).textContent).toContain('Stop forgetting the dense books you read.')
    expect(
      (within(footer).getByRole('combobox', { name: 'Language' }) as HTMLSelectElement).value,
    ).toBe('en-US')
    expect(window.localStorage.getItem('masterme:locale')).toBe('en-US')
    expect(document.documentElement.lang).toBe('en-US')

    view.unmount()
    const reloaded = render(<LandingPage />)
    expect(reloaded.getByRole('heading', { level: 1 }).textContent).toContain('Stop forgetting the dense books you read.')

    const reloadedFooter = reloaded.container.querySelector('footer')!
    const reloadedMenu = reloaded.container.querySelector<HTMLDetailsElement>('header details')!
    chooseLanguage(reloadedFooter, 'Language', 'PT')
    expect(reloaded.getByRole('heading', { level: 1 }).textContent).toContain('Pare de esquecer os livros densos que você lê.')
    expect(
      (within(reloadedMenu).getByRole('combobox', { name: 'Idioma', hidden: true }) as HTMLSelectElement).value,
    ).toBe('pt-BR')
    expect(window.localStorage.getItem('masterme:locale')).toBe('pt-BR')
    expect(document.documentElement.lang).toBe('pt-BR')
  })

  test('truly interactive specimen supports recursive heading selection, mocked explain, live card creation, Focus mode, and PDF view with zero storage writes', async () => {
    const view = render(<LandingPage />)
    const specimen = within(
      view.getByRole('figure', { name: 'Exemplo interativo do leitor refluível e marginalia do MasterMe' }),
    )
    const storageBefore = window.localStorage.length

    // 1. Click H2 heading -> selects H2 + 2 paragraphs + code block (4 blocks recursively)
    fireEvent.click(specimen.getByText('Sistema 1 e Sistema 2'))
    await waitFor(() => expect(specimen.getByLabelText('4 bloco(s) selecionado(s)')).toBeTruthy())

    // 2. Click Explicar -> reveals mocked zero-spoiler explanation + analogy + suggested card
    fireEvent.click(specimen.getByRole('button', { name: 'Explicar' }))
    await waitFor(() => expect(specimen.getByText(/muitos erros de julgamento nascem/)).toBeTruthy())

    // 3. Save suggested card -> appends to live Saved Cards list (count 1 -> 2)
    fireEvent.click(specimen.getByRole('button', { name: 'Salvar cartão sugerido' }))
    await waitFor(() => expect(specimen.getByText('Salvo na revisão')).toBeTruthy())
    expect(specimen.getByLabelText('2')).toBeTruthy()

    // 4. Open inline Criar cartão composer and save a custom card (count 2 -> 3)
    fireEvent.click(specimen.getByRole('button', { name: 'Criar cartão' }))
    const formPrompt = specimen.getByLabelText('Pergunta do cartão')
    const formAnswer = specimen.getByLabelText('Resposta curta')
    fireEvent.input(formPrompt, { target: { value: 'Qual o benefício da escrita sequencial no log?' } })
    fireEvent.input(formAnswer, { target: { value: 'Evita deslocamentos aleatórios de disco.' } })
    const form = formPrompt.closest('form')!
    fireEvent.click(within(form).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(specimen.getByLabelText('3')).toBeTruthy())

    // 4b. Click the newly created card in the saved cards stack to flip it 180deg
    await waitFor(() => expect(specimen.getByText('P: Qual o benefício da escrita sequencial no log?')).toBeTruthy())
    const createdCardBtn = specimen.getByRole('button', { name: /Qual o benefício da escrita sequencial no log\?/ })
    expect(createdCardBtn.getAttribute('aria-pressed')).toBe('false')
    const backAnswer = specimen.getByText('Evita deslocamentos aleatórios de disco.')
    expect(backAnswer.parentElement?.getAttribute('aria-hidden')).toBe('true')
    fireEvent.click(createdCardBtn)
    await waitFor(() => expect(createdCardBtn.getAttribute('aria-pressed')).toBe('true'))
    expect(backAnswer.parentElement?.getAttribute('aria-hidden')).toBe('false')

    // 5. Switch Texto | PDF tabs and Focus switch
    fireEvent.click(specimen.getByRole('tab', { name: 'PDF' }))
    expect(specimen.getByRole('tab', { name: 'PDF' }).getAttribute('aria-selected')).toBe('true')
    fireEvent.click(specimen.getByRole('tab', { name: 'Texto' }))
    expect(specimen.getByRole('tab', { name: 'Texto' }).getAttribute('aria-selected')).toBe('true')

    const focusSwitch = specimen.getByRole('switch', { name: 'Foco' })
    fireEvent.click(focusSwitch)
    expect(focusSwitch.getAttribute('aria-checked')).toBe('true')
    await waitFor(() => expect(specimen.queryByRole('complementary', { name: 'Painel de estudo do capítulo' }) === null).toBe(true))
    fireEvent.click(focusSwitch)
    await waitFor(() => expect(specimen.getByRole('complementary', { name: 'Painel de estudo do capítulo' })).toBeTruthy())

    // 6. Interactive retention preview 3D flip
    const retention = within(
      view.getByRole('figure', { name: 'Exemplo ilustrativo de cartão de revisão espaçada' }),
    )
    const retentionAnswer = retention.getByText(/comparar contratos/)
    expect(retentionAnswer.closest('[aria-hidden]')?.getAttribute('aria-hidden')).toBe('true')
    fireEvent.click(retention.getByRole('button', { name: 'Revelar resposta' }))
    await waitFor(() =>
      expect(retentionAnswer.closest('[aria-hidden]')?.getAttribute('aria-hidden')).toBe('false'),
    )

    expect(window.localStorage.length).toBe(storageBefore)
  })

  test('selecting a single paragraph does not mark unselected parent headings as partial', async () => {
    const view = render(<LandingPage />)
    const specimen = within(
      view.getByRole('figure', { name: 'Exemplo interativo do leitor refluível e marginalia do MasterMe' }),
    )
    fireEvent.click(specimen.getByText(/Nosso cérebro opera em dois modos/))
    await waitFor(() => expect(specimen.getByLabelText('1 bloco(s) selecionado(s)')).toBeTruthy())
    expect(specimen.queryByText(/Grupo parcial/)).toBeNull()
    const h1Button = specimen.getByText('Capítulo 1: Os dois sistemas').closest('[role="button"]')!
    expect(h1Button.getAttribute('aria-pressed')).toBe('false')
  })

  test('theme controls share state and persist the chosen theme', async () => {
    const view = render(<LandingPage />)
    const menu = within(view.container.querySelector('header details')!)
    const footer = within(view.container.querySelector('footer')!)
    fireEvent.click(menu.getByRole('button', { name: 'Usar tema claro', hidden: true }))
    await waitFor(() => expect(footer.getByRole('button', { name: 'Usar tema escuro' })).toBeTruthy())
    expect(window.localStorage.getItem('theme')).toBe('light')
    fireEvent.click(footer.getByRole('button', { name: 'Usar tema escuro' }))
    await waitFor(() => expect(menu.getByRole('button', { name: 'Usar tema claro', hidden: true })).toBeTruthy())
    expect(window.localStorage.getItem('theme')).toBe('dark')
  })

  test('locale, theme, and specimen interactions never start fetch or SSE', async () => {
    const fetchSpy = mock(() => {
      throw new Error('fetch must not run on public landing')
    })
    const sseSpy = mock(() => {
      throw new Error('EventSource must not run on public landing')
    })
    globalThis.fetch = fetchSpy as unknown as typeof fetch
    globalThis.EventSource = sseSpy as unknown as typeof EventSource

    const view = render(<LandingPage />)
    const menu = view.container.querySelector<HTMLDetailsElement>('header details')!
    const specimen = within(
      view.getByRole('figure', { name: 'Exemplo interativo do leitor refluível e marginalia do MasterMe' }),
    )
    chooseLanguage(menu, 'Idioma', 'EN', true)
    fireEvent.click(within(menu).getByRole('button', { name: 'Use light theme', hidden: true }))
    fireEvent.click(specimen.getByText('System 1 and System 2'))
    fireEvent.click(specimen.getByRole('button', { name: 'Explain' }))
    fireEvent.click(specimen.getByRole('tab', { name: 'PDF' }))
    fireEvent.click(specimen.getByRole('tab', { name: 'Text' }))
    fireEvent.click(specimen.getByRole('button', { name: 'Create card' }))

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(sseSpy).not.toHaveBeenCalled()
  })
})
