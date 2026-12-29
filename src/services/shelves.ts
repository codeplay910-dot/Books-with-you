import { supabase } from "./supabase";

export const SHELVES = ["reading", "done", "want"] as const;
export type Shelf = (typeof SHELVES)[number];

export async function loadShelves(userId: string) {
  const { data, error } = await supabase!.from("reading_shelves").select("book_id,shelf").eq("user_id", userId);
  if (error) throw error;
  return new Map(data.map((r) => [r.book_id as string, r.shelf as Shelf]));
}

/** Insert first, update on duplicate, because the key columns are not updatable. */
export async function setShelf(userId: string, bookId: string, shelf: Shelf | null) {
  const table = () => supabase!.from("reading_shelves");
  if (!shelf) {
    const { error } = await table().delete().eq("user_id", userId).eq("book_id", bookId);
    if (error) throw error;
    return;
  }
  const { error } = await table().insert({ user_id: userId, book_id: bookId, shelf });
  if (!error) return;
  if (error.code !== "23505") throw error;
  const update = await table().update({ shelf, updated_at: new Date().toISOString() }).eq("user_id", userId).eq("book_id", bookId);
  if (update.error) throw update.error;
}

/** Puts an opened book on "reading" without overriding a shelf the reader chose. */
export async function startReading(userId: string, bookId: string) {
  const { error } = await supabase!.from("reading_shelves").insert({ user_id: userId, book_id: bookId, shelf: "reading" });
  if (error && error.code !== "23505") throw error;
}

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function markToday(userId: string) {
  const { error } = await supabase!.from("reading_days").insert({ user_id: userId, day: key(new Date()) });
  if (error && error.code !== "23505") throw error;
}

/** Consecutive days up to today. A streak that reached yesterday is still alive. */
export async function loadStreak(userId: string) {
  const { data, error } = await supabase!.from("reading_days").select("day").eq("user_id", userId).order("day", { ascending: false }).limit(400);
  if (error) throw error;
  const days = new Set(data.map((r) => r.day as string));
  const d = new Date();
  const today = days.has(key(d));
  if (!today) d.setDate(d.getDate() - 1);
  let count = 0;
  while (days.has(key(d))) { count++; d.setDate(d.getDate() - 1); }
  return { count, today };
}
