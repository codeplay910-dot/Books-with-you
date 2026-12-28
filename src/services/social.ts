import { supabase } from "./supabase";

/** Favorites and reviews. RLS enforces who may write (signed in, policy accepted, not blocked). */
export type Review = { id: string; user_id: string; rating: number | null; review_text: string | null; created_at: string; name: string | null };

const db = () => supabase!;

export async function loadReviews(bookId: string): Promise<Review[]> {
  const { data, error } = await db().from("reviews").select("id,user_id,rating,review_text,created_at,profiles(display_name)")
    .eq("book_id", bookId).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  // A private profile is hidden by RLS, so its review is shown without a name.
  return (data as any[]).map(({ profiles, ...r }) => ({ ...r, name: profiles?.display_name ?? null }));
}

export async function saveReview(userId: string, bookId: string, existingId: string | undefined, rating: number | null, text: string) {
  const values = { rating, review_text: text.trim() || null };
  const { error } = existingId
    ? await db().from("reviews").update(values).eq("id", existingId).select("id").single()
    : await db().from("reviews").insert({ user_id: userId, book_id: bookId, ...values });
  if (error) throw error;
}

export async function deleteReview(id: string) {
  const { error } = await db().from("reviews").delete().eq("id", id).select("id").single();
  if (error) throw error;
}

export async function favoriteIds(userId: string) {
  const { data, error } = await db().from("favorites").select("book_id").eq("user_id", userId);
  if (error) throw error;
  return data.map((r) => r.book_id as string);
}

export async function setFavorite(userId: string, bookId: string, on: boolean) {
  const { error } = on
    ? await db().from("favorites").insert({ user_id: userId, book_id: bookId })
    : await db().from("favorites").delete().eq("user_id", userId).eq("book_id", bookId);
  if (error && error.code !== "23505") throw error; // already saved in another tab
}
