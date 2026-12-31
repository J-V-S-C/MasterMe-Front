'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { MotionConfig } from 'motion/react'
import { Icon, type IconName } from '../ui/icons'
import { loginHrefFor, planLoginHref, type PlanId } from '../../lib/auth/auth-redirect'
import type { Locale } from '../../lib/localization/i18n'
import { ThemeToggle } from '../shell/theme-toggle'
import { SelectField } from '../ui/select-field'
import { BrandLink } from '../shell/brand-link'
import { LandingReaderPreview, type LandingReaderPreviewCopy } from './landing-reader-preview'
import styles from './landing-page.module.css'

type MarketingPlan = {
  id: PlanId
  name: string
  price: string
  duration: string
  dailyLimit: string
  periodLimit: string
  description: string
  action: string
  footnote: string
  featured?: boolean
}

type LandingCopy = {
  skipContent: string
  brandLabel: string
  navigationLabel: string
  mobileNavigationLabel: string
  menuLabel: string
  languageLabel: string
  lightTheme: string
  darkTheme: string
  signIn: string
  startFree: string
  nav: { reader: string; method: string; retention: string; faq: string; plans: string }
  hero: {
    title: string
    description: string
    tags: readonly { icon: IconName; label: string }[]
  }
  demoSection: {
    title: string
    description: string
  }
  specimen: LandingReaderPreviewCopy
  method: {
    title: string
    steps: readonly { icon: IconName; title: string; description: string }[]
  }
  retention: {
    title: string
    description: string
    points: readonly string[]
    figureLabel: string
    bookName: string
    citation: string
    question: string
    revealAction: string
    hideAction: string
    answerLabel: string
    answer: string
    sourceLabel: string
    sourceExcerpt: string
    ratings: readonly { key: string; label: string; hint: string }[]
  }
  pricing: {
    title: string
    description: string
    featuredBadge: string
    simultaneousLimits: string
    creditNote: string
  }
  plans: readonly MarketingPlan[]
  faq: {
    title: string
    items: readonly { question: string; answer: string; paid?: boolean }[]
  }
  finalCta: {
    title: string
    description: string
    action: string
  }
  footer: {
    navigationLabel: string
  }
}

const landingCopy = {
  'pt-BR': {
    skipContent: 'Pular para o conteúdo principal',
    brandLabel: 'MasterMe, página inicial',
    navigationLabel: 'Seções da página',
    mobileNavigationLabel: 'Menu de seções',
    menuLabel: 'Menu',
    languageLabel: 'Idioma',
    lightTheme: 'Usar tema claro',
    darkTheme: 'Usar tema escuro',
    signIn: 'Entrar',
    startFree: 'Começar',
    nav: { reader: 'Leitor', method: 'Método', retention: 'Revisão', faq: 'FAQ', plans: 'Planos' },
    hero: {
      title: 'Pare de esquecer os livros densos que você lê.',
      description: 'Envie seus PDFs e e-books para ler em texto limpo, gerar perguntas automáticas sobre o que você leu e fixar com revisão espaçada.',
      tags: [
        { icon: 'document', label: 'PDF e e-books' },
        { icon: 'sparkles', label: 'Geração de perguntas' },
        { icon: 'eyeOff', label: 'Sem spoilers' },
        { icon: 'brain', label: 'Revisão espaçada' },
      ],
    },
    demoSection: {
      title: 'Experimente na prática',
      description: 'Clique em um parágrafo para explicar, leia o resumo do capítulo, teste a pergunta gerada ou vire seus cartões.',
    },
    specimen: {
      figureLabel: 'Exemplo interativo do leitor refluível e marginalia do MasterMe',
      bookTitle: 'Rápido e Devagar',
      interactiveHint: 'Clique num parágrafo para explicar ou criar um cartão',
      clickToSelectHint: 'Selecionar',
      selectedBadge: '✓ Selecionado',
      selectedCountLabel: 'bloco(s) selecionado(s)',
      viewText: 'Texto',
      viewPdf: 'PDF',
      focusLabel: 'Foco',
      fontSmaller: 'Diminuir fonte',
      fontDefault: 'Tamanho padrão da fonte',
      fontLarger: 'Aumentar fonte',
      chapterTitle: 'Capítulo 1: Os dois sistemas',
      sectionTitle: 'Sistema 1 e Sistema 2',
      paragraphs: [
        'Nosso cérebro opera em dois modos. O Sistema 1 funciona de forma automática e rápida, com pouco ou nenhum esforço — é o que faz você reconhecer uma expressão de raiva no rosto de alguém ou completar a frase "pão com..." sem pensar.',
        'Já o Sistema 2 assume tarefas que exigem concentração e esforço mental, como comparar dois contratos, estacionar em uma vaga apertada ou calcular 17 × 24. Como ele consome energia, tendemos a aceitar as respostas rápidas do Sistema 1 sem questionar.',
      ],
      codeHeader: 'COMPARAÇÃO RÁPIDA',
      codeLines: [
        'Sistema 1 -> rápido, automático, intuitivo (piloto automático)',
        'Sistema 2 -> lento, deliberado, analítico (atenção ativa)',
        'Armadilha -> confiar no piloto automático em decisões complexas',
      ],
      pdfCaption: 'No produto, "PDF" exibe a página real do livro em sincronia 1 para 1 com o texto limpo.',
      pdfNote: 'Prévia ilustrativa sincronizada · Página 29',
      explainAction: 'Explicar',
      createCardAction: 'Criar cartão',
      clearSelectionLabel: 'Limpar seleção',
      saveSuggestedCardAction: 'Salvar cartão sugerido',
      cardSavedTag: 'Salvo na revisão',
      cardPromptLabel: 'Pergunta do cartão',
      cardAnswerLabel: 'Resposta curta',
      saveManualCardAction: 'Salvar',
      cancelAction: 'Cancelar',
      explainByBlock: {
        group: {
          summary: 'O capítulo mostra que muitos erros de julgamento nascem quando deixamos o Sistema 1 (rápido e intuitivo) decidir sozinho algo que exigia o Sistema 2 (atenção e análise).',
          analogyLabel: 'Analogia',
          analogy: 'É como dirigir no piloto automático em uma rua conhecida e errar o caminho quando há um desvio novo.',
          suggestedQuestion: 'Por que aceitamos respostas do Sistema 1 mesmo em decisões importantes?',
          suggestedAnswer: 'Porque o Sistema 2 consome esforço mental e o cérebro tenta economizar energia.',
        },
        p1: {
          summary: 'O Sistema 1 é o nosso "piloto automático": age em milissegundos para reconhecer padrões, emoções e hábitos sem exigir esforço consciente.',
          analogyLabel: 'Analogia',
          analogy: 'É como ver uma placa de "PARE" — você entende o significado antes mesmo de decidir ler.',
          suggestedQuestion: 'Qual é a principal característica do Sistema 1?',
          suggestedAnswer: 'Ele opera de forma rápida, automática e quase sem esforço mental.',
        },
        p2: {
          summary: 'O Sistema 2 entra em cena quando precisamos de foco e cálculo. Por ser trabalhoso, ele costuma ser "preguiçoso" e valida a primeira impressão do Sistema 1.',
          analogyLabel: 'Analogia',
          analogy: 'É como um revisor cansado que assina um relatório sem conferir todos os números.',
          suggestedQuestion: 'Quando o Sistema 2 precisa assumir o controle?',
          suggestedAnswer: 'Em tarefas que exigem concentração, comparação ou raciocínio deliberado.',
        },
        code: {
          summary: 'A comparação resume os dois modos: rapidez intuitiva contra análise deliberada — e mostra onde surgem erros de decisão.',
          analogyLabel: 'Analogia',
          analogy: 'Um atalho que funciona bem no dia a dia, mas falha em terreno desconhecido.',
          suggestedQuestion: 'Qual é a armadilha entre o Sistema 1 e o Sistema 2?',
          suggestedAnswer: 'Confiar no piloto automático ao lidar com decisões complexas.',
        },
      },
      sidebarLabel: 'Painel de estudo do capítulo',
      summaryHeading: 'Resumo do capítulo',
      summaryLead: 'O cérebro divide decisões entre o Sistema 1 (rápido e automático) e o Sistema 2 (lento e analítico).',
      summaryTakeaway: 'Como pensar com calma gasta energia, muitas vezes aceitamos impressões rápidas sem checar.',
      questionsHeading: 'Pergunta gerada',
      cardsHeading: 'Seus cartões',
      microCheckPrompt: 'Por que costumamos aceitar as respostas rápidas do Sistema 1 sem questionar?',
      microCheckPlaceholder: 'Tente responder com suas palavras…',
      revealAction: 'Ver resposta',
      hideAction: 'Ocultar',
      saveAction: 'Salvar cartão',
      savedAction: 'Salvo',
      groundedFeedbackTitle: 'Resposta do trecho',
      groundedFeedbackBody: 'Porque ativar o Sistema 2 exige concentração e esforço mental, então o cérebro prefere economizar energia.',
      cardFrontHint: 'Clique para virar',
      cardBackLabel: 'Resposta',
      cardBackHint: 'Ver pergunta',
      initialSavedCard: {
        id: 'initial-card',
        question: 'Qual a diferença entre o Sistema 1 e o Sistema 2?',
        answer: 'O Sistema 1 é rápido e automático; o Sistema 2 é lento, focado e analítico.',
        citation: 'Cap. 1 · p. 29',
      },
      microCheckCardQuestion: 'Por que aceitamos o Sistema 1 sem questionar?',
      defaultCardCitation: 'Cap. 1 · p. 29',
    },
    method: {
      title: 'Como funciona',
      steps: [
        {
          icon: 'book',
          title: 'Leia limpo',
          description: 'Envie PDF, EPUB, Markdown ou TXT e leia em texto limpo, ligado à página original.',
        },
        {
          icon: 'idea',
          title: 'Entenda sem spoilers',
          description: 'Clique em qualquer trecho para receber uma explicação usando só o que você já leu.',
        },
        {
          icon: 'sparkles',
          title: 'Gere perguntas do texto',
          description: 'A IA gera perguntas de fixação e cartões prontos a partir do capítulo e dos trechos escolhidos.',
        },
        {
          icon: 'brain',
          title: 'Revise e lembre',
          description: 'Vire os cartões em poucos minutos por dia e volte à página exata sempre que precisar.',
        },
      ],
    },
    retention: {
      title: 'Revisão ancorada na página.',
      description: 'Revise em poucos minutos por dia, sem pontuações nem culpa. Se esquecer algo, um clique reabre a página exata do livro.',
      points: [
        'Intervalos que crescem sozinhos (1, 3, 7, 14, 30+ dias)',
        'Atalhos no teclado: Espaço para virar, 1–4 para avaliar',
        'Cada cartão guarda o trecho e a página original do livro',
      ],
      figureLabel: 'Exemplo ilustrativo de cartão de revisão espaçada',
      bookName: 'Rápido e Devagar',
      citation: 'Cap. 1 · p. 29',
      question: 'Em que situações o Sistema 2 precisa assumir o controle no lugar do Sistema 1?',
      revealAction: 'Revelar resposta',
      hideAction: 'Ver pergunta',
      answerLabel: 'Resposta',
      answer: 'Em tarefas que exigem atenção ativa, como comparar contratos, revisar uma decisão importante ou fazer um cálculo difícil.',
      sourceLabel: 'Trecho original',
      sourceExcerpt: '“Como ele consome energia, tendemos a aceitar as respostas rápidas do Sistema 1 sem questionar.”',
      ratings: [
        { key: '1', label: 'Esqueci', hint: '1d' },
        { key: '2', label: 'Difícil', hint: 'curto' },
        { key: '3', label: 'Lembrei', hint: 'expande' },
        { key: '4', label: 'Fácil', hint: 'salta' },
      ],
    },
    pricing: {
      title: 'Compras únicas, sem assinatura.',
      description: 'Sem renovação automática.',
      featuredBadge: 'MAIOR HORIZONTE',
      simultaneousLimits: 'Limites diário e do período valem juntos.',
      creditNote: 'Leitura e revisão espaçada não consomem créditos.',
    },
    plans: [
      {
        id: 'FREE',
        name: 'Livre',
        price: 'R$ 0',
        duration: 'sem prazo',
        dailyLimit: '100 créditos/dia',
        periodLimit: '',
        description: 'Para ler seus livros e testar o método.',
        action: 'Criar conta gratuita',
        footnote: 'Sem cartão.',
      },
      {
        id: 'ESSENTIAL',
        name: 'Essencial',
        price: 'R$ 29,90',
        duration: '30 dias',
        dailyLimit: '120 créditos/dia',
        periodLimit: '1.500 créditos/período',
        description: 'Para leitura técnica intensa.',
        action: 'Escolher Essencial',
        footnote: 'Pagamento único.',
      },
      {
        id: 'PRO',
        name: 'Pro',
        price: 'R$ 249',
        duration: '365 dias',
        dailyLimit: '180 créditos/dia',
        periodLimit: '15.000 créditos/período',
        description: 'Para biblioteca privada ativa o ano todo.',
        action: 'Escolher Pro',
        footnote: 'Pagamento único.',
        featured: true,
      },
    ],
    faq: {
      title: 'Dúvidas',
      items: [
        {
          question: 'Quais formatos de livro posso enviar?',
          answer: 'PDF com texto selecionável (sincronizado 1 para 1 entre Texto e PDF), EPUB sem DRM, Markdown (.md), TXT ou texto colado. PDFs apenas digitalizados sem camada de texto não são suportados.',
        },
        {
          question: 'A IA lê ou pensa por mim?',
          answer: 'Não. A IA gera guias 3-pass sob demanda e explicações sem spoilers ancoradas no que você já leu; a recuperação nas micro-checagens e em /review é sempre sua.',
        },
        {
          question: 'Quem tem acesso aos meus livros e cartões?',
          answer: 'Apenas você. Cada conta mantém biblioteca privada e isolada para arquivos, posições de leitura, guias e banco de memória.',
        },
        {
          question: 'Os planos pagos são assinaturas recorrentes?',
          answer: 'Não. Essencial e Pro são pagamentos únicos para o período informado e nunca renovam automaticamente.',
          paid: true,
        },
      ],
    },
    finalCta: {
      title: 'Pronto para o próximo livro?',
      description: 'Envie seu primeiro PDF ou e-book gratuitamente.',
      action: 'Começar',
    },
    footer: {
      navigationLabel: 'Navegação do rodapé',
    },
  },
  'en-US': {
    skipContent: 'Skip to main content',
    brandLabel: 'MasterMe, home page',
    navigationLabel: 'Page sections',
    mobileNavigationLabel: 'Section menu',
    menuLabel: 'Menu',
    languageLabel: 'Language',
    lightTheme: 'Use light theme',
    darkTheme: 'Use dark theme',
    signIn: 'Sign in',
    startFree: 'Start',
    nav: { reader: 'Reader', method: 'Method', retention: 'Review', faq: 'FAQ', plans: 'Plans' },
    hero: {
      title: 'Stop forgetting the dense books you read.',
      description: 'Upload your PDFs and e-books for clean reading, automatic questions from what you read, and spaced review.',
      tags: [
        { icon: 'document', label: 'PDF & e-books' },
        { icon: 'sparkles', label: 'Question generation' },
        { icon: 'eyeOff', label: 'No spoilers' },
        { icon: 'brain', label: 'Spaced review' },
      ],
    },
    demoSection: {
      title: 'Try it live',
      description: 'Click any paragraph for an explanation, check the chapter summary, try the generated question, or flip your cards.',
    },
    specimen: {
      figureLabel: 'Interactive MasterMe reflowable book reader and marginalia example',
      bookTitle: 'Thinking, Fast and Slow',
      interactiveHint: 'Click a paragraph to explain it or create a card',
      clickToSelectHint: 'Select',
      selectedBadge: '✓ Selected',
      selectedCountLabel: 'block(s) selected',
      viewText: 'Text',
      viewPdf: 'PDF',
      focusLabel: 'Focus',
      fontSmaller: 'Smaller font',
      fontDefault: 'Default font size',
      fontLarger: 'Larger font',
      chapterTitle: 'Chapter 1: The Two Systems',
      sectionTitle: 'System 1 and System 2',
      paragraphs: [
        'Our mind operates in two modes. System 1 runs automatically and quickly, with little or no effort — it is what lets you spot anger in someone’s face or finish the phrase "bread and..." without trying.',
        'System 2 takes over tasks that demand focus and mental effort, such as comparing two contracts, parking in a tight spot, or multiplying 17 × 24. Because it uses energy, we often accept System 1’s quick impressions without questioning them.',
      ],
      codeHeader: 'QUICK COMPARISON',
      codeLines: [
        'System 1 -> fast, automatic, intuitive (autopilot)',
        'System 2 -> slow, deliberate, analytical (active focus)',
        'Trap     -> trusting autopilot on complex decisions',
      ],
      pdfCaption: 'In the product, "PDF" renders the actual book page synced 1-to-1 with Clean Text.',
      pdfNote: 'Illustrative synced page view · Page 29',
      explainAction: 'Explain',
      createCardAction: 'Create card',
      clearSelectionLabel: 'Clear selection',
      saveSuggestedCardAction: 'Save suggested card',
      cardSavedTag: 'Saved to review',
      cardPromptLabel: 'Card question',
      cardAnswerLabel: 'Short answer',
      saveManualCardAction: 'Save',
      cancelAction: 'Cancel',
      explainByBlock: {
        group: {
          summary: 'This chapter shows that many judgment errors happen when we let System 1 (fast intuition) decide something that needed System 2 (careful analysis).',
          analogyLabel: 'Analogy',
          analogy: 'Like driving on autopilot down a familiar street and missing a new detour.',
          suggestedQuestion: 'Why do we accept System 1 answers even on important decisions?',
          suggestedAnswer: 'Because System 2 requires mental effort and the brain tries to save energy.',
        },
        p1: {
          summary: 'System 1 is our mental autopilot: it works in milliseconds to recognize patterns, emotions, and habits without conscious effort.',
          analogyLabel: 'Analogy',
          analogy: 'Like seeing a STOP sign — you understand it before you even decide to read it.',
          suggestedQuestion: 'What is the defining trait of System 1?',
          suggestedAnswer: 'It operates quickly, automatically, and with almost no mental effort.',
        },
        p2: {
          summary: 'System 2 steps in when we need focus and calculation. Because it takes work, it often acts lazily and rubber-stamps System 1’s first impression.',
          analogyLabel: 'Analogy',
          analogy: 'Like a tired reviewer signing off on a report without checking the numbers.',
          suggestedQuestion: 'When does System 2 need to take over?',
          suggestedAnswer: 'During tasks that require focus, comparison, or deliberate reasoning.',
        },
        code: {
          summary: 'The side-by-side summary contrasts fast intuition against deliberate analysis — and highlights where decision mistakes happen.',
          analogyLabel: 'Analogy',
          analogy: 'A shortcut that works fine on daily routes but fails in unfamiliar territory.',
          suggestedQuestion: 'What is the trap between System 1 and System 2?',
          suggestedAnswer: 'Relying on autopilot when handling complex decisions.',
        },
      },
      sidebarLabel: 'Chapter study panel',
      summaryHeading: 'Chapter summary',
      summaryLead: 'The mind splits decisions between System 1 (fast and automatic) and System 2 (slow and analytical).',
      summaryTakeaway: 'Because careful thinking takes energy, we often accept quick impressions without checking.',
      questionsHeading: 'Generated question',
      cardsHeading: 'Your cards',
      microCheckPrompt: 'Why do we often accept System 1’s quick answers without questioning them?',
      microCheckPlaceholder: 'Try answering in your own words…',
      revealAction: 'Show answer',
      hideAction: 'Hide',
      saveAction: 'Save card',
      savedAction: 'Saved',
      groundedFeedbackTitle: 'Answer from passage',
      groundedFeedbackBody: 'Because engaging System 2 requires focus and mental effort, so the brain prefers saving energy.',
      cardFrontHint: 'Click to flip',
      cardBackLabel: 'Answer',
      cardBackHint: 'Show question',
      initialSavedCard: {
        id: 'initial-card',
        question: 'What is the difference between System 1 and System 2?',
        answer: 'System 1 is fast and automatic; System 2 is slow, focused, and analytical.',
        citation: 'Ch. 1 · p. 29',
      },
      microCheckCardQuestion: 'Why do we accept System 1 without questioning it?',
      defaultCardCitation: 'Ch. 1 · p. 29',
    },
    method: {
      title: 'How it works',
      steps: [
        {
          icon: 'book',
          title: 'Read clean',
          description: 'Upload PDF, EPUB, Markdown or TXT and read clean text linked to the original page.',
        },
        {
          icon: 'idea',
          title: 'Understand spoiler-free',
          description: 'Click any passage for a clear explanation grounded only in what you have read.',
        },
        {
          icon: 'sparkles',
          title: 'Generate questions',
          description: 'AI generates recall questions and ready-to-save flashcards from your chapters and passages.',
        },
        {
          icon: 'brain',
          title: 'Review and remember',
          description: 'Flip cards in minutes a day and jump back to the exact page whenever you need.',
        },
      ],
    },
    retention: {
      title: 'Review anchored to the page.',
      description: 'Review in a few minutes a day, with no scores or guilt. If you forget something, one click reopens the exact page.',
      points: [
        'Expanding intervals (1, 3, 7, 14, 30+ days)',
        'Keyboard shortcuts: Space to flip, 1–4 to rate',
        'Every card stays linked to its exact book passage and page',
      ],
      figureLabel: 'Illustrative spaced retention review card example',
      bookName: 'Thinking, Fast and Slow',
      citation: 'Ch. 1 · p. 29',
      question: 'When does System 2 need to take over from System 1?',
      revealAction: 'Reveal answer',
      hideAction: 'Show question',
      answerLabel: 'Answer',
      answer: 'During tasks that demand active focus, such as comparing contracts, reviewing an important decision, or doing hard math.',
      sourceLabel: 'Original passage',
      sourceExcerpt: '“Because it uses energy, we often accept System 1’s quick impressions without questioning them.”',
      ratings: [
        { key: '1', label: 'Forgot', hint: '1d' },
        { key: '2', label: 'Hard', hint: 'short' },
        { key: '3', label: 'Good', hint: 'grow' },
        { key: '4', label: 'Easy', hint: 'jump' },
      ],
    },
    pricing: {
      title: 'One-time passes, no subscription.',
      description: 'No automatic renewal.',
      featuredBadge: 'LONGEST HORIZON',
      simultaneousLimits: 'Daily and period limits apply simultaneously.',
      creditNote: 'Reading and spaced review never consume credits.',
    },
    plans: [
      {
        id: 'FREE',
        name: 'Free',
        price: 'R$ 0',
        duration: 'no expiry',
        dailyLimit: '100 credits/day',
        periodLimit: '',
        description: 'Read your books and test the full workflow.',
        action: 'Create free account',
        footnote: 'No card required.',
      },
      {
        id: 'ESSENTIAL',
        name: 'Essential',
        price: 'R$ 29,90',
        duration: '30 days',
        dailyLimit: '120 credits/day',
        periodLimit: '1,500 credits/period',
        description: 'For intensive technical reading sprints.',
        action: 'Choose Essential',
        footnote: 'One-time payment.',
      },
      {
        id: 'PRO',
        name: 'Pro',
        price: 'R$ 249',
        duration: '365 days',
        dailyLimit: '180 credits/day',
        periodLimit: '15,000 credits/period',
        description: 'For an active private library all year.',
        action: 'Choose Pro',
        footnote: 'One-time payment.',
        featured: true,
      },
    ],
    faq: {
      title: 'Questions',
      items: [
        {
          question: 'Which book formats can I upload?',
          answer: 'Selectable-text PDF (synced 1-to-1 between Text and PDF), DRM-free EPUB, Markdown (.md), TXT, or pasted text. Scanned image-only PDFs without a text layer are not supported.',
        },
        {
          question: 'Does AI read or think for me?',
          answer: 'No. AI generates on-demand 3-Pass blueprints and zero-spoiler explanations grounded in what you have read; recall in micro-checks and /review is always yours.',
        },
        {
          question: 'Who can access my books and memory cards?',
          answer: 'Only you. Every account keeps a private, isolated library for files, reading positions, blueprints, and memory cards.',
        },
        {
          question: 'Are paid plans recurring subscriptions?',
          answer: 'No. Essential and Pro are one-time payments for the stated period and never auto-renew.',
          paid: true,
        },
      ],
    },
    finalCta: {
      title: 'Ready for your next book?',
      description: 'Upload your first PDF or e-book for free.',
      action: 'Start',
    },
    footer: {
      navigationLabel: 'Footer navigation',
    },
  },
} satisfies Record<Locale, LandingCopy>

// Display copy only. The API remains authoritative for price, credits, and checkout.
export const marketingPlans: readonly MarketingPlan[] = landingCopy['pt-BR'].plans

const baseTabs = [
  { key: 'reader', href: '#reader', icon: 'book' },
  { key: 'method', href: '#method', icon: 'sparkles' },
  { key: 'retention', href: '#retention', icon: 'brain' },
  { key: 'faq', href: '#faq', icon: 'idea' },
] as const

const planTab = { key: 'plans', href: '#plans', icon: 'document' } as const

function LandingNavigation({
  copy,
  label,
  paymentsEnabled,
}: {
  copy: LandingCopy
  label: string
  paymentsEnabled: boolean
}) {
  const tabs = paymentsEnabled ? [...baseTabs, planTab] : baseTabs
  return (
    <nav className={styles.navigation} aria-label={label}>
      {tabs.map((tab) => (
        <a href={tab.href} key={tab.key}>
          <span className={styles.navLabel}>{copy.nav[tab.key]}</span>
        </a>
      ))}
    </nav>
  )
}

export function LandingPage({
  paymentsEnabled = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === 'true',
}: { paymentsEnabled?: boolean } = {}) {
  const [locale, setLocaleState] = useState<Locale>('pt-BR')
  const [retentionRevealed, setRetentionRevealed] = useState(false)
  const mobileMenuRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const stored = window.localStorage.getItem('masterme:locale')
    const selected: Locale = stored === 'en-US' ? 'en-US' : 'pt-BR'
    setLocaleState(selected)
    document.documentElement.lang = selected
  }, [])

  const setLocale = (next: Locale) => {
    setLocaleState(next)
    window.localStorage.setItem('masterme:locale', next)
    document.documentElement.lang = next
  }

  const copy = landingCopy[locale]
  const tabs = paymentsEnabled ? [...baseTabs, planTab] : baseTabs

  return (
    <MotionConfig reducedMotion="user">
      <div className={styles.landing}>
        <a className={styles.skipLink} href="#main-content">{copy.skipContent}</a>

        <header className={styles.header}>
          <div className={styles.headerInner}>
            <BrandLink href="/" label={copy.brandLabel} className={styles.brand} />

            <div className={styles.headerActions}>
              <div className={styles.headerUtilities}>
                <SelectField
                  compact
                  icon={null}
                  label={copy.languageLabel}
                  value={locale}
                  options={[{ value: 'pt-BR', label: 'PT' }, { value: 'en-US', label: 'EN' }]}
                  onValueChange={(value) => setLocale(value === 'en-US' ? 'en-US' : 'pt-BR')}
                />
                <ThemeToggle lightLabel={copy.lightTheme} darkLabel={copy.darkTheme} />
              </div>
              <Link
                className={styles.headerSignIn}
                href={loginHrefFor('/study')}
              >
                <Icon name="login" />
                <span>{copy.signIn}</span>
              </Link>
              <Link className={`${styles.primaryAction} ${styles.headerAction}`} href={planLoginHref('FREE')} data-plan-id="FREE">
                <span>{copy.startFree}</span>
                <Icon name="arrowRight" />
              </Link>
            </div>

            <details className={styles.mobileMenu} ref={mobileMenuRef}>
              <summary aria-label={copy.menuLabel} title={copy.menuLabel}>
                <Icon name="menu" className={styles.menuIcon} />
              </summary>
              <div className={styles.menuPanel}>
                <nav className={styles.mobileNavigation} aria-label={copy.mobileNavigationLabel}>
                  {tabs.map((tab) => (
                    <a
                      href={tab.href}
                      key={tab.key}
                      onClick={() => mobileMenuRef.current?.removeAttribute('open')}
                    >
                      <Icon name={tab.icon} />
                      {copy.nav[tab.key]}
                    </a>
                  ))}
                </nav>
                <div className={styles.menuUtilities}>
                  <SelectField
                    compact
                    icon={null}
                    label={copy.languageLabel}
                    value={locale}
                    options={[{ value: 'pt-BR', label: 'PT' }, { value: 'en-US', label: 'EN' }]}
                    onValueChange={(value) => setLocale(value === 'en-US' ? 'en-US' : 'pt-BR')}
                  />
                  <ThemeToggle lightLabel={copy.lightTheme} darkLabel={copy.darkTheme} />
                </div>
                <Link className={styles.menuSignIn} href={loginHrefFor('/study')}>{copy.signIn}</Link>
                <Link className={`${styles.primaryAction} ${styles.menuStart}`} href={planLoginHref('FREE')} data-plan-id="FREE">
                  {copy.startFree}
                </Link>
              </div>
            </details>
          </div>
        </header>

        <main id="main-content" className={styles.main}>
          {/* Hero: Calm Product Promise First */}
          <section className={styles.hero} aria-labelledby="landing-title">
            <div className={styles.heroCopy}>
              <h1 id="landing-title">{copy.hero.title}</h1>
              <p className={styles.heroDescription}>{copy.hero.description}</p>
              <ul className={styles.heroTags}>
                {copy.hero.tags.map((tag) => (
                  <li key={tag.label}>
                    <Icon name={tag.icon} />
                    <span>{tag.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 4-Step Overview Before the Interactive Demo */}
          <section className={styles.method} id="method" aria-labelledby="method-title">
            <header className={styles.sectionHeading}>
              <h2 id="method-title">{copy.method.title}</h2>
            </header>
            <ol className={styles.methodList}>
              {copy.method.steps.map((step) => (
                <li key={step.title}>
                  <span className={styles.methodNumber}><Icon name={step.icon} /></span>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Progressive Interactive Reader Demo */}
          <section className={styles.demoSection} id="reader" aria-labelledby="demo-title">
            <header className={styles.sectionHeading}>
              <h2 id="demo-title">{copy.demoSection.title}</h2>
              <p>{copy.demoSection.description}</p>
            </header>
            <LandingReaderPreview copy={copy.specimen} />
          </section>

          {/* Interactive Retention (/review) Preview (62/38 Split) */}
          <section className={styles.retention} id="retention" aria-labelledby="retention-title">
            <div className={styles.retentionCopy}>
              <header className={styles.sectionHeading}>
                <h2 id="retention-title">{copy.retention.title}</h2>
                <p>{copy.retention.description}</p>
              </header>
              <ul className={styles.retentionPoints}>
                {copy.retention.points.map((point) => (
                  <li key={point}>
                    <Icon name="check" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <figure className={styles.retentionFlipScene} aria-label={copy.retention.figureLabel}>
              <div className={`${styles.retentionFlipInner}${retentionRevealed ? ` ${styles.retentionFlipInnerFlipped}` : ''}`}>
                {/* Front Face: Question */}
                <div
                  className={`${styles.retentionFigure} ${styles.retentionFlipFace} ${styles.retentionFlipFront}`}
                  aria-hidden={retentionRevealed}
                >
                  <div className={styles.retentionFigureTop}>
                    <span>
                      <Icon name="book" />
                      {copy.retention.bookName}
                    </span>
                    <span className={styles.retentionCitation}>{copy.retention.citation}</span>
                  </div>

                  <div className={styles.retentionCardBody}>
                    <h3 className={styles.retentionQuestion}>{copy.retention.question}</h3>

                    <div className={styles.retentionControls}>
                      <button
                        type="button"
                        className={styles.specimenPrimaryBtn}
                        tabIndex={retentionRevealed ? -1 : 0}
                        aria-expanded={retentionRevealed}
                        onClick={() => setRetentionRevealed(true)}
                      >
                        <Icon name="eye" />
                        <span>{copy.retention.revealAction}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Back Face: Answer + Source Excerpt + Ratings */}
                <div
                  className={`${styles.retentionFigure} ${styles.retentionFlipFace} ${styles.retentionFlipBack}`}
                  aria-hidden={!retentionRevealed}
                >
                  <div className={styles.retentionFigureTop}>
                    <span>
                      <Icon name="book" />
                      {copy.retention.bookName}
                    </span>
                    <span className={styles.retentionCitation}>{copy.retention.citation}</span>
                  </div>

                  <div className={styles.retentionCardBody}>
                    <div className={styles.retentionRevealStack}>
                      <div className={styles.retentionAnswer}>
                        <span>{copy.retention.answerLabel}</span>
                        <p>{copy.retention.answer}</p>
                      </div>
                      <div className={styles.retentionSource}>
                        <small>{copy.retention.sourceLabel} · {copy.retention.citation}</small>
                        <p>{copy.retention.sourceExcerpt}</p>
                      </div>
                      <div className={styles.retentionRatings} aria-hidden="true">
                        {copy.retention.ratings.map((rating) => (
                          <div key={rating.key} className={styles.retentionRatingItem}>
                            <strong>{rating.key} · {rating.label}</strong>
                            <small>{rating.hint}</small>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className={styles.retentionControls}>
                      <button
                        type="button"
                        className={styles.specimenSecondaryBtn}
                        tabIndex={retentionRevealed ? 0 : -1}
                        aria-expanded={retentionRevealed}
                        onClick={() => setRetentionRevealed(false)}
                      >
                        <Icon name="eyeOff" />
                        <span>{copy.retention.hideAction}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </figure>
          </section>

          {/* Plans rendered ONLY when paymentsEnabled is true */}
          {paymentsEnabled && (
            <section className={styles.pricing} id="plans" aria-labelledby="pricing-title">
              <header className={styles.sectionHeading}>
                <h2 id="pricing-title">{copy.pricing.title}</h2>
                <p>{copy.pricing.description}</p>
              </header>
              <div className={styles.planGrid}>
                {copy.plans.map((plan) => (
                  <article
                    className={`${styles.planCard} ${plan.featured ? styles.featuredPlan : ''}`}
                    key={plan.id}
                  >
                    <header>
                      {plan.featured && <span className={styles.planBadge}>{copy.pricing.featuredBadge}</span>}
                      <h3>{plan.name}</h3>
                      <span>{plan.description}</span>
                    </header>
                    <div className={styles.price}>
                      <strong>{plan.price}</strong>
                      <span>{plan.duration}</span>
                    </div>
                    <div className={styles.credits}>
                      <b>{plan.dailyLimit}</b>
                      {plan.periodLimit && <span>{plan.periodLimit}</span>}
                      {plan.id !== 'FREE' && <small>{copy.pricing.simultaneousLimits}</small>}
                    </div>
                    <Link
                      className={plan.featured ? styles.primaryAction : styles.planAction}
                      href={planLoginHref(plan.id)}
                      data-plan-id={plan.id}
                    >
                      {plan.action} <Icon name="chevron" />
                    </Link>
                    <small className={styles.planFootnote}>{plan.footnote}</small>
                  </article>
                ))}
              </div>
              <p className={styles.creditNote}>{copy.pricing.creditNote}</p>
            </section>
          )}

          {/* Compact Hairline FAQ */}
          <section className={styles.faq} id="faq" aria-labelledby="faq-title">
            <header className={styles.sectionHeading}>
              <h2 id="faq-title">{copy.faq.title}</h2>
            </header>
            <div className={styles.faqList}>
              {copy.faq.items
                .filter((item) => paymentsEnabled || !item.paid)
                .map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{item.answer}</p>
                  </details>
                ))}
            </div>
          </section>

          {/* Quiet Architectural Closing Strip */}
          <section className={styles.finalCtaWrap} aria-labelledby="final-cta-title">
            <div className={styles.finalCtaRow}>
              <div className={styles.finalCtaCopy}>
                <h2 id="final-cta-title">{copy.finalCta.title}</h2>
                <p>{copy.finalCta.description}</p>
              </div>
              <Link className={styles.primaryAction} href={planLoginHref('FREE')} data-plan-id="FREE">
                <span>{copy.finalCta.action}</span>
                <Icon name="arrowRight" />
              </Link>
            </div>
          </section>
        </main>

        <footer className={styles.footer}>
          <div className={styles.footerInner}>
            <div className={styles.footerTop}>
              <BrandLink href="/" label={copy.brandLabel} className={styles.brand} />
              <LandingNavigation copy={copy} label={copy.footer.navigationLabel} paymentsEnabled={paymentsEnabled} />
              <div className={styles.footerActions}>
                <Link href="/login">
                  <Icon name="login" />
                  <span>{copy.signIn}</span>
                </Link>
              </div>
            </div>
            <div className={styles.footerBottom}>
              <div className={styles.footerPreferences}>
                <SelectField
                  compact
                  icon={null}
                  label={copy.languageLabel}
                  value={locale}
                  options={[{ value: 'pt-BR', label: 'PT' }, { value: 'en-US', label: 'EN' }]}
                  onValueChange={(value) => setLocale(value === 'en-US' ? 'en-US' : 'pt-BR')}
                />
                <ThemeToggle lightLabel={copy.lightTheme} darkLabel={copy.darkTheme} />
              </div>
              <small className={styles.copyright}>© {new Date().getFullYear()} MasterMe</small>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
