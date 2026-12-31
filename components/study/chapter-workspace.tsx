'use client';

import { useEffect, useRef, useState } from 'react';
import { api, type EditorialUnit, type Material, type OutlineEdit, type OutlineState } from '../../lib/api';
import { useI18n } from '../../lib/localization/i18n';
import { ActionButton } from '../ui/action-button';
import { PdfBookViewer } from './pdf-book-viewer';
import styles from './chapter-workspace.module.css';

const copy = {
  'en-US': {
    contents: 'Source and sections', chapter: 'Section', continue: 'Continue reading', read: 'Read',
    all: 'All concepts', selected: 'Selected section', reading: 'Saved reading position', none: 'Not started',
    positionNote: 'Reading position is your own record. It does not assess understanding.',
    savePosition: 'Save this reading position', markRead: 'Mark this section read', saved: 'Reading position saved.',
    saving: 'Saving…', close: 'Close reader', questions: 'Study questions in this section',
    noOutline: 'No reliable chapter structure was found. Read the original source as one section.',
    suggested: 'Student-corrected section', metadataError: 'Could not load the saved position or outline. You can still read the source.',
    saveError: 'Could not save the reading position. Try again.', retry: 'Reload saved position and outline',
    edit: 'Correct the outline', editNote: 'Correct titles and editorial order here. Existing source passages and saved answers keep their original anchors.',
    title: 'Section title', earlier: 'Move earlier', later: 'Move later', remove: 'Remove section',
    saveOutline: 'Save outline', reloadOutline: 'Reload outline', outlineSaved: 'Outline saved.',
    outlineError: 'Could not save the outline. Reload it if another tab changed it. Sections with progress or tasks cannot be removed.',
    addSection: 'Add a source section', passageLabel: 'Exact passage from the source', addNote: 'Paste the passage that belongs to this section. It must occur once in the original source so its location is certain.', ambiguous: 'The passage could not be located uniquely. Paste a longer exact passage from the source.',
    before: 'Previous part', after: 'Next part', passage: 'Original source', page: 'Page',
  },
  'pt-BR': {
    contents: 'Fonte e seções', chapter: 'Seção', continue: 'Continuar leitura', read: 'Ler',
    all: 'Todos os conceitos', selected: 'Seção selecionada', reading: 'Posição de leitura salva', none: 'Não iniciada',
    positionNote: 'A posição de leitura é um registro seu. Ela não avalia compreensão.',
    savePosition: 'Salvar esta posição de leitura', markRead: 'Marcar esta seção como lida', saved: 'Posição de leitura salva.',
    saving: 'Salvando…', close: 'Fechar leitor', questions: 'Estudar perguntas desta seção',
    noOutline: 'Não foi encontrada uma estrutura confiável de capítulos. Leia a fonte original como uma seção única.',
    suggested: 'Seção corrigida pelo estudante', metadataError: 'Não foi possível carregar a posição salva ou o índice. Você ainda pode ler a fonte.',
    saveError: 'Não foi possível salvar a posição de leitura. Tente novamente.', retry: 'Recarregar posição salva e índice',
    edit: 'Corrigir índice', editNote: 'Corrija títulos e ordem editorial aqui. Trechos de origem e respostas salvas mantêm suas âncoras originais.',
    title: 'Título da seção', earlier: 'Mover para antes', later: 'Mover para depois', remove: 'Remover seção',
    saveOutline: 'Salvar índice', reloadOutline: 'Recarregar índice', outlineSaved: 'Índice salvo.',
    outlineError: 'Não foi possível salvar o índice. Recarregue-o se outra aba o alterou. Seções com progresso ou tarefas não podem ser removidas.',
    addSection: 'Adicionar seção da fonte', passageLabel: 'Trecho exato da fonte', addNote: 'Cole o trecho que pertence à seção. Ele deve aparecer uma única vez na fonte original para que sua localização seja certa.', ambiguous: 'Não foi possível localizar o trecho de forma única. Cole um trecho exato mais longo da fonte.',
    before: 'Parte anterior', after: 'Próxima parte', passage: 'Fonte original', page: 'Página',
  },
};

export function ChapterWorkspace({ material, outline, selectedUnitId, onSelectUnit, onOutlineChange, onReadingChange, onStartQuestions }: {
  material: Material;
  outline: EditorialUnit[];
  selectedUnitId: string;
  onSelectUnit: (id: string) => void;
  onOutlineChange: (units: EditorialUnit[]) => void;
  onReadingChange: (reading: boolean) => void;
  onStartQuestions: () => void;
}) {
  const { locale } = useI18n();
  const t = copy[locale];
  const [state, setState] = useState<OutlineState | null>(null);
  const [readingOffset, setReadingOffset] = useState(0);
  const [reader, setReader] = useState<{ unit: EditorialUnit; offset: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<EditorialUnit[]>([]);
  const [outlineBusy, setOutlineBusy] = useState(false);
  const [outlineError, setOutlineError] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newPassage, setNewPassage] = useState('');
  const addedUnits = useRef(new Set<string>());
  const active = useRef<string | null>(material.id);
  const outlineCallback = useRef(onOutlineChange);
  outlineCallback.current = onOutlineChange;
  const wholeSource: EditorialUnit = { id: 'whole-source', order: 0, title: material.title, level: 0, startOffset: 0, endOffset: material.content.length, provenance: 'UNSTRUCTURED', pageNumber: null };
  const units = outline.length ? [...outline].sort((a, b) => a.order - b.order) : [wholeSource];
  const structured = units.some((unit) => unit.provenance !== 'UNSTRUCTURED' && unit.title);
  const savedUnit = units.filter((unit) => unit.startOffset <= readingOffset && readingOffset < unit.endOffset).sort((a, b) => b.level - a.level)[0] ?? units.at(-1) ?? wholeSource;

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [nextState, position] = await Promise.all([api.outlineState(material.id), api.readingPosition(material.id)]);
      if (active.current !== material.id) return;
      setState(nextState); setDraft(nextState.units); setReadingOffset(position.offset);
      addedUnits.current.clear(); setNewTitle(''); setNewPassage('');
      outlineCallback.current(nextState.units);
    } catch { if (active.current === material.id) setError(t.metadataError); }
    finally { if (active.current === material.id) setLoading(false); }
  };
  useEffect(() => {
    active.current = material.id;
    void load();
    return () => { active.current = null; };
  }, [material.id]);

  const read = (unit: EditorialUnit, offset = unit.startOffset) => {
    setReader({ unit, offset: Math.max(unit.startOffset, Math.min(offset, Math.max(unit.startOffset, unit.endOffset - 1))) });
    onSelectUnit(unit.id === 'whole-source' ? '' : unit.id);
    onReadingChange(true); setNotice('');
  };
  const savePosition = async (offset: number) => {
    if (saving) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = await api.setReadingPosition(material.id, offset);
      if (active.current !== material.id) return;
      setReadingOffset(saved.offset); setNotice(t.saved);
    } catch { if (active.current === material.id) setError(t.saveError); }
    finally { if (active.current === material.id) setSaving(false); }
  };
  const move = (index: number, direction: -1 | 1) => {
    const next = [...draft];
    const current = next[index]; const adjacent = next[index + direction];
    if (!current || !adjacent) return;
    next[index] = adjacent; next[index + direction] = current;
    setDraft(next);
  };
  const saveOutline = async () => {
    if (!state || outlineBusy || !draft.length) return;
    setOutlineBusy(true); setOutlineError(''); setNotice('');
    const input: OutlineEdit = { expectedRevision: state.revision, units: draft.map((unit) => addedUnits.current.has(unit.id) ? { title: unit.title?.trim() || t.chapter, startOffset: unit.startOffset, endOffset: unit.endOffset } : { id: unit.id, title: unit.title?.trim() || null }) };
    try {
      const next = await api.updateOutline(material.id, input);
      if (active.current !== material.id) return;
      setState(next); setDraft(next.units); onOutlineChange(next.units); setNotice(t.outlineSaved);
      addedUnits.current.clear();
    } catch { if (active.current === material.id) setOutlineError(t.outlineError); }
    finally { if (active.current === material.id) setOutlineBusy(false); }
  };
  const addSection = () => {
    const passage = newPassage.trim();
    const start = material.content.indexOf(passage);
    if (!newTitle.trim() || !passage || start < 0 || material.content.indexOf(passage, start + 1) >= 0) { setOutlineError(t.ambiguous); return; }
    const id = crypto.randomUUID();
    const unit: EditorialUnit = { id, order: draft.length, title: newTitle.trim(), level: 1, startOffset: start, endOffset: start + passage.length, provenance: 'STUDENT', pageNumber: null };
    addedUnits.current.add(id); setDraft((current) => [...current, unit]);
    setNewTitle(''); setNewPassage(''); setOutlineError('');
  };

  return <section className={styles.workspace} aria-label={t.contents}>
    <header className={styles.header}><div><h2>{t.contents}</h2><p>{t.reading}: {loading ? '…' : readingOffset ? savedUnit.title ?? t.chapter : t.none}</p></div><div className={styles.readerActions}><ActionButton variant="primary" disabled={loading} onClick={() => read(savedUnit, readingOffset)}>{t.continue}</ActionButton><ActionButton onClick={() => { setReader(null); onReadingChange(false); onStartQuestions(); }}>{t.questions}</ActionButton></div></header>
    <p className={styles.note}>{t.positionNote}</p>
    {!structured && <p className={styles.note}>{t.noOutline}</p>}
    {error && <div className={styles.issue}><p role="alert">{error}</p><ActionButton size="small" disabled={loading} onClick={() => void load()}>{t.retry}</ActionButton></div>}
    {notice && <p className={styles.note} role="status">{notice}</p>}
    <details className={styles.contents} open={material.materialKind === 'BOOK'}><summary>{t.chapter} · {units.length}</summary><div className={styles.sectionChoices}><ActionButton size="small" aria-pressed={!selectedUnitId} onClick={() => onSelectUnit('')}>{t.all}</ActionButton><ol>{units.map((unit) => <li key={unit.id} style={{ paddingInlineStart: `${Math.min(unit.level, 4) * 10}px` }}><button type="button" className={styles.sectionButton} aria-current={unit.id === selectedUnitId ? 'true' : undefined} onClick={() => onSelectUnit(unit.id === 'whole-source' ? '' : unit.id)}><span>{unit.title ?? t.chapter}</span>{unit.id === selectedUnitId && <small>{t.selected}</small>}{unit.pageNumber !== null && <small>{t.page} {unit.pageNumber}</small>}{unit.provenance === 'STUDENT' && <small>{t.suggested}</small>}</button><ActionButton size="small" onClick={() => read(unit)}>{t.read}</ActionButton></li>)}</ol></div></details>
    {reader && <section className={styles.reader} aria-label={t.passage}>
      <header><h3>{reader.unit.title ?? material.title}</h3><div><ActionButton size="small" onClick={() => { setReader(null); onReadingChange(true); }}>{t.close}</ActionButton><ActionButton size="small" onClick={() => { setReader(null); onReadingChange(false); onStartQuestions(); }}>{t.questions}</ActionButton></div></header>
      {material.sourceType === 'PDF' ? <PdfBookViewer key={`${reader.unit.id}:${reader.offset}`} materialId={material.id} title={material.title} excerpt={material.content.slice(reader.offset, Math.min(reader.unit.endOffset, reader.offset + 500))} sourceOffset={reader.offset} contentLength={material.content.length} outlinePage={reader.unit.pageNumber ?? undefined} /> : <div className={styles.text}>{material.content.slice(reader.offset, Math.min(reader.unit.endOffset, reader.offset + 18000))}</div>}
      {material.sourceType !== 'PDF' && <div className={styles.readerActions}><ActionButton size="small" disabled={reader.offset <= reader.unit.startOffset} onClick={() => setReader({ ...reader, offset: Math.max(reader.unit.startOffset, reader.offset - 18000) })}>{t.before}</ActionButton><ActionButton size="small" disabled={reader.offset + 18000 >= reader.unit.endOffset} onClick={() => setReader({ ...reader, offset: reader.offset + 18000 })}>{t.after}</ActionButton></div>}
      <div className={styles.readerActions}><ActionButton disabled={saving} onClick={() => void savePosition(reader.offset)}>{saving ? t.saving : t.savePosition}</ActionButton><ActionButton disabled={saving} onClick={() => void savePosition(reader.unit.endOffset)}>{t.markRead}</ActionButton></div>
    </section>}
    <details className={styles.editor}><summary>{t.edit}</summary><div><p className={styles.note}>{t.editNote}</p>{state ? <><ol>{draft.map((unit, index) => <li key={unit.id}><label>{t.title}<input maxLength={160} value={unit.title ?? ''} disabled={outlineBusy} onChange={(event) => setDraft((current) => current.map((item) => item.id === unit.id ? { ...item, title: event.target.value } : item))} onInput={(event) => { const val = (event.target as HTMLInputElement).value; setDraft((current) => current.map((item) => item.id === unit.id ? { ...item, title: val } : item)); }} /></label><div className={styles.readerActions}><ActionButton size="small" disabled={outlineBusy || index === 0} onClick={() => move(index, -1)}>{t.earlier}</ActionButton><ActionButton size="small" disabled={outlineBusy || index === draft.length - 1} onClick={() => move(index, 1)}>{t.later}</ActionButton><ActionButton size="small" disabled={outlineBusy || draft.length === 1} onClick={() => setDraft((current) => current.filter((item) => item.id !== unit.id))}>{t.remove}</ActionButton></div></li>)}</ol><fieldset className={styles.newSection} disabled={outlineBusy}><legend>{t.addSection}</legend><p className={styles.note}>{t.addNote}</p><label>{t.title}<input maxLength={160} value={newTitle} onChange={(event) => setNewTitle(event.target.value)} onInput={(event) => setNewTitle((event.target as HTMLInputElement).value)} /></label><label>{t.passageLabel}<textarea rows={4} value={newPassage} onChange={(event) => setNewPassage(event.target.value)} onInput={(event) => setNewPassage((event.target as HTMLTextAreaElement).value)} /></label><ActionButton size="small" disabled={!newTitle.trim() || !newPassage.trim()} onClick={addSection}>{t.addSection}</ActionButton></fieldset>{outlineError && <p role="alert" className={styles.error}>{outlineError}</p>}<div className={styles.readerActions}><ActionButton disabled={outlineBusy} onClick={() => void saveOutline()}>{outlineBusy ? t.saving : t.saveOutline}</ActionButton><ActionButton disabled={outlineBusy || loading} onClick={() => void load()}>{t.reloadOutline}</ActionButton></div></> : <ActionButton disabled={loading} onClick={() => void load()}>{t.reloadOutline}</ActionButton>}</div></details>
  </section>;
}
