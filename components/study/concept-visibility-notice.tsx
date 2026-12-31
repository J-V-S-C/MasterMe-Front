'use client';

import { useI18n } from '../../lib/localization/i18n';
import { ActionButton } from '../ui/action-button';

export function ConceptVisibilityNotice({ legacyCount, error, saving, onImport, onRetry }: {
  legacyCount: number; error: boolean; saving: boolean; onImport: () => Promise<void>; onRetry: () => Promise<void>;
}) {
  const { locale } = useI18n();
  if (!legacyCount && !error) return null;
  return <aside className="extraction-partial" aria-label={locale === 'pt-BR' ? 'Preferências de conceitos' : 'Concept preferences'}>
    <div>{legacyCount > 0 && <p>{locale === 'pt-BR' ? `${legacyCount} preferências de conceitos ocultos estão apenas neste navegador. Salve-as na sua conta para usá-las em outros dispositivos.` : `${legacyCount} hidden-concept preferences are only in this browser. Save them to your account to use them on other devices.`}</p>}{error && <p role="alert">{locale === 'pt-BR' ? 'Não foi possível atualizar as preferências. A última confirmação foi preservada.' : 'Could not update preferences. The last confirmed selection is preserved.'}</p>}</div>
    {legacyCount > 0 ? <ActionButton disabled={saving} onClick={() => void onImport()}>{saving ? locale === 'pt-BR' ? 'Salvando…' : 'Saving…' : locale === 'pt-BR' ? 'Salvar preferências na conta' : 'Save preferences to account'}</ActionButton> : <ActionButton disabled={saving} onClick={() => void onRetry()}>{locale === 'pt-BR' ? 'Tentar novamente' : 'Try again'}</ActionButton>}
  </aside>;
}
