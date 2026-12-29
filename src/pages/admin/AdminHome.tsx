import { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, ChevronRight, Plus, Tags, Users, PenLine } from "lucide-react";
import { useI18n, useLink } from "../../components/context";
import { buttonClass, EmptyState, Skeleton, TextField } from "../../components/ui";
import { coverUrl, listBooks, loadCounts } from "../../services/admin";

export function AdminHome() {
  const { t } = useI18n();
  const Link = useLink();
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof loadCounts>>>();
  const [books, setBooks] = useState<Awaited<ReturnType<typeof listBooks>>>();
  const [search, setSearch] = useState("");
  const [error, setError] = useState(false);
  const [status, setStatus] = useState<"" | "published" | "draft">("");

  useEffect(() => { loadCounts().then(setCounts).catch(() => setError(true)); }, []);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => listBooks(search, status).then((b) => live && setBooks(b)).catch(() => live && setError(true)), 250);
    return () => { live = false; clearTimeout(timer); };
  }, [search, status]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold">{t("admin.title")}</h1>
      {error && <p role="alert" className="text-red-700">{t("common.error")}</p>}
      <Link href="/admin/books/new" className={`${buttonClass.primary} min-h-14 w-full text-lg`}><Plus aria-hidden />{t("admin.add")}</Link>
      {counts && (
        <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {([["books", BookOpen], ["published", CheckCircle2], ["users", Users], ["authors", PenLine], ["categories", Tags]] as const).map(([k, Icon]) => (
            <div key={k} className="rounded-card bg-surface p-3 shadow-card">
              <Icon size={18} aria-hidden className="text-green" />
              <dd className="text-2xl font-bold">{counts[k]}</dd><dt className="break-words text-xs text-muted">{t(`admin.${k}`)}</dt>
            </div>
          ))}
        </dl>
      )}
      <Link href="/admin/manage" className={`${buttonClass.secondary} w-full`}><Tags aria-hidden />{t("admin.manage")}</Link>
      <TextField id="search" type="search" label={t("admin.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {([["", "admin.all"], ["published", "admin.published"], ["draft", "admin.draft"]] as const).map(([value, key]) => (
          <button key={key} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}
            className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm font-medium aria-pressed:border-green aria-pressed:bg-green aria-pressed:text-white">{t(key)}</button>
        ))}
      </div>
      {!books ? <Skeleton className="h-20 w-full" /> : !books.length ? <EmptyState message={t("admin.none")} /> : (
        <ul className="space-y-2">
          {books.map((b) => (
            <li key={b.id}>
              <Link href={`/admin/books/${b.id}`} className="flex items-center gap-3 rounded-card bg-surface p-3 shadow-card">
                <span className="grid h-20 w-14 shrink-0 place-items-center overflow-hidden rounded bg-paper">
                  {b.cover_path ? <img src={coverUrl(b.cover_path)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <BookOpen aria-hidden className="text-muted" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold">{b.title}</span>
                  <span className={`mt-1 inline-block rounded-full px-3 text-sm ${b.status === "published" ? "bg-green text-white" : "bg-line text-ink"}`}>{t(b.status === "published" ? "admin.published" : "admin.draft")}</span>
                </span>
                <ChevronRight aria-hidden className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
