import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { useI18n, useLink } from "../../components/context";
import { Button, Skeleton, TextField } from "../../components/ui";
import type { MessageKey } from "../../locales/en";
import { COVER_MAX, COVER_TYPES, LANGS, PDF_MAX, coverUrl, deleteBook, loadBook, pdfLink, removeEdition, saveBook, listNames, type AdminBook, type BookInput, type Lang, type Progress } from "../../services/admin";
import { shrinkImage } from "../../services/image";
import { countPages } from "../../services/pdf";

export function BookEditor() {
  const { id } = useParams();
  const { t } = useI18n();
  const Link = useLink();
  const [book, setBook] = useState<AdminBook | null>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState<MessageKey>();

  const load = useCallback(async (keepForm = false) => {
    setFailed(false);
    if (!id) return setBook(null);
    try { setBook(await loadBook(id)); if (!keepForm) setVersion((v) => v + 1); } catch { setFailed(true); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto max-w-xl">
      <Link href="/admin" className="inline-flex min-h-11 items-center gap-2 font-medium text-green"><ArrowLeft size={18} aria-hidden />{t("admin.title")}</Link>
      <h1 className="mb-4 text-3xl font-bold">{t(id ? "admin.edit" : "admin.add")}</h1>
      {notice && <p role="status" className="mb-4">{t(notice)}</p>}
      {failed ? <><p role="alert" className="mb-3 text-red-700">{t("common.error")}</p><Button onClick={() => void load()}>{t("common.retry")}</Button></>
        : book === undefined || (id && book?.id !== id) ? <Skeleton className="h-40 w-full" />
        : <BookForm key={`${book?.id ?? "new"}-${version}`} book={book} reload={load} setNotice={setNotice} />}
    </div>
  );
}

const separator = (table: "authors" | "categories") => (table === "authors" ? ";" : ",");
const names = (value: string, table: "authors" | "categories") => value.split(separator(table)).map((s) => s.trim()).filter(Boolean);
const fileClass = "block min-h-11 w-full rounded-lg border border-dashed border-control bg-paper p-2";

function Section({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-card bg-surface p-4 shadow-card">
      <h2 className="flex items-center gap-3 text-lg font-semibold">
        <span aria-hidden className="grid size-7 place-items-center rounded-full bg-green font-sans text-sm text-white">{step}</span>{title}
      </h2>
      {children}
    </section>
  );
}

/** Tap an existing name to add or remove it from the comma-separated field. */
function Picker({ table, value, onChange }: { table: "authors" | "categories"; value: string; onChange: (v: string) => void }) {
  const [options, setOptions] = useState<string[]>([]);
  useEffect(() => { listNames(table).then(setOptions).catch(() => {}); }, [table]);
  const chosen = names(value, table);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = chosen.includes(o);
        return (
          <button key={o} type="button" aria-pressed={on} onClick={() => onChange((on ? chosen.filter((c) => c !== o) : [...chosen, o]).join(`${separator(table)} `))}
            className="min-h-11 rounded-full border border-line px-4 text-sm aria-pressed:border-green aria-pressed:bg-green aria-pressed:text-white">{o}</button>
        );
      })}
    </div>
  );
}

function BookForm({ book, reload, setNotice }: { book: AdminBook | null; reload: (keepForm?: boolean) => Promise<void>; setNotice: (k?: MessageKey) => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ key: MessageKey; detail?: string }>();
  const [progress, setProgress] = useState<Progress>();
  const [preview, setPreview] = useState<string>();
  // Closing the page mid-upload would leave stray files behind.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [busy]);
  const [values, setValues] = useState({
    title: book?.title ?? "", description: book?.description ?? "", year: book?.publication_year?.toString() ?? "",
    authors: book?.authors.join("; ") ?? "", categories: book?.categories.join(", ") ?? "",
    featured: book?.featured ?? false, published: book?.status === "published",
  });
  const [cover, setCover] = useState<File | null>(null);
  const [editions, setEditions] = useState(() => Object.fromEntries(LANGS.map((lang) => {
    const e = book?.editions.find((x) => x.language === lang);
    return [lang, { id: e?.id, file: null as File | null, pages: e?.page_count.toString() ?? "", license: e?.license ?? "", holder: e?.copyright_holder ?? "" }];
  })) as Record<Lang, { id?: string; file: File | null; pages: string; license: string; holder: string }>);
  const set = (patch: Partial<typeof values>) => setValues((v) => ({ ...v, ...patch }));
  const setEdition = (lang: Lang, patch: Partial<(typeof editions)[Lang]>) => setEditions((v) => ({ ...v, [lang]: { ...v[lang], ...patch } }));

  const fail = (e: unknown) => {
    const message = (e as { message?: string })?.message ?? "";
    if (/network|failed to fetch|load failed/i.test(message)) setError({ key: "admin.errNetwork" });
    else if (/row-level security|jwt|unauthorized/i.test(message)) setError({ key: "admin.errSession" });
    else if (/exceeded|too large/i.test(message)) setError({ key: "admin.errFile" });
    else setError({ key: "common.error", detail: message });
  };
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(undefined); setNotice(undefined);
    try { await action(); } catch (e) { fail(e); } finally { setBusy(false); setProgress(undefined); }
  }

  function openPdf(editionId: string) {
    // The tab must be opened during the tap, otherwise the browser blocks it.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    void run(async () => {
      try {
        const url = await pdfLink(editionId);
        if (tab) tab.location.href = url; else location.assign(url);
      } catch (e) { tab?.close(); throw e; }
    });
  }

  async function pickPdf(lang: Lang, file: File | null) {
    setEdition(lang, { file });
    if (!file) return;
    if (!values.title) set({ title: file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim() });
    try { setEdition(lang, { pages: String(await countPages(file)) }); } catch { /* unreadable PDF: the number can be typed */ }
  }
  async function pickCover(picked: File | null) {
    let file = picked;
    setError(undefined);
    if (picked) try { file = await shrinkImage(picked); } catch { setError({ key: "admin.errFile" }); file = null; }
    setCover(file);
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return file ? URL.createObjectURL(file) : undefined; });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const input: BookInput = {
      title: values.title.trim(), description: values.description.trim(), publication_year: values.year ? Number(values.year) : null,
      status: values.published ? "published" : "draft", featured: values.featured,
      authors: names(values.authors, "authors"), categories: names(values.categories, "categories"), cover, editions: {},
    };
    if (cover && (!COVER_TYPES.includes(cover.type) || cover.size > COVER_MAX)) return setError({ key: "admin.errFile" });
    for (const lang of LANGS) {
      const x = editions[lang];
      if (!x.id && !x.file) continue;
      if (x.file && (!x.file.name.toLowerCase().endsWith(".pdf") || x.file.size === 0 || x.file.size > PDF_MAX)) return setError({ key: "admin.errFile" });
      if (!(Number(x.pages) > 0) || !x.license.trim()) return setError({ key: "admin.errEdition" });
      input.editions[lang] = { file: x.file, page_count: Number(x.pages), license: x.license.trim(), copyright_holder: x.holder.trim() };
    }
    if (values.published && !Object.keys(input.editions).length) return setError({ key: "admin.errNoPdf" });
    void run(async () => {
      const { id, clean } = await saveBook(book, input, setProgress);
      setNotice(clean ? "profile.saved" : "admin.errCleanup");
      if (book) await reload(); else navigate(`/admin/books/${id}`, { replace: true });
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <Section step={1} title={t("admin.files")}>
          {LANGS.map((lang) => {
            const x = editions[lang];
            const needed = !!(x.id || x.file);
            return (
              <div key={lang} className="space-y-3 rounded-lg border border-line p-3">
                <h3 className="flex items-center gap-2 font-semibold">{t(lang === "en" ? "admin.pdfEn" : "admin.pdfRu")}{needed && <CheckCircle2 size={18} aria-hidden className="text-green" />}</h3>
                <div>
                  <label htmlFor={`pdf-${lang}`} className="mb-1 block text-sm font-medium">{t("admin.pdf")}</label>
                  <input id={`pdf-${lang}`} type="file" accept="application/pdf" onChange={(e) => void pickPdf(lang, e.target.files?.[0] ?? null)} className={fileClass} />
                  {x.file && <p className="mt-1 text-sm text-muted">{(x.file.size / 1048576).toFixed(1)} MB</p>}
                </div>
                {needed && (
                  <>
                    <TextField id={`pages-${lang}`} label={t("admin.pages")} type="number" min={1} required value={x.pages} onChange={(e) => setEdition(lang, { pages: e.target.value })} />
                    <TextField id={`license-${lang}`} label={t("admin.license")} required list="licenses" value={x.license} onChange={(e) => setEdition(lang, { license: e.target.value })} />
                    <TextField id={`holder-${lang}`} label={t("admin.holder")} value={x.holder} onChange={(e) => setEdition(lang, { holder: e.target.value })} />
                  </>
                )}
              {x.id && book && (
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={() => openPdf(x.id!)}>{t("admin.openPdf")}</Button>
                  <Button variant="secondary" onClick={() => {
                    if (!confirm(t("admin.confirmRemovePdf"))) return;
                    void run(async () => {
                      const clean = await removeEdition(book.id, x.id!);
                      if (!clean) setNotice("admin.errCleanup");
                      // Only this file's fields change; everything else being typed stays.
                      setEdition(lang, { id: undefined, file: null, pages: "", license: "", holder: "" });
                      if (!LANGS.some((l) => l !== lang && editions[l].id)) set({ published: false });
                      await reload(true);
                    });
                  }}>{t("admin.removePdf")}</Button>
                </div>
              )}
              </div>
            );
          })}
          <datalist id="licenses"><option value="Public domain" /><option value="CC BY 4.0" /><option value="CC BY-SA 4.0" /></datalist>
        </Section>

        <Section step={2} title={t("admin.about")}>
          <TextField id="title" label={t("admin.bookTitle")} required maxLength={300} pattern=".*\S.*" value={values.title} onChange={(e) => set({ title: e.target.value })} />
          <TextField id="authors" label={t("admin.authorsHint")} value={values.authors} onChange={(e) => set({ authors: e.target.value })} />
          <Picker table="authors" value={values.authors} onChange={(authors) => set({ authors })} />
          <TextField id="categories" label={t("admin.categoriesHint")} value={values.categories} onChange={(e) => set({ categories: e.target.value })} />
          <Picker table="categories" value={values.categories} onChange={(categories) => set({ categories })} />
          <div>
            <label htmlFor="description" className="mb-1 block text-sm font-medium">{t("admin.description")}</label>
            <textarea id="description" rows={4} value={values.description} onChange={(e) => set({ description: e.target.value })} className="w-full rounded-lg border border-control bg-surface p-3" />
          </div>
          <TextField id="year" label={t("admin.year")} type="number" min={0} max={2100} value={values.year} onChange={(e) => set({ year: e.target.value })} />
        </Section>

        <Section step={3} title={t("admin.coverTitle")}>
          {(preview || book?.cover_path) && <img src={preview ?? coverUrl(book!.cover_path!)} alt="" className="mx-auto aspect-[2/3] w-36 rounded-lg object-cover shadow-card" />}
          <label htmlFor="cover" className="block text-sm font-medium">{t("admin.cover")}</label>
          <input id="cover" type="file" accept="image/*" onChange={(e) => void pickCover(e.target.files?.[0] ?? null)} className={fileClass} />
        </Section>

        <Section step={4} title={t("admin.publishTitle")}>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={values.featured} onChange={(e) => set({ featured: e.target.checked })} />{t("admin.featured")}</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={values.published} onChange={(e) => set({ published: e.target.checked })} />{t("admin.publish")}</label>
        </Section>
        {progress && (
          <div role="status" className="rounded-card bg-surface p-4 shadow-card">
            <p className="break-all text-sm">{t("admin.uploading")} {progress.name}</p>
            <progress aria-label={t("admin.uploading")} className="h-3 w-full accent-green" />
          </div>
        )}
        {error && <p role="alert" className="text-red-700">{t(error.key)}{error.detail ? ` (${error.detail})` : ""}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit">{t(busy ? "admin.saving" : "profile.save")}</Button>
          {book && <Button variant="secondary" onClick={() => {
            if (!confirm(t("admin.confirmDelete"))) return;
            void run(async () => {
              const clean = await deleteBook(book);
              if (!clean) alert(t("admin.errCleanup"));
              navigate("/admin", { replace: true });
            });
          }}>{t("admin.delete")}</Button>}
        </div>
      </fieldset>
    </form>
  );
}
