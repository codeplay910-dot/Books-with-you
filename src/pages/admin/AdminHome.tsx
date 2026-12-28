import { useEffect, useState } from "react";
import { useI18n, useLink } from "../../components/context";
import { buttonClass, EmptyState, Skeleton, TextField } from "../../components/ui";
import { listBooks, loadCounts } from "../../services/admin";

export function AdminHome() {
  const { t } = useI18n();
  const Link = useLink();
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof loadCounts>>>();
  const [books, setBooks] = useState<Awaited<ReturnType<typeof listBooks>>>();
  const [search, setSearch] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => { loadCounts().then(setCounts).catch(() => setError(true)); }, []);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => listBooks(search).then((b) => live && setBooks(b)).catch(() => live && setError(true)), 250);
    return () => { live = false; clearTimeout(timer); };
  }, [search]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold">{t("admin.title")}</h1>
      {error && <p role="alert" className="text-red-700">{t("common.error")}</p>}
      {counts && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {(["books", "published", "users", "authors", "categories"] as const).map((k) => (
            <div key={k} className="rounded-card bg-surface p-3 shadow-card">
              <dt className="text-sm text-muted">{t(`admin.${k}`)}</dt><dd className="text-2xl font-bold">{counts[k]}</dd>
            </div>
          ))}
        </dl>
      )}
      <Link href="/admin/books/new" className={`${buttonClass.primary} w-full`}>{t("admin.add")}</Link>
      <TextField id="search" type="search" label={t("admin.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
      {!books ? <Skeleton className="h-20 w-full" /> : !books.length ? <EmptyState message={t("admin.none")} /> : (
        <ul className="space-y-2">
          {books.map((b) => (
            <li key={b.id}>
              <Link href={`/admin/books/${b.id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-card bg-surface p-4 shadow-card">
                <span className="font-medium">{b.title}</span>
                <span className="text-sm text-muted">{t(b.status === "published" ? "admin.published" : "admin.draft")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
