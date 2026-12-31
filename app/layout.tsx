import type { Metadata } from 'next'
import '../styles/globals.css'
import '../styles/live.css'
import '../styles/loading.css'
import '../components/ui/loading-skeleton.css'
import '../styles/shell.css'
import './themes.css'
import '../styles/practice.css'
import '../styles/auth.css'
import '../styles/billing.css'
import '../styles/workspace-heading.css'
import '../styles/readable-type.css'
import '../styles/refinement.css'
import { ClientObservability } from '../components/providers/client-observability'
import { getSiteUrl } from '../lib/site-url'

const siteUrl = getSiteUrl()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'MasterMe — Leitura refluível e retenção de longo prazo',
    template: '%s · MasterMe',
  },
  description:
    'Transforme livros em PDF, EPUB, Markdown ou TXT em leitura refluível sincronizada 1-para-1 com o PDF original, guias por capítulo, micro-checagens e revisão espaçada.',
  keywords: [
    'MasterMe',
    'leitura refluível',
    'leitor de PDF técnico',
    'retenção de longo prazo',
    'revisão espaçada',
    'active recall',
    'technical book reader',
    'reflowable PDF reader',
    'spaced repetition',
    'AI study workspace',
  ],
  authors: [{ name: 'MasterMe', url: siteUrl }],
  creator: 'MasterMe',
  openGraph: {
    title: 'MasterMe — Leitura refluível e retenção de longo prazo',
    description:
      'Leia livros técnicos em tipografia refluível sincronizada 1-para-1 com o PDF original e retenha modelos mentais com revisão espaçada.',
    siteName: 'MasterMe',
    locale: 'pt_BR',
    alternateLocale: ['en_US'],
    type: 'website',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MasterMe — Leitura refluível e retenção de longo prazo',
    description:
      'Leitura refluível sincronizada 1-para-1 com PDF original, guias de capítulo e revisão espaçada.',
  },
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: '/',
  },
  verification: {
    google: 'GXDiH5ihUjSQF1T8aykoEz08ztU9PdyaiF9uljAN6WQ',
  },
}

const bootThemeScript =
  "try { const root = document.documentElement; const saved = localStorage.getItem('theme'); root.dataset.theme = saved === 'dark' ? 'dark' : 'light'; root.dataset.accent = 'petrol'; localStorage.removeItem('masterme:accent'); localStorage.removeItem('masterme:accent:hud-hidden'); } catch {}"

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'MasterMe',
      url: siteUrl,
      inLanguage: ['pt-BR', 'en-US'],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'MasterMe',
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      url: siteUrl,
      description:
        'Workspace editorial para leitura refluível de livros técnicos em PDF, EPUB, Markdown e TXT com revisão espaçada e guias ancorados no texto.',
      featureList: [
        '1-to-1 synced reflowable text and original PDF reader',
        'Chapter blueprints and micro-checks grounded in the book',
        'Spaced repetition review deck with source jump-back',
      ],
    },
  ]

  return (
    <html
      lang="pt-BR"
      data-layout="instrument"
      data-palette="washi"
      data-accent="petrol"
      data-type="technical"
      data-motion="subtle"
      data-shape="architectural"
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: bootThemeScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body>
        {children}
        <ClientObservability build={process.env.APP_BUILD_ID ?? 'unknown'} />
      </body>
    </html>
  )
}
