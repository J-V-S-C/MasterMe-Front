'use client';

import { useState, type FormEvent } from 'react';
import type { EditorialUnit, ManualStudyCardInput, Material, StudyCard, StudyCardType } from '../../lib/api';
import { useI18n } from '../../lib/localization/i18n';
import { ActionButton } from '../ui/action-button';
import { SelectField } from '../ui/select-field';
import { memoryCopy } from './study-memory-copy';
import styles from './study-memory.module.css';

export function StudyCardEditor({ material, unit, card, busy, onSave, onCancel }: {
  material: Material; unit?: EditorialUnit; card?: StudyCard; busy: boolean;
  onSave: (input: ManualStudyCardInput) => Promise<void>; onCancel: () => void;
}) {
  const { locale } = useI18n();
  const t = memoryCopy[locale];
  const [type, setType] = useState<StudyCardType>(card?.type ?? 'BASIC');
  const [prompt, setPrompt] = useState(card?.prompt.replace(/\{\{c1::([^{}]+)\}\}/u, '$1') ?? '');
  const [answer, setAnswer] = useState(card?.answer ?? '');
  const [excerpt, setExcerpt] = useState(card?.sourceExcerpt ?? '');
  const [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !prompt.trim() || !answer.trim() || !excerpt.trim()) return;
    setError('');
    let storedPrompt = prompt.trim();
    const target = answer.trim();
    if (type === 'CLOZE') {
      const index = storedPrompt.indexOf(target);
      if (index < 0 || storedPrompt.indexOf(target, index + 1) >= 0 || storedPrompt === target || /\{\{|\}\}/u.test(storedPrompt)) { setError(t.clozeError); return; }
      storedPrompt = `${storedPrompt.slice(0, index)}{{c1::${target}}}${storedPrompt.slice(index + target.length)}`;
    }
    const source = unit ? material.content.slice(unit.startOffset, unit.endOffset) : material.content;
    const relative = source.indexOf(excerpt);
    if (!card && (relative < 0 || source.indexOf(excerpt, relative + 1) >= 0)) { setError(t.sourceError); return; }
    try {
      await onSave({ type, prompt: storedPrompt, answer: target, sourceExcerpt: excerpt, sourceOffset: card?.sourceOffset ?? (unit?.startOffset ?? 0) + relative, unitId: unit?.id });
    } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : t.saveError); }
  };
  return <form className={styles.editor} onSubmit={(event) => void submit(event)}>
    <h3>{card ? t.edit : t.create}</h3>
    <SelectField label={t.type} value={type} disabled={busy || Boolean(card)} options={[{ value: 'BASIC', label: t.basic }, { value: 'CLOZE', label: t.cloze }]} onValueChange={(value) => { if (value === 'BASIC' || value === 'CLOZE') setType(value); }} />
    {type === 'CLOZE' && <p className={styles.note}>{t.clozeNote}</p>}
    <label>{type === 'CLOZE' ? t.sentence : t.question}<textarea value={prompt} maxLength={1000} rows={3} required disabled={busy} onChange={(event) => setPrompt(event.target.value)} /></label>
    <label>{type === 'CLOZE' ? t.hiddenText : t.answer}<textarea value={answer} maxLength={1000} rows={2} required disabled={busy} onChange={(event) => setAnswer(event.target.value)} /></label>
    {card ? <blockquote>{excerpt}</blockquote> : <label>{t.excerpt}<textarea value={excerpt} maxLength={3000} rows={4} required disabled={busy} onChange={(event) => setExcerpt(event.target.value)} /><small>{t.sourceNote}</small></label>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.actions}><ActionButton type="submit" variant="primary" disabled={busy || !prompt.trim() || !answer.trim() || !excerpt.trim()}>{busy ? t.saving : t.save}</ActionButton><ActionButton disabled={busy} onClick={onCancel}>{t.cancel}</ActionButton></div>
  </form>;
}
