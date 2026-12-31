"use client"

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Icon } from '../ui/icons'
import { LogoutButton } from './logout-button'
import { useI18n } from '../../lib/localization/i18n'
import { ThemeToggle } from './theme-toggle'
import { SelectField } from '../ui/select-field'
import { BrandLink } from './brand-link'
import { FeedbackDialog } from './feedback-dialog'
import { useBilling } from '../providers/billing-provider'

const links = [
  { label: 'navStudy', accessibleLabel: 'navStudyLabel', href: '/study', id: 'study', icon: 'book' },
  { label: 'navReview', accessibleLabel: 'navReviewLabel', href: '/review', id: 'review', icon: 'brain' },
] as const

export function SiteHeader({ active = 'study' }: { active?: 'study' | 'review' | 'map' | 'practice' | 'library' }) {
  const { locale, setLocale, t } = useI18n()
  const { balance, loading: balanceLoading, unavailable: balanceUnavailable } = useBilling()
  const remainingCredits = balance
    ? balance.planId === 'FREE'
      ? balance.dailyRemaining
      : Math.min(balance.dailyRemaining, balance.periodRemaining)
    : null
  const [menuOpen, setMenuOpen] = useState(false)
  const [headerHidden, setHeaderHidden] = useState(false)

  useEffect(() => {
    try {
      const hidden = localStorage.getItem('masterme:header-hidden') === 'on'
      setHeaderHidden(hidden)
      document.documentElement.dataset.headerHidden = hidden ? 'on' : 'off'
    } catch {
      // ignore storage errors
    }
  }, [])

  const toggleHeaderHidden = (next: boolean) => {
    setHeaderHidden(next)
    document.documentElement.dataset.headerHidden = next ? 'on' : 'off'
    try {
      localStorage.setItem('masterme:header-hidden', next ? 'on' : 'off')
    } catch {
      // ignore storage errors
    }
  }

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [])

  const formattedCredits = remainingCredits !== null
    ? new Intl.NumberFormat(locale).format(remainingCredits)
    : balanceLoading
      ? '…'
      : '—'

  return (
    <div className="header-curtain" data-collapsed={headerHidden ? 'true' : 'false'}>
      <header className="site-header">
      <div className="header-content">
        <BrandLink href="/study" label={t('brandLabel')} />

        <span
          className="header-credit-mobile"
          role="status"
          aria-label={`${t('creditBalance')}: ${remainingCredits !== null ? formattedCredits : balanceLoading ? '…' : t('creditUnavailable')}`}
          title={`${t('creditBalance')}: ${formattedCredits}`}
        >
          <Icon name="sparkles" />
          {formattedCredits}
        </span>

        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={t('menu')}
          aria-controls="site-menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>

        <div id="site-menu" className={`site-menu${menuOpen ? ' open' : ''}`}>
          <nav className="primary-nav" aria-label={t('mainNavigation')}>
            {links.map((link) => (
              <Link
                className={active === link.id ? 'active' : ''}
                aria-label={t(link.accessibleLabel)}
                aria-current={active === link.id ? 'page' : undefined}
                href={link.href}
                key={link.id}
                onClick={() => setMenuOpen(false)}
              >
                <span className="nav-icon"><Icon name={link.icon} /></span>
                <span className="nav-label">{t(link.label)}</span>
              </Link>
            ))}
          </nav>

          <div className="header-controls">
            <span
              className="header-credit-count"
              role="status"
              aria-label={`${t('creditBalance')}: ${formattedCredits}`}
              title={balanceUnavailable ? t('creditUnavailable') : `${t('creditBalance')}: ${remainingCredits ?? '…'}`}
            >
              <Icon name="sparkles" />
              <span>{formattedCredits}</span>
            </span>
            <div className="locale-control">
              <SelectField
                compact
                icon={null}
                label={t('language')}
                value={locale}
                options={[{ value: 'pt-BR', label: 'PT' }, { value: 'en-US', label: 'EN' }]}
                onValueChange={(value) => setLocale(value === 'en-US' ? 'en-US' : 'pt-BR')}
              />
            </div>
            <ThemeToggle lightLabel={t('lightTheme')} darkLabel={t('darkTheme')} />
            <FeedbackDialog />
            <LogoutButton />
          </div>
        </div>
      </div>
      </header>
      <button
        type="button"
        className="header-curtain-tab"
        aria-label={
          headerHidden
            ? locale === 'pt-BR' ? 'Mostrar cabeçalho' : 'Show header'
            : locale === 'pt-BR' ? 'Ocultar cabeçalho' : 'Hide header'
        }
        title={
          headerHidden
            ? locale === 'pt-BR' ? 'Mostrar cabeçalho' : 'Show header'
            : locale === 'pt-BR' ? 'Ocultar cabeçalho' : 'Hide header'
        }
        aria-expanded={!headerHidden}
        onClick={() => toggleHeaderHidden(!headerHidden)}
      >
        <Icon name="chevron" />
      </button>
    </div>
  )
}
