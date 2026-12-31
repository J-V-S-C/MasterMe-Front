import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';

const legacyKey = (materialId: string) => `masterme:hidden-concepts:${materialId}`;
const snapshotKey = (materialId: string) => `masterme:concept-visibility:${materialId}`;
const changeEvent = 'masterme:hidden-concepts-changed';
const confirmedIds = new Map<string, string[]>();
const loadVersions = new Map<string, number>();
const pendingLoads = new Map<string, Promise<string[]>>();

function legacyHiddenIds(materialId: string): string[] {
  if (!materialId || typeof window === 'undefined') return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(legacyKey(materialId)) ?? '[]');
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string'))] : [];
  } catch { return []; }
}

function publish(materialId: string, ids: string[]) {
  confirmedIds.set(materialId, ids);
  try { window.localStorage.setItem(snapshotKey(materialId), JSON.stringify(ids)); } catch { /* The server remains authoritative when browser storage is unavailable. */ }
  window.dispatchEvent(new window.Event(changeEvent));
}

export function getHiddenConceptIds(materialId: string): string[] {
  return confirmedIds.get(materialId) ?? [];
}

export function loadConceptVisibility(materialId: string, force = false): Promise<string[]> {
  const pending = pendingLoads.get(materialId);
  if (!force && pending) return pending;
  const version = (loadVersions.get(materialId) ?? 0) + 1;
  loadVersions.set(materialId, version);
  const request = api.conceptVisibility(materialId).then(({ hiddenConceptIds }) => {
    if (loadVersions.get(materialId) !== version) return getHiddenConceptIds(materialId);
    publish(materialId, hiddenConceptIds);
    return hiddenConceptIds;
  }).finally(() => { if (pendingLoads.get(materialId) === request) pendingLoads.delete(materialId); });
  pendingLoads.set(materialId, request);
  return request;
}

export async function setConceptHidden(materialId: string, conceptId: string, hidden: boolean): Promise<void> {
  await api.setConceptVisibility(conceptId, hidden);
  await loadConceptVisibility(materialId, true);
}

export function useConceptVisibility(materialId: string) {
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [legacyIds, setLegacyIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const currentMaterial = useRef(materialId);
  currentMaterial.current = materialId;
  const reload = useCallback(async () => {
    if (!materialId) return;
    setLoading(true); setError(false);
    try {
      const ids = await loadConceptVisibility(materialId);
      if (currentMaterial.current !== materialId) return;
      setHiddenIds(ids);
      const remainingLegacy = legacyHiddenIds(materialId).filter((id) => !ids.includes(id));
      setLegacyIds(remainingLegacy);
      if (!remainingLegacy.length) {
        try { window.localStorage.removeItem(legacyKey(materialId)); } catch { /* No unsaved preference remains to import. */ }
      }
    } catch { if (currentMaterial.current === materialId) setError(true); }
    finally { if (currentMaterial.current === materialId) setLoading(false); }
  }, [materialId]);
  useEffect(() => {
    currentMaterial.current = materialId;
    setHiddenIds([]); setLegacyIds([]);
    if (!materialId) return;
    let active = true;
    void reload();
    const refreshConfirmed = () => { if (active) setHiddenIds(getHiddenConceptIds(materialId)); };
    const refreshFromServer = (event: StorageEvent) => { if (event.key === snapshotKey(materialId) || event.key === null) void reload(); };
    window.addEventListener(changeEvent, refreshConfirmed);
    window.addEventListener('storage', refreshFromServer);
    return () => {
      active = false;
      if (currentMaterial.current === materialId) currentMaterial.current = '';
      window.removeEventListener(changeEvent, refreshConfirmed); window.removeEventListener('storage', refreshFromServer);
    };
  }, [materialId, reload]);
  const changeVisibility = async (conceptId: string, hidden: boolean) => {
    if (!materialId || saving) return false;
    setSaving(true); setError(false);
    try {
      await setConceptHidden(materialId, conceptId, hidden);
      return currentMaterial.current === materialId;
    } catch { if (currentMaterial.current === materialId) setError(true); return false; }
    finally { if (currentMaterial.current === materialId) setSaving(false); }
  };
  const importLegacy = async () => {
    if (!materialId || saving || !legacyIds.length) return;
    setSaving(true); setError(false);
    try {
      for (const id of legacyIds) await api.setConceptVisibility(id, true);
      await loadConceptVisibility(materialId, true);
      try { window.localStorage.removeItem(legacyKey(materialId)); } catch { /* Confirmed preferences are already stored by the server. */ }
      if (currentMaterial.current === materialId) setLegacyIds([]);
    } catch {
      try { await loadConceptVisibility(materialId); } catch { /* Preserve the last confirmed preferences and the import option. */ }
      if (currentMaterial.current === materialId) setError(true);
    } finally { if (currentMaterial.current === materialId) setSaving(false); }
  };
  return { hiddenIds, legacyIds, loading, saving, error, reload, changeVisibility, importLegacy };
}
