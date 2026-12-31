"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";
import { ActionButton } from "../ui/action-button";
import { Icon } from "../ui/icons";
import { useI18n } from "../../lib/localization/i18n";

type Props = {
  materialId: string;
  title: string;
  excerpt: string;
  sourceOffset?: number;
  contentLength: number;
  outlinePage?: number;
  controlledPage?: number;
  zoom?: number;
  onPageChange?: (page: number) => void;
  onPageCountChange?: (pageCount: number) => void;
  hideToolbar?: boolean;
  hideToolbarPagination?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  fullscreenLabel?: string;
  exitFullscreenLabel?: string;
  onBackToCleanText?: () => void;
  backToCleanTextLabel?: string;
  backToCleanTextShort?: string;
};

export function PdfBookViewer({
  materialId,
  title,
  excerpt: _excerpt,
  sourceOffset,
  contentLength,
  outlinePage,
  controlledPage,
  zoom = 1,
  onPageChange,
  onPageCountChange,
  hideToolbar = false,
  hideToolbarPagination = false,
  isFullscreen = false,
  onToggleFullscreen,
  fullscreenLabel = 'Full screen',
  exitFullscreenLabel = 'Exit full screen',
  onBackToCleanText,
  backToCleanTextLabel,
  backToCleanTextShort,
}: Props) {
  const { t } = useI18n();
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(controlledPage ?? outlinePage ?? 1);
  const [status, setStatus] = useState<'loading' | 'searching' | 'ready' | 'unmatched' | 'error'>('loading');
  const [turnSide, setTurnSide] = useState<'left' | 'right' | null>(null);
  const [width, setWidth] = useState(0);
  const bookRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const manuallyNavigated = useRef(false);
  const visiblePage = useRef(controlledPage ?? outlinePage ?? 1);

  const sideOfPage = (left: number, w: number, clientX: number): 'left' | 'right' | null => {
    if (w <= 0) return null;
    const position = (clientX - left) / w;
    return position < 0.28 ? 'left' : position > 0.72 ? 'right' : null;
  };

  const commitPage = (next: number) => {
    if (!pageCount) return;
    const clamped = Math.max(1, Math.min(pageCount, next));
    manuallyNavigated.current = true;
    visiblePage.current = clamped;
    setPage(clamped);
    onPageChange?.(clamped);
  };

  const turnPage = (direction: -1 | 1) => commitPage(page + direction);
  const jumpToPage = (target: number) => commitPage(target);

  useEffect(() => {
    if (controlledPage !== undefined && pageCount > 0) {
      const clamped = Math.max(1, Math.min(pageCount, controlledPage));
      visiblePage.current = clamped;
      setPage(clamped);
    }
  }, [controlledPage, pageCount]);

  useEffect(() => setTurnSide(null), [page, pdf]);

  useEffect(() => {
    const element = sheetRef.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Load the PDF binary once per materialId with full standard_fonts, cmaps, wasm, and iccs
  // so no glyphs, accented characters, or embedded fonts disappear on render.
  useEffect(() => {
    let active = true;
    let pdfDocument: PDFDocumentProxy | undefined;
    let task: { destroy: () => Promise<void> } | undefined;
    manuallyNavigated.current = false;
    setPdf(null);
    setPageCount(0);
    setStatus('loading');
    void (async () => {
      try {
        const response = await fetch(`/api/materials/${encodeURIComponent(materialId)}/file`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`PDF ${response.status}`);
        const expectedBytes = Number(response.headers.get('content-length'));
        const sourceBytes = await response.arrayBuffer();
        if (expectedBytes > 0 && sourceBytes.byteLength !== expectedBytes) throw new Error('Incomplete PDF response');
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
        task = pdfjs.getDocument({
          data: new Uint8Array(sourceBytes),
          cMapUrl: '/pdfjs/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/pdfjs/standard_fonts/',
          wasmUrl: '/pdfjs/wasm/',
          iccUrl: '/pdfjs/iccs/',
          useSystemFonts: true,
        });
        pdfDocument = await (task as ReturnType<typeof pdfjs.getDocument>).promise;
        if (!active || !pdfDocument) return;
        const loadedPageCount = pdfDocument.numPages;
        setPageCount(loadedPageCount);
        onPageCountChange?.(loadedPageCount);
        setPdf(pdfDocument);
        const initial = Math.max(
          1,
          Math.min(
            loadedPageCount,
            controlledPage ?? outlinePage ?? (Math.round(((sourceOffset ?? 0) / Math.max(1, contentLength)) * loadedPageCount) || 1),
          ),
        );
        visiblePage.current = initial;
        setPage(initial);
        setStatus('ready');
      } catch {
        if (active) setStatus('error');
      }
    })();
    return () => { active = false; void task?.destroy(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [materialId]);

  useEffect(() => {
    if (!pdf || !width || !canvasRef.current || !textLayerRef.current) return;
    let active = true;
    let rendering: { cancel: () => void } | undefined;
    let textLayer: { cancel: () => void } | undefined;
    void (async () => {
      try {
        const pdfPage = await pdf.getPage(page);
        if (!active) return;
        const natural = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: width / natural.width });
        const canvas = canvasRef.current!;
        const textContainer = textLayerRef.current!;
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * pixelRatio);
        canvas.height = Math.floor(viewport.height * pixelRatio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        textContainer.style.width = `${viewport.width}px`;
        textContainer.style.height = `${viewport.height}px`;
        textContainer.style.setProperty('--total-scale-factor', String(viewport.scale));
        textContainer.replaceChildren();
        const context = canvas.getContext('2d');
        if (!context) return;
        const paperColor = getComputedStyle(document.documentElement).getPropertyValue('--pdf-paper').trim();
        if (paperColor) {
          context.save();
          context.fillStyle = paperColor;
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.restore();
        }
        const { AnnotationMode, TextLayer } = await import('pdfjs-dist');
        if (!active) return;
        rendering = pdfPage.render({
          canvas,
          canvasContext: context,
          viewport,
          annotationMode: AnnotationMode.DISABLE,
          transform: [pixelRatio, 0, 0, pixelRatio, 0, 0],
          ...(paperColor ? { background: paperColor } : {}),
        });
        await (rendering as ReturnType<typeof pdfPage.render>).promise;
        if (!active) return;
        const layer = new TextLayer({
          textContentSource: pdfPage.streamTextContent(),
          container: textContainer,
          viewport,
        });
        textLayer = layer;
        await layer.render();
      } catch (error) {
        if (active && !(error instanceof Error && error.name === 'RenderingCancelledException')) setStatus('error');
      }
    })();
    return () => { active = false; rendering?.cancel(); textLayer?.cancel(); };
  }, [pdf, page, width]);

  return <section className="pdf-book" ref={bookRef} aria-label={title}>
    {!isFullscreen && !hideToolbar && (
      <div className="pdf-book-toolbar">
        <div className="pdf-book-toolbar-left">
          {onBackToCleanText && (
            <ActionButton
              type="button"
              variant="primary"
              size="small"
              className="pdf-book-back"
              aria-label={backToCleanTextLabel ?? 'Back to clean text'}
              title={backToCleanTextLabel ?? 'Back to clean text'}
              onClick={onBackToCleanText}
            >
              <Icon name="arrowLeft" />
              <span>{backToCleanTextShort ?? 'Text'}</span>
            </ActionButton>
          )}
          <strong>{title}</strong>
          <a
            className="app-button ghost small pdf-book-external"
            href={`/api/materials/${encodeURIComponent(materialId)}/file`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('openOriginalPdf')}
            title={t('openOriginalPdf')}
          >
            <Icon name="external" />
          </a>
        </div>
        {onToggleFullscreen && (
          <div className="pdf-book-controls">
            <ActionButton
              variant="secondary"
              size="small"
              className="pdf-book-page-button"
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? exitFullscreenLabel : fullscreenLabel}
              title={isFullscreen ? exitFullscreenLabel : fullscreenLabel}
              onClick={onToggleFullscreen}
            >
              <Icon name={isFullscreen ? 'exitFullscreen' : 'fullscreen'} />
            </ActionButton>
          </div>
        )}
        {!hideToolbarPagination && (
          <div className="pdf-book-controls">
            <div className="pdf-book-control-group">
              <ActionButton variant="secondary" size="small" className="pdf-book-page-button first" onClick={() => jumpToPage(1)} disabled={!pageCount || page <= 1} aria-label={t('firstPage')} title={t('firstPage')}><span aria-hidden="true">«</span></ActionButton>
              <ActionButton variant="secondary" size="small" className="pdf-book-page-button previous" onClick={() => turnPage(-1)} disabled={!pageCount || page <= 1} aria-label={t('previousPage')} title={t('previousPage')}><Icon name="chevron" /></ActionButton>
            </div>
            <span className="pdf-book-pagination" aria-live="polite" aria-label={`${t('sourcePage')} ${page}${pageCount ? ` / ${pageCount}` : ''}`}>{page}{pageCount ? ` / ${pageCount}` : ''}</span>
            <div className="pdf-book-control-group">
              <ActionButton variant="secondary" size="small" className="pdf-book-page-button" onClick={() => turnPage(1)} disabled={!pageCount || page >= pageCount} aria-label={t('nextPage')} title={t('nextPage')}><Icon name="chevron" /></ActionButton>
              <ActionButton variant="secondary" size="small" className="pdf-book-page-button last" onClick={() => jumpToPage(pageCount)} disabled={!pageCount || page >= pageCount} aria-label={t('lastPage')} title={t('lastPage')}><span aria-hidden="true">»</span></ActionButton>
            </div>
          </div>
        )}
      </div>
    )}
    {status === 'loading' && <p className="pdf-book-status" role="status">{t('loadingPdf')}</p>}
    {status === 'searching' && <p className="pdf-book-status" role="status">{t('findingPassage')}</p>}
    {status === 'unmatched' && <p className="pdf-book-status" role="status">{t('passageNotLocated')}</p>}
    {status === 'error' && <p className="pdf-book-status" role="alert">{t('pdfUnavailable')}</p>}
    <div className="pdf-book-stage">
      <div
        className={`pdf-book-sheet${turnSide ? ` turn-${turnSide}` : ''}`}
        ref={sheetRef}
        style={zoom !== 1 ? { width: `${Math.round(zoom * 100)}%` } : undefined}
        role="group"
        tabIndex={pageCount ? 0 : -1}
        aria-label={`${t('sourcePage')} ${page}`}
        title={turnSide === 'left' ? t('previousPage') : turnSide === 'right' ? t('nextPage') : undefined}
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          const side = pageCount ? sideOfPage(bounds.left, bounds.width, event.clientX) : null;
          const available = (side === 'left' && page > 1) || (side === 'right' && page < pageCount) ? side : null;
          setTurnSide(available);
        }}
        onPointerLeave={() => setTurnSide(null)}
        onClick={(event) => {
          if (!pageCount) return;
          if (typeof window !== 'undefined' && window.getSelection()?.toString().trim()) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const side = sideOfPage(bounds.left, bounds.width, event.clientX);
          if (side === 'left' && page > 1) turnPage(-1);
          if (side === 'right' && page < pageCount) turnPage(1);
        }}
        onKeyDown={(event) => {
          if (!pageCount) return;
          if (event.key === 'ArrowLeft' && page > 1) { event.preventDefault(); turnPage(-1); }
          if (event.key === 'ArrowRight' && page < pageCount) { event.preventDefault(); turnPage(1); }
        }}
      >
        <canvas ref={canvasRef} aria-label={`${t('sourcePage')} ${page}`} />
        <div className="textLayer" ref={textLayerRef} />
      </div>
    </div>
  </section>;
}
