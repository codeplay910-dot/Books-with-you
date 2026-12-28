import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { useI18n } from "../../components/context";
import { Button, Skeleton, TextField } from "../../components/ui";
import type { MessageKey } from "../../locales/en";
import { COVER_MAX, COVER_TYPES, LANGS, PDF_MAX, coverUrl, deleteBook, loadBook, pdfLink, removeEdition, saveBook, type AdminBook, type BookInput, type Lang } from "../../services/admin";

export function BookEditor() {
  const { id } = useParams();
  const { t } = useI18n();
  const [book, setBook] = useState<AdminBook | null>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState<MessageKey>();

  const load = useCallback(async () => {
    setFailed(false);
    if (!id) return setBook(null);
    try { setBook(await loadBook(id)); setVersion((v) => v + 1); } catch { setFailed(true); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-3xl font-bold">{t(id ? "admin.edit" : "admin.add")}</h1>
      {notice && <p role="status" className="mb-4">{t(notice)}</p>}
      {failed ? <p role="alert" className="text-red-700">{t("common.error")}</p>
        : book === undefined || (id && book?.id !== id) ? <Skeleton className="h-40 w-full" />
        : <BookForm key={`${book?.id ?? "new"}-${version}`} book={book} reload={load} setNotice={setNotice} />}
    </div>
  );
}

const names = (value: string) => value.split(",").map((s) => s.trim()).filter(Boolean);
const fileClass = "block min-h-11 w-full rounded-lg border border-control bg-surface p-2";

function BookForm({ book, reload, setNotice }: { book: AdminBook | null; reload: () => Promise<void>; setNotice: (k?: MessageKey) => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ key: MessageKey; detail?: string }>();
  const [values, setValues] = useState({
    title: book?.title ?? "", description: book?.description ?? "", year: book?.publication_year?.toString() ?? "",
    authors: book?.authors.join(", ") ?? "", categories: book?.categories.join(", ") ?? "",
    featured: book?.featured ?? false, published: book?.status === "published",
  });
  const [cover, setCover] = useState<File | null>(null);
  const [editions, setEditions] = useState(() => Object.fromEntries(LANGS.map((lang) => {
    const e = book?.editions.find((x) => x.language === lang);
    return [lang, { id: e?.id, file: null as File | null, pages: e?.page_count.toString() ?? "", license: e?.license ?? "", holder: e?.copyright_holder ?? "" }];
  })) as Record<Lang, { id?: string; file: File | null; pages: string; license: string; holder: string }>);
  const set = (patch: Partial<typeof values>) => setValues((v) => ({ ...v, ...patch }));
  const setEdition = (lang: Lang, patch: Partial<(typeof editions)[Lang]>) => setEditions((v) => ({ ...v, [lang]: { ...v[lang], ...patch } }));

  const fail = (e: unknown) => setError({ key: "common.error", detail: (e as { message?: string })?.message });
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(undefined); setNotice(undefined);
    try { await action(); } catch (e) { fail(e); } finally { setBusy(false); }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const input: BookInput = {
      title: values.title.trim(), description: values.description.trim(), publication_year: values.year ? Number(values.year) : null,
      status: values.published ? "published" : "draft", featured: values.featured,
      authors: names(values.authors), categories: names(values.categories), cover, editions: {},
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
      const { id, clean } = await saveBook(book, input);
      setNotice(clean ? "profile.saved" : "admin.errCleanup");
      if (book) await reload(); else navigate(`/admin/books/${id}`, { replace: true });
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <TextField id="title" label={t("admin.bookTitle")} required maxLength={300} pattern=".*\S.*" value={values.title} onChange={(e) => set({ title: e.target.value })} />
        <TextField id="authors" label={t("admin.authorsHint")} value={values.authors} onChange={(e) => set({ authors: e.target.value })} />
        <TextField id="categories" label={t("admin.categoriesHint")} value={values.categories} onChange={(e) => set({ categories: e.target.value })} />
        <div>
          <label htmlFor="description" className="mb-1 block text-sm font-medium">{t("admin.description")}</label>
          <textarea id="description" rows={5} value={values.description} onChange={(e) => set({ description: e.target.value })} className="w-full rounded-lg border border-control bg-surface p-3" />
        </div>
        <TextField id="year" label={t("admin.year")} type="number" min={0} max={2100} value={values.year} onChange={(e) => set({ year: e.target.value })} />
        <div>
          <label htmlFor="cover" className="mb-1 block text-sm font-medium">{t("admin.cover")}</label>
          {book?.cover_path && <img src={coverUrl(book.cover_path)} alt="" className="mb-2 h-40 w-auto rounded" />}
          <input id="cover" type="file" accept={COVER_TYPES.join(",")} onChange={(e) => setCover(e.target.files?.[0] ?? null)} className={fileClass} />
        </div>

        {LANGS.map((lang) => {
          const x = editions[lang];
          const needed = !!(x.id || x.file);
          return (
            <section key={lang} className="space-y-3 rounded-card border border-line p-4">
              <h2 className="text-lg font-semibold">{t(lang === "en" ? "admin.pdfEn" : "admin.pdfRu")}</h2>
              <div>
                <label htmlFor={`pdf-${lang}`} className="mb-1 block text-sm font-medium">{t("admin.pdf")}</label>
                <input id={`pdf-${lang}`} type="file" accept="application/pdf" onChange={(e) => setEdition(lang, { file: e.target.files?.[0] ?? null })} className={fileClass} />
              </div>
              <TextField id={`pages-${lang}`} label={t("admin.pages")} type="number" min={1} required={needed} value={x.pages} onChange={(e) => setEdition(lang, { pages: e.target.value })} />
              <TextField id={`license-${lang}`} label={t("admin.license")} required={needed} value={x.license} onChange={(e) => setEdition(lang, { license: e.target.value })} />
              <TextField id={`holder-${lang}`} label={t("admin.holder")} value={x.holder} onChange={(e) => setEdition(lang, { holder: e.target.value })} />
              {x.id && book && (
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={() => void run(async () => location.assign(await pdfLink(x.id!)))}>{t("admin.openPdf")}</Button>
                  <Button variant="secondary" onClick={() => {
                    if (!confirm(t("admin.confirmRemovePdf"))) return;
                    void run(async () => {
                      const clean = await removeEdition(book.id, x.id!);
                      if (!clean) setNotice("admin.errCleanup");
                      await reload();
                    });
                  }}>{t("admin.removePdf")}</Button>
                </div>
              )}
            </section>
          );
        })}

        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={values.featured} onChange={(e) => set({ featured: e.target.checked })} />{t("admin.featured")}</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={values.published} onChange={(e) => set({ published: e.target.checked })} />{t("admin.publish")}</label>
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
