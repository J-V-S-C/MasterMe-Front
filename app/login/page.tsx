'use client'

import { FormEvent, useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { ActionButton } from '../../components/ui/action-button'
import { Icon, type IconName } from '../../components/ui/icons'
import { ThemeToggle } from '../../components/shell/theme-toggle'
import { SelectField } from '../../components/ui/select-field'
import { BrandLink } from '../../components/shell/brand-link'
import { I18nProvider, useI18n } from '../../lib/localization/i18n'
import { safeInternalDestination } from '../../lib/auth/auth-redirect'
import { CROSSFADE_TRANSITION, PANEL_TRANSITION, TAB_TRANSITION } from '../../lib/motion/presets'

type PasswordFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  visible: boolean
  onToggle: () => void
  creating: boolean
  confirmationField?: boolean
}

const authAreas = [
  { label: 'navStudy', description: 'authAreaStudy', icon: 'book' },
  { label: 'authAreaBlueprintLabel', description: 'authAreaBlueprint', icon: 'sparkles' },
  { label: 'navReview', description: 'authAreaTasks', icon: 'brain' },
] as const satisfies readonly { label: string; description: string; icon: IconName }[]

const areaSpecimens = {
  'pt-BR': {
    navStudy: {
      title: 'Sincronia 1 para 1 com o livro original',
      excerpt: 'Selecione qualquer título ou parágrafo para resumir, pedir explicação sem spoilers ou gerar um cartão.',
      chips: ['PDF 1:1', 'EPUB & MD', 'Modo Foco'],
    },
    authAreaBlueprintLabel: {
      title: 'Tese central, modelos mentais e micro-checagens',
      excerpt: 'Mapeie o capítulo antes de ler linha por linha e teste sua lembrança em 10 segundos na margem.',
      chips: ['Tese central', 'Mapa de seções', 'Micro-checagem 10s'],
    },
    navReview: {
      title: 'Revisão espaçada ligada à página exata',
      excerpt: 'Salve apenas o essencial. Se uma ideia escapar, volte com um clique ao parágrafo exato do livro.',
      chips: ['Sem culpa', 'Avaliação 1–4', 'Volta ao trecho'],
    },
  },
  'en-US': {
    navStudy: {
      title: '1-to-1 sync with original book pages',
      excerpt: 'Select any heading or paragraph to summarize, request a zero-spoiler explanation, or save a memory card.',
      chips: ['1:1 PDF', 'EPUB & MD', 'Focus Mode'],
    },
    authAreaBlueprintLabel: {
      title: 'Core thesis, mental models & micro-checks',
      excerpt: 'Map the chapter before reading line by line and test recall in 10 seconds right in the margin.',
      chips: ['Core thesis', 'Section map', '10s Micro-Check'],
    },
    navReview: {
      title: 'Spaced review anchored to the exact page',
      excerpt: 'Save only durable models. If an idea slips, jump straight back to the source passage in one click.',
      chips: ['Calm queue', '1–4 self-rating', 'Jump to source'],
    },
  },
} as const

function PasswordField({ label, value, onChange, visible, onToggle, creating, confirmationField = false }: PasswordFieldProps) {
  const { t } = useI18n()
  return (
    <label>
      <span>{label}</span>
      <span className="password-control">
        <input
          type={visible ? 'text' : 'password'}
          minLength={creating ? 8 : undefined}
          autoComplete={confirmationField || creating ? 'new-password' : 'current-password'}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={creating ? t('passwordPlaceholder') : t('currentPasswordPlaceholder')}
        />
        <button
          className="password-toggle"
          type="button"
          onClick={onToggle}
          aria-label={`${visible ? t('hide') : t('show')} ${label.toLowerCase()}`}
          title={visible ? t('hide') : t('show')}
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} />
        </button>
      </span>
      {creating && !confirmationField && <small>{t('passwordHint')}</small>}
    </label>
  )
}

export default function LoginPage() {
  return <I18nProvider><LoginContent /></I18nProvider>
}

function LoginContent() {
  const { t, locale, setLocale } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [callbackError, setCallbackError] = useState('')
  const [destination, setDestination] = useState('/study')

  const authMessage = (code?: string) => {
    const messages = {
      AUTH_REQUEST_TOO_LARGE: 'authRequestTooLarge',
      AUTH_INVALID_SIGNUP_INPUT: 'authInvalidSignupInput',
      AUTH_EMAIL_INVALID: 'authEmailInvalid',
      AUTH_EMAIL_NOT_AUTHORIZED: 'authEmailNotAuthorized',
      AUTH_USER_EXISTS: 'authUserExists',
      AUTH_WEAK_PASSWORD: 'authWeakPassword',
      AUTH_EMAIL_RATE_LIMITED: 'authEmailRateLimited',
      AUTH_SIGNUP_FAILED: 'authSignupFailed',
      AUTH_SIGNUP_UNCONFIRMED: 'authSignupUnconfirmed',
      AUTH_UNAVAILABLE: 'authUnavailable',
      AUTH_INVALID_LOGIN_INPUT: 'authInvalidLoginInput',
      AUTH_INVALID_CREDENTIALS: 'authInvalidCredentials',
    } as const
    return t(messages[code as keyof typeof messages] ?? 'authLoginFailed')
  }

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    if (query.has('auth_error')) setCallbackError(t('authCallbackError'))
    setDestination(safeInternalDestination(query.get('next')))
  }, [t])

  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [selectedArea, setSelectedArea] = useState<(typeof authAreas)[number]['label']>('navStudy')
  const area = authAreas.find((entry) => entry.label === selectedArea) ?? authAreas[0]
  const specimen = areaSpecimens[locale][area.label]

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (creating && password !== confirmation) {
      setError(t('passwordsMismatch'))
      return
    }
    setLoading(true)
    try {
      const response = await fetch(creating ? '/api/auth/signup' : '/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password, ...(creating ? { next: destination } : {}) }),
      })
      const payload = (await response.json().catch(() => null)) as {
        code?: string
        data?: { confirmationRequired?: boolean }
      } | null
      if (!response.ok) throw new Error(authMessage(payload?.code))
      if (creating && payload?.data?.confirmationRequired) {
        setNotice(t('authAccountCreated'))
        setCreating(false)
        setPassword('')
        setConfirmation('')
        return
      }
      window.location.assign(destination)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('authLoginFailed'))
    } finally {
      setLoading(false)
    }
  }

  const setMode = (create: boolean) => {
    setCreating(create)
    setPassword('')
    setConfirmation('')
    setError('')
    setNotice('')
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="auth-page">
        <header className="auth-topbar">
          <div className="auth-topbar-inner">
            <BrandLink href="/" label="MasterMe" className="auth-identity" />
            <div className="auth-topbar-controls">
              <SelectField
                compact
                icon={null}
                label={t('language')}
                value={locale}
                options={[{ value: 'pt-BR', label: 'PT' }, { value: 'en-US', label: 'EN' }]}
                onValueChange={(value) => setLocale(value === 'en-US' ? 'en-US' : 'pt-BR')}
              />
              <ThemeToggle lightLabel={t('lightTheme')} darkLabel={t('darkTheme')} />
            </div>
          </div>
        </header>

        <main className="auth-main">
          <section className="auth-shell">
            <aside className="auth-intro">
              <div className="auth-intro-copy">
                <h1>{t('authTitle')}</h1>
                <p>{t('authAccessDescription')}</p>
              </div>

              <section className="auth-workspace-preview" aria-label={t('authExploreAreas')}>
                <div className="auth-area-picker" role="tablist" aria-label={t('authExploreAreas')}>
                  {authAreas.map((entry) => {
                    const active = selectedArea === entry.label
                    return (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        key={entry.label}
                        onClick={() => setSelectedArea(entry.label)}
                      >
                        <span className="auth-tab-content">
                          <Icon name={entry.icon} />
                          <span>{t(entry.label)}</span>
                        </span>
                        {active && (
                          <motion.span
                            layoutId="auth-area-tab"
                            className="auth-tab-indicator"
                            transition={TAB_TRANSITION}
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
                <div className="auth-area-detail">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={area.label}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={CROSSFADE_TRANSITION}
                      className="auth-specimen-card"
                    >
                      <strong>{specimen.title}</strong>
                      <p>{specimen.excerpt}</p>
                      <div className="auth-specimen-chips">
                        {specimen.chips.map((chip) => (
                          <span key={chip}>{chip}</span>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </section>
            </aside>

            <section className="auth-card">
              <div className="auth-card-inner">
                <div className="auth-tabs" role="tablist" aria-label={t('login')}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!creating}
                    className={!creating ? 'selected' : ''}
                    onClick={() => setMode(false)}
                  >
                    <span>{t('login')}</span>
                    {!creating && (
                      <motion.span
                        layoutId="auth-mode-tab"
                        className="auth-tab-indicator"
                        transition={TAB_TRANSITION}
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={creating}
                    className={creating ? 'selected' : ''}
                    onClick={() => setMode(true)}
                  >
                    <span>{t('signup')}</span>
                    {creating && (
                      <motion.span
                        layoutId="auth-mode-tab"
                        className="auth-tab-indicator"
                        transition={TAB_TRANSITION}
                      />
                    )}
                  </button>
                </div>

                <header>
                  <h2>{creating ? t('createAccount') : t('welcomeBack')}</h2>
                  <p>{creating ? t('createDescription') : t('loginDescription')}</p>
                </header>

                <form onSubmit={submit}>
                  <label>
                    <span>{t('email')}</span>
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                    />
                  </label>

                  <PasswordField
                    label={t('password')}
                    value={password}
                    onChange={setPassword}
                    visible={showPassword}
                    onToggle={() => setShowPassword((current) => !current)}
                    creating={creating}
                  />

                  <AnimatePresence initial={false}>
                    {creating && (
                      <motion.div
                        key="confirm-password"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={PANEL_TRANSITION}
                        style={{ overflow: 'hidden' }}
                      >
                        <PasswordField
                          label={t('confirmPassword')}
                          value={confirmation}
                          onChange={setConfirmation}
                          visible={showConfirmation}
                          onToggle={() => setShowConfirmation((current) => !current)}
                          creating={creating}
                          confirmationField
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {(error || callbackError) && <p className="auth-feedback error" role="alert">{error || callbackError}</p>}
                  {notice && <p className="auth-feedback success" role="status">{notice}</p>}

                  <ActionButton className="auth-submit" variant="primary" type="submit" disabled={loading}>
                    {loading ? t('waiting') : creating ? t('createMyAccount') : t('login')}
                  </ActionButton>
                </form>

                <footer>{t('privateLibrary')}</footer>
              </div>
            </section>
          </section>
        </main>
      </div>
    </MotionConfig>
  )
}
