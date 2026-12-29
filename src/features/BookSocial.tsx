import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Heart, Star } from "lucide-react";
import { useI18n } from "../components/context";
import { Button } from "../components/ui";
import { deleteReview, favoriteIds, loadReviews, saveReview, setFavorite, type Review } from "../services/social";
import { loadShelves, setShelf, SHELVES, type Shelf } from "../services/shelves";
import type { Account } from "../services/auth";

export function FavoriteButton({ userId, bookId }: { userId: string; bookId: string }) {
  const { t } = useI18n();
  const [on, setOn] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => { favoriteIds(userId).then((ids) => setOn(ids.includes(bookId)), () => setError(true)); }, [userId, bookId]);
  async function toggle() {
    setBusy(true); setError(false);
    try { await setFavorite(userId, bookId, !on); setOn(!on); } catch { setError(true); }
    setBusy(false);
  }
  return (
    <>
      <Button variant="secondary" disabled={busy || on === undefined} aria-pressed={!!on} onClick={() => void toggle()}>
        <Heart size={20} aria-hidden fill={on ? "currentColor" : "none"} className="text-green" />{t(on ? "book.unfavorite" : "book.favorite")}
      </Button>
      {error && <p role="alert" className="text-red-700">{t("common.error")}</p>}
    </>
  );
}

export function ShelfPicker({ userId, bookId }: { userId: string; bookId: string }) {
  const { t } = useI18n();
  const [shelf, set] = useState<Shelf | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => { loadShelves(userId).then((m) => set(m.get(bookId) ?? null), () => setError(true)); }, [userId, bookId]);
  async function pick(next: Shelf) {
    const value = shelf === next ? null : next;
    setBusy(true); setError(false);
    try { await setShelf(userId, bookId, value); set(value); } catch { setError(true); }
    setBusy(false);
  }
  return (
    <>
      <div role="group" aria-label={t("shelf.title")} className="flex flex-wrap gap-2">
        {SHELVES.map((s) => (
          <button key={s} type="button" disabled={busy || shelf === undefined} aria-pressed={shelf === s} onClick={() => void pick(s)}
            className={`min-h-11 rounded-full border px-4 text-sm font-medium disabled:opacity-60 ${shelf === s ? "border-green bg-green text-white" : "border-line bg-surface"}`}>{t(`shelf.${s}`)}</button>
        ))}
      </div>
      {error && <p role="alert" className="text-red-700">{t("common.error")}</p>}
    </>
  );
}

const Stars = ({ value }: { value: number }) => (
  <span role="img" aria-label={`${value}/5`} className="inline-flex text-green">
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} aria-hidden fill={n <= value ? "currentColor" : "none"} />)}
  </span>
);

export function Reviews({ bookId, account }: { bookId: string; account: Account | null }) {
  const { t, language } = useI18n();
  const [reviews, setReviews] = useState<Review[]>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => loadReviews(bookId).then(setReviews, () => setError(true)), [bookId]);
  useEffect(() => { void load(); }, [load]);

  const userId = account?.profile.id;
  const canWrite = !!account && account.accepted && !account.blocked;
  const mine = reviews?.find((r) => r.user_id === userId);
  const rated = reviews?.filter((r) => r.rating !== null) ?? [];

  async function run(action: () => Promise<void>) {
    setBusy(true); setError(false);
    try { await action(); await load(); } catch { setError(true); }
    setBusy(false);
  }

  return (
    <section className="space-y-3 md:col-span-2">
      <h2 className="text-2xl font-semibold">{t("review.title")}</h2>
      {rated.length > 0 && <p className="flex items-center gap-2"><Stars value={Math.round(rated.reduce((s, r) => s + r.rating!, 0) / rated.length)} /><span>{(rated.reduce((s, r) => s + r.rating!, 0) / rated.length).toFixed(1)} · {rated.length}</span></p>}
      {error && <p role="alert" className="text-red-700">{t("common.error")}</p>}
      {canWrite && reviews && <ReviewForm key={mine?.id ?? "new"} mine={mine} busy={busy} onSave={(rating, text) => run(() => saveReview(userId!, bookId, mine?.id, rating, text))} />}
      {reviews && !reviews.length && <p className="text-muted">{t("review.none")}</p>}
      <ul className="space-y-2">
        {reviews?.map((r) => (
          <li key={r.id} className="space-y-1 rounded-card bg-surface p-4 shadow-card">
            <p className="flex flex-wrap items-center gap-2"><strong className="break-words">{r.name ?? t("review.reader")}</strong>{r.rating !== null && <Stars value={r.rating} />}</p>
            {r.review_text && <p className="whitespace-pre-line break-words">{r.review_text}</p>}
            <p className="text-sm text-muted">{new Date(r.created_at).toLocaleDateString(language)}</p>
            {(r.user_id === userId ? canWrite : account?.isAdmin) && (
              <button type="button" disabled={busy} className="min-h-11 text-sm font-medium text-red-700 underline"
                onClick={() => confirm(t("review.confirmDelete")) && void run(() => deleteReview(r.id))}>{t("review.delete")}</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReviewForm({ mine, busy, onSave }: { mine?: Review; busy: boolean; onSave: (rating: number | null, text: string) => Promise<void> }) {
  const { t } = useI18n();
  const [rating, setRating] = useState(mine?.rating ?? null);
  const [text, setText] = useState(mine?.review_text ?? "");
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(rating, text); };
  return (
    <form onSubmit={submit} className="space-y-3 rounded-card border border-line bg-surface p-4">
      <div role="group" aria-label={t("review.yourRating")} className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n}/5`} aria-pressed={rating === n} onClick={() => setRating(n)} className="grid size-11 place-items-center text-green">
            <Star size={28} aria-hidden fill={rating !== null && n <= rating ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
      <textarea aria-label={t("review.text")} placeholder={t("review.text")} rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-lg border border-control bg-surface p-3" />
      <Button type="submit" disabled={busy || (rating === null && !text.trim())}>{t(mine ? "review.update" : "review.send")}</Button>
    </form>
  );
}
