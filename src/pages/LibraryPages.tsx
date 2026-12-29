import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { BookCard } from "../components/BookCard";
import { useI18n, useLink } from "../components/context";
import { Button, buttonClass, EmptyState, Skeleton, TextField } from "../components/ui";
import { useAuth } from "../features/auth/AuthProvider";
import { FavoriteButton, Reviews, ShelfPicker } from "../features/BookSocial";
import { loadPositions, type Position } from "../services/reading";
import { loadShelves, loadStreak, SHELVES, type Shelf } from "../services/shelves";
import { favoriteIds } from "../services/social";
import { bookFileUrl, loadBooks, type Book } from "../services/library";

function useBooks(slug?: string) {
  const [state, setState] = useState<{ slug?: string; books?: Book[]; failed?: boolean }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState({});
    loadBooks(slug).then((books) => live && setState({ slug, books }), () => live && setState({ failed: true }));
    return () => { live = false; };
  }, [slug, attempt]);
  return { books: state.slug === slug ? state.books : undefined, failed: state.failed, retry: () => setAttempt((n) => n + 1) };
}

function Pending({ failed, retry }: { failed?: boolean; retry: () => void }) {
  const { t } = useI18n();
  if (failed) return <EmptyState message={t("common.error")} action={<Button onClick={retry}>{t("common.retry")}</Button>} />;
  return <div role="status" aria-label={t("common.loading")}><Skeleton className="h-48 w-full" /></div>;
}

const Grid = ({ books }: { books: Book[] }) => (
  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
    {books.map((b) => <li key={b.id} className="grid"><BookCard book={b} /></li>)}
  </ul>
);

/** The signed-in reader's latest books, newest first. */
export function ContinueReading() {
  const { t } = useI18n();
  const Link = useLink();
  const { account } = useAuth();
  const userId = account?.profile.id;
  const [items, setItems] = useState<{ book: Book; position: Position }[]>([]);
  useEffect(() => {
    setItems([]);
    if (!userId) return;
    Promise.all([loadPositions(userId), loadBooks()]).then(([positions, books]) => setItems(positions.flatMap((position) => {
      const book = books.find((b) => b.editions.some((e) => e.id === position.edition_id));
      return book ? [{ book, position }] : [];
    }).slice(0, 3)), () => {});
  }, [userId]);
  if (!items.length) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-4 text-2xl font-semibold">{t("home.continue")}</h2>
      <ul className="space-y-2">
        {items.map(({ book, position }) => (
          <li key={position.edition_id}>
            <Link href={`/books/${book.slug}/read/${position.edition_id}`} className="block rounded-card bg-surface p-4 shadow-card">
              <span className="block font-semibold">{book.title}</span>
              <span className="text-sm text-muted">{position.last_read_page} / {position.total_pages}</span>
              <progress max={position.total_pages} value={position.last_read_page} className="block h-2 w-full accent-green" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Streak() {
  const { t } = useI18n();
  const { account } = useAuth();
  const userId = account?.profile.id;
  const [streak, setStreak] = useState<{ count: number; today: boolean }>();
  useEffect(() => { setStreak(undefined); if (userId) loadStreak(userId).then(setStreak, () => {}); }, [userId]);
  if (!streak) return null;
  return (
    <p className="mt-6 flex items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-card">
      <span aria-hidden className={`text-3xl ${streak.today ? "" : "opacity-50 grayscale"}`}>🔥</span>
      <span>
        <strong className="block">{t("streak.days")}: {streak.count}</strong>
        <span className="text-sm text-muted">{t(streak.today ? "streak.done" : "streak.todo")}</span>
      </span>
    </p>
  );
}

/** Home page highlights: the newest book marked "featured" and the categories. */
export function Highlights() {
  const { t } = useI18n();
  const Link = useLink();
  const { books } = useBooks();
  const featured = books?.find((b) => b.featured);
  const categories = [...new Set(books?.flatMap((b) => b.categories) ?? [])].sort();
  return (
    <>
      {featured && (
        <Link href={`/books/${featured.slug}`} className="mt-6 flex items-center gap-4 rounded-card bg-green p-4 text-white shadow-card">
          {featured.coverUrl && <img src={featured.coverUrl} alt="" className="aspect-[2/3] w-24 shrink-0 rounded-lg object-cover shadow-card md:w-32" />}
          <span className="min-w-0 space-y-1">
            <span className="block text-sm">★ {t("home.featured")}</span>
            <span className="block break-words font-serif text-2xl font-bold">{featured.title}</span>
            <span className="block text-sm">{featured.authors.join(", ")}</span>
            <span className="line-clamp-2 text-sm">{featured.description}</span>
          </span>
        </Link>
      )}
      {categories.length > 0 && (
        <nav aria-label={t("nav.categories")} className="mt-6 flex gap-2 overflow-x-auto pb-2">
          {categories.map((c) => <Link key={c} href={`/library?category=${encodeURIComponent(c)}`} className="flex min-h-11 shrink-0 items-center rounded-full border border-line bg-surface px-4 text-sm font-medium">{c}</Link>)}
        </nav>
      )}
    </>
  );
}

export function RecentBooks() {
  const { t } = useI18n();
  const { books, failed, retry } = useBooks();
  if (!books) return <Pending failed={failed} retry={retry} />;
  return books.length ? <Grid books={books.slice(0, 8)} /> : <EmptyState message={t("library.empty")} />;
}

export function LibraryPage() {
  const { t } = useI18n();
  const { books, failed, retry } = useBooks();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const set = (key: string, value: string) => setParams((p) => { if (value) p.set(key, value); else p.delete(key); return p; }, { replace: true });
  const needle = search.trim().toLowerCase();
  const found = books?.filter((b) =>
    (!category || b.categories.includes(category)) && (!needle || [b.title, ...b.authors].some((s) => s.toLowerCase().includes(needle))));
  const categories = [...new Set(books?.flatMap((b) => b.categories) ?? [])].sort();

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">{t("nav.library")}</h1>
      {!books || !found ? <Pending failed={failed} retry={retry} /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="q" type="search" label={t("library.search")} value={search} onChange={(e) => set("q", e.target.value)} />
            <div>
              <label htmlFor="category" className="mb-1 block text-sm font-medium">{t("nav.categories")}</label>
              <select id="category" value={category} onChange={(e) => set("category", e.target.value)} className="min-h-11 w-full rounded-lg border border-control bg-surface px-3">
                <option value="">{t("library.all")}</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          {found.length ? <Grid books={found} /> : <EmptyState message={t(books.length ? "library.noMatch" : "library.empty")} />}
        </>
      )}
    </div>
  );
}

export function SavedPage() {
  const { t } = useI18n();
  const Link = useLink();
  const { status, account } = useAuth();
  const { books, failed, retry } = useBooks();
  const [data, setData] = useState<{ favorites: string[]; shelves: Map<string, Shelf> }>();
  const [error, setError] = useState(false);
  const [params, setParams] = useSearchParams();
  const tab = SHELVES.find((s) => s === params.get("tab")) ?? "favorites";
  const userId = account?.profile.id;
  useEffect(() => {
    setData(undefined); setError(false);
    if (userId) Promise.all([favoriteIds(userId), loadShelves(userId)]).then(([favorites, shelves]) => setData({ favorites, shelves }), () => setError(true));
  }, [userId]);
  const shown = data && books?.filter((b) => (tab === "favorites" ? data.favorites.includes(b.id) : data.shelves.get(b.id) === tab));
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">{t("nav.saved")}</h1>
      {status === "anonymous" ? <EmptyState message={t("auth.intro")} action={<Link href="/account" className={buttonClass.primary}>{t("nav.account")}</Link>} />
        : error ? <p role="alert" className="text-red-700">{t("common.error")}</p>
        : (
          <>
            <div role="group" aria-label={t("shelf.title")} className="flex gap-2 overflow-x-auto pb-1">
              {(["favorites", ...SHELVES] as const).map((s) => (
                <button key={s} type="button" aria-pressed={tab === s} onClick={() => setParams({ tab: s }, { replace: true })}
                  className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${tab === s ? "border-green bg-green text-white" : "border-line bg-surface"}`}>{t(`shelf.${s}`)}</button>
              ))}
            </div>
            {!shown ? <Pending failed={failed} retry={retry} />
              : shown.length ? <Grid books={shown} /> : <EmptyState message={t(tab === "favorites" ? "library.noSaved" : "shelf.empty")} />}
          </>
        )}
    </div>
  );
}

export function CategoriesPage() {
  const { t } = useI18n();
  const Link = useLink();
  const { books, failed, retry } = useBooks();
  const categories = [...new Set(books?.flatMap((b) => b.categories) ?? [])].sort();
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">{t("nav.categories")}</h1>
      {!books ? <Pending failed={failed} retry={retry} /> : !categories.length ? <EmptyState message={t("library.empty")} /> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {categories.map((c) => <li key={c}><Link href={`/library?category=${encodeURIComponent(c)}`} className={`${buttonClass.secondary} w-full`}>{c}</Link></li>)}
        </ul>
      )}
    </div>
  );
}

export function BookPage() {
  const { slug } = useParams();
  const { t } = useI18n();
  const Link = useLink();
  const { account, status } = useAuth();
  const { books, failed, retry } = useBooks(slug);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [positions, setPositions] = useState(new Map<string, number>());
  const userId = account?.profile.id;
  useEffect(() => { if (userId) loadPositions(userId).then((l) => setPositions(new Map(l.map((p) => [p.edition_id, p.last_read_page]))), () => {}); }, [userId]);
  if (!books) return <Pending failed={failed} retry={retry} />;
  const book = books[0];
  if (!book) return <EmptyState message={t("common.notFound")} action={<Link href="/library" className={buttonClass.primary}>{t("nav.library")}</Link>} />;
  const canRead = !!account && account.accepted && !account.blocked;

  async function download(id: string) {
    setBusy(true); setError(false);
    try { location.assign(await bookFileUrl(id, true)); } catch { setError(true); }
    setBusy(false);
  }

  return (
    <article className="mx-auto grid max-w-3xl gap-6 md:grid-cols-[16rem_1fr]">
      <div className="mx-auto aspect-[2/3] w-48 overflow-hidden rounded-card bg-surface md:w-full">
        {book.coverUrl && <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="space-y-3">
        <h1 className="text-3xl font-bold">{book.title}</h1>
        {book.authors.length > 0 && <p className="text-muted">{book.authors.join(", ")}</p>}
        <p className="text-green">{[book.category, book.year].filter(Boolean).join(" · ")}</p>
        <p className="whitespace-pre-line">{book.description}</p>
        {error && <p role="alert" className="text-red-700">{t("common.error")}</p>}
        {canRead && <><FavoriteButton userId={account!.profile.id} bookId={book.id} /><ShelfPicker userId={account!.profile.id} bookId={book.id} /></>}
        {book.editions.map((e) => (
          <section key={e.id} className="space-y-2 rounded-card border border-line bg-surface p-4">
            <h2 className="font-semibold">{e.language === "ru" ? "Русский" : e.language === "en" ? "English" : "O‘zbekcha"}</h2>
            <p className="text-sm text-muted">PDF · {(e.file_size / 1048576).toFixed(1)} MB · {e.page_count} {t("book.pages")}</p>
            <p className="text-sm text-muted">{e.license}{e.copyright_holder ? ` · © ${e.copyright_holder}` : ""}</p>
            {canRead && (
              <div className="flex flex-wrap gap-3">
                <Link href={`/books/${book.slug}/read/${e.id}`} className={buttonClass.primary}>
                  {positions.has(e.id) ? `${t("book.continue")} (${positions.get(e.id)} / ${e.page_count})` : t("book.read")}
                </Link>
                <Button variant="secondary" disabled={busy} onClick={() => void download(e.id)}>{t("book.download")}</Button>
              </div>
            )}
          </section>
        ))}
        {(["en", "ru"] as const).filter((lang) => !book.editions.some((e) => e.language === lang)).map((lang) => (
          <p key={lang} className="rounded-card border border-dashed border-line bg-surface p-4 text-muted">{t(lang === "ru" ? "book.noRu" : "book.noEn")}</p>
        ))}
        {!canRead && status !== "loading" && <p><Link href="/account" className={buttonClass.primary}>{t("book.signIn")}</Link></p>}
      </div>
      <Reviews bookId={book.id} account={account} />
    </article>
  );
}
