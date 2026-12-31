'use client';

import { useEffect, useState } from 'react';
import { api, type Material } from '../../lib/api';
import { useI18n } from '../../lib/localization/i18n';
import { ActionButton } from '../ui/action-button';
import { PdfBookViewer } from './pdf-book-viewer';
import styles from './study-memory.module.css';

export function CardSourceCitation({ materialId, excerpt, offset, material, sourceAvailable = true }: {
  materialId: string; excerpt: string; offset: number; material?: Material; sourceAvailable?: boolean;
}) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState(material);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open || material) return;
    let active = true;
    setError(false);
    void api.material(materialId).then((value) => { if (active) setSource(value); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [open, materialId, material, attempt]);
  const anchored = sourceAvailable && source?.content.slice(offset, offset + excerpt.length) === excerpt;
  const before = source?.content.slice(Math.max(0, offset - 1000), offset) ?? '';
  const after = source?.content.slice(offset + excerpt.length, offset + excerpt.length + 1000) ?? '';
  return <div className={styles.citation}>
    {!sourceAvailable && <p className={styles.warning}>{locale === 'pt-BR' ? 'A seção de origem foi removida. O trecho salvo continua no histórico.' : 'The source section was removed. The saved passage remains in history.'}</p>}
    <ActionButton size="small" aria-expanded={open} onClick={() => setOpen((value) => !value)}>{open ? locale === 'pt-BR' ? 'Ocultar fonte' : 'Hide source' : locale === 'pt-BR' ? 'Abrir trecho na fonte' : 'Open source passage'}</ActionButton>
    {open && <div className={styles.source}>
      {!source && !error && <p role="status">{locale === 'pt-BR' ? 'Abrindo fonte…' : 'Opening source…'}</p>}
      {error && <><p role="alert">{locale === 'pt-BR' ? 'Não foi possível abrir a fonte original. O trecho salvo está abaixo.' : 'Could not open the original source. The saved passage is below.'}</p><ActionButton size="small" onClick={() => setAttempt((value) => value + 1)}>{locale === 'pt-BR' ? 'Tentar novamente' : 'Try again'}</ActionButton></>}
      {anchored && source ? source.sourceType === 'PDF' ? <PdfBookViewer materialId={source.id} title={source.title} excerpt={excerpt} sourceOffset={offset} contentLength={source.content.length} /> : <div className={styles.sourceText}>{before}<mark>{excerpt}</mark>{after}</div> : (source || error) && <><p className={styles.warning}>{locale === 'pt-BR' ? 'A localização original está indisponível nesta versão do material. Este é o trecho que foi salvo com o cartão.' : 'The original location is unavailable in this material version. This is the passage saved with the card.'}</p><blockquote>{excerpt}</blockquote></>}
    </div>}
  </div>;
}
