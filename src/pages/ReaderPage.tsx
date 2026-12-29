import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { useParams } from "react-router";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useI18n, useLink } from "../components/context";
import { Button, buttonClass, EmptyState, Skeleton } from "../components/ui";
import { useAuth } from "../features/auth/AuthProvider";
import { bookFileUrl, loadBooks } from "../services/library";
import { openPdf } from "../services/pdf";
import { loadPositions, savePosition } from "../services/reading";
import { markToday, startReading } from "../services/shelves";

export function ReaderPage() {
  const { slug, editionId } = useParams();
  const { t } = useI18n();
  const Link = useLink();
  const { status, account } = useAuth();
  const canRead = !!account && account.accepted && !account.blocked;
  const userId = account?.profile.id;
  const [doc, setDoc] = useState<{ pdf: PDFDocumentProxy; bookId: string; title: string }>();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [percent, setPercent] = useState(0);
  const [failed, setFailed] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canRead) return;
    let live = true;
    let close = () => {};
    const stop = new AbortController();
    setDoc(undefined); setFailed(false); setPercent(0);
    (async () => {
      const [book] = await loadBooks(slug);
      if (!book?.editions.some((e) => e.id === editionId)) throw new Error("not found");
      const [url, positions] = await Promise.all([bookFileUrl(editionId!, false), loadPositions(userId!)]);
      if (!live) return;
      const opened = await openPdf(url, (p) => live && setPercent(p), stop.signal);
      close = opened.close;
      if (!live) return close();
      const last = positions.find((p) => p.edition_id === editionId)?.last_read_page ?? 1;
      setPage(Math.min(last, opened.pdf.numPages));
      setDoc({ pdf: opened.pdf, bookId: book.id, title: book.title });
      // Extras: reading must work even if these fail.
      void startReading(userId!, book.id).catch(() => {});
      void markToday(userId!).catch(() => {});
    })().catch(() => live && setFailed(true));
    return () => { live = false; stop.abort(); close(); };
  }, [canRead, slug, editionId, userId, attempt]);

  useEffect(() => {
    if (!doc || !canvas.current || !box.current) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<unknown> } | undefined;
    (async () => {
      const p = await doc.pdf.getPage(page);
      if (cancelled) return;
      const scale = (box.current!.clientWidth / p.getViewport({ scale: 1 }).width) * zoom;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const viewport = p.getViewport({ scale: scale * ratio });
      const c = canvas.current!;
      c.width = viewport.width; c.height = viewport.height;
      c.style.width = `${viewport.width / ratio}px`;
      task = p.render({ canvas: c, viewport });
      await task.promise;
    })().catch((e) => !cancelled && e?.name !== "RenderingCancelledException" && setFailed(true));
    return () => { cancelled = true; task?.cancel(); };
  }, [doc, page, zoom]);

  useEffect(() => {
    if (!doc) return;
    const timer = setTimeout(() => {
      savePosition(userId!, { edition_id: editionId!, book_id: doc.bookId, last_read_page: page, total_pages: doc.pdf.numPages })
        .then(() => setNotSaved(false), () => setNotSaved(true));
    }, 800);
    return () => clearTimeout(timer);
  }, [doc, page, userId, editionId]);

  if (status === "loading") return <Skeleton className="h-64 w-full" />;
  if (!canRead) return <EmptyState message={t("auth.intro")} action={<Link href="/account" className={buttonClass.primary}>{t("nav.account")}</Link>} />;

  const turn = (to: number) => { setPage(Math.min(Math.max(to, 1), doc!.pdf.numPages)); box.current?.scrollIntoView(); };

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <Link href={`/books/${slug}`} className="inline-flex min-h-11 items-center gap-2 font-medium text-green"><ArrowLeft size={18} aria-hidden />{t("reader.back")}</Link>
      {failed ? <EmptyState message={t("common.error")} action={<Button onClick={() => setAttempt((n) => n + 1)}>{t("common.retry")}</Button>} />
        : !doc ? (
          <div role="status" className="space-y-2 rounded-card bg-surface p-6 text-center shadow-card">
            <p>{t("reader.loading")} {percent > 0 && `${percent}%`}</p>
            <progress max={100} value={percent || undefined} className="h-3 w-full accent-green" />
          </div>
        ) : <h1 className="text-xl font-bold">{doc.title}</h1>}
      {notSaved && <p role="alert" className="text-sm text-red-700">{t("reader.notSaved")}</p>}
      <div ref={box} className={doc && !failed ? "overflow-auto rounded-lg bg-surface shadow-card" : "hidden"}>
        <canvas ref={canvas} className="night-page block" />
      </div>
      {doc && !failed && (
        <div className="sticky bottom-16 md:bottom-0 flex items-center justify-between gap-1 rounded-card border border-line bg-surface p-2 shadow-card">
          <Button variant="secondary" aria-label={t("reader.prev")} disabled={page <= 1} onClick={() => turn(page - 1)}><ChevronLeft aria-hidden /></Button>
          <button type="button" aria-label={t("reader.smaller")} disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)} className="grid size-11 place-items-center disabled:opacity-40"><ZoomOut aria-hidden /></button>
          <form className="flex items-center gap-1 text-sm" onSubmit={(e) => { e.preventDefault(); const n = Number(new FormData(e.currentTarget).get("page")); if (n) turn(n); }}>
            <input key={page} name="page" type="number" min={1} max={doc.pdf.numPages} defaultValue={page} aria-label={t("reader.page")} className="min-h-11 w-16 rounded-lg border border-control text-center" />
            <span>/ {doc.pdf.numPages}</span>
          </form>
          <button type="button" aria-label={t("reader.bigger")} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)} className="grid size-11 place-items-center disabled:opacity-40"><ZoomIn aria-hidden /></button>
          <Button variant="secondary" aria-label={t("reader.next")} disabled={page >= doc.pdf.numPages} onClick={() => turn(page + 1)}><ChevronRight aria-hidden /></Button>
        </div>
      )}
    </div>
  );
}
