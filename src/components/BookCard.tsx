import { Heart, Star } from "lucide-react";
import { useI18n, useLink } from "./context";
import type { BookSummary } from "../types/book";

/** The favorite control only renders when a real handler is supplied. */
export function BookCard({ book, favorite = false, onToggleFavorite }: { book: BookSummary; favorite?: boolean; onToggleFavorite?: (id: string) => void }) {
  const { t } = useI18n();
  const Link = useLink();
  return (
    <article className="relative flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card transition-transform hover:-translate-y-1">
      <div className="aspect-[2/3] bg-paper">
        {book.coverUrl ? <img src={book.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          : <span aria-hidden className="grid h-full place-items-center bg-green p-3 text-center font-serif text-lg font-bold text-white">{book.title}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="font-semibold"><Link href={`/books/${book.slug}`} className="after:absolute after:inset-0">{book.title}</Link></h3>
        <p className="text-sm text-muted">{book.authors.join(", ")}</p>
        <p className="text-sm text-green">{book.category}</p>
        <p className="line-clamp-2 text-sm">{book.description}</p>
        <p className="mt-auto flex items-center gap-1 pt-2 text-sm">
          {book.averageRating === null ? t("book.unrated") : (<><Star size={14} aria-hidden /><span className="sr-only">{t("book.rating")}: </span>{book.averageRating.toFixed(1)}</>)}
        </p>
      </div>
      {onToggleFavorite && (
        <button type="button" onClick={() => onToggleFavorite(book.id)} aria-pressed={favorite}
          aria-label={t(favorite ? "book.unfavorite" : "book.favorite")}
          className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-surface/95 text-green">
          <Heart size={20} fill={favorite ? "currentColor" : "none"} aria-hidden />
        </button>
      )}
    </article>
  );
}
