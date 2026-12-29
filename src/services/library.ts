import { supabase } from "./supabase";
import type { BookSummary } from "../types/book";

export type Edition = { id: string; language: string; page_count: number; file_size: number; license: string; copyright_holder: string | null };
export type Book = BookSummary & { categories: string[]; year: number | null; featured: boolean; editions: Edition[] };

/**
 * Published books only, also for administrators (RLS would show them drafts).
 * Loads up to 200 and filters in the browser; move search to the database when the library outgrows that.
 */
export async function loadBooks(slug?: string): Promise<Book[]> {
  if (!supabase) throw new Error("Supabase is not configured");
  let q = supabase.from("books")
    .select("id,slug,title,description,publication_year,cover_path,featured,book_authors(authors(name)),book_categories(categories(name)),book_editions(id,language,page_count,file_size,license,copyright_holder,status)")
    .eq("status", "published").order("created_at", { ascending: false }).limit(200);
  if (slug) q = q.eq("slug", slug);
  const { data, error } = await q;
  if (error) throw error;
  const rows = data as any[];
  const ratings = rows.length ? await supabase.from("book_ratings").select("book_id,average_rating").in("book_id", rows.map((r) => r.id)) : { data: [], error: null };
  if (ratings.error) throw ratings.error;
  return rows.map((r) => {
    const categories: string[] = r.book_categories.map((x: any) => x.categories.name);
    const rating = ratings.data!.find((x) => x.book_id === r.id)?.average_rating;
    return {
      id: r.id, slug: r.slug, title: r.title, description: r.description, year: r.publication_year, featured: r.featured,
      authors: r.book_authors.map((x: any) => x.authors.name), categories, category: categories.join(", "),
      coverUrl: r.cover_path ? supabase!.storage.from("covers").getPublicUrl(r.cover_path).data.publicUrl : null,
      averageRating: rating == null ? null : Number(rating),
      editions: r.book_editions.filter((e: any) => e.status === "published"),
    };
  });
}

export async function bookFileUrl(editionId: string, download: boolean) {
  const { data, error } = await supabase!.functions.invoke("get-book-url", { body: { edition_id: editionId, download } });
  if (error) throw error;
  return (data as { url: string }).url;
}
