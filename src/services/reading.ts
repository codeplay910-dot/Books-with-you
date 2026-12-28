import { supabase } from "./supabase";

export type Position = { edition_id: string; book_id: string; last_read_page: number; total_pages: number };

export async function loadPositions(userId: string): Promise<Position[]> {
  const { data, error } = await supabase!.from("reading_history").select("edition_id,book_id,last_read_page,total_pages")
    .eq("user_id", userId).order("last_opened_at", { ascending: false }).limit(20);
  if (error) throw error;
  return data as Position[];
}

/** Insert first, update on duplicate: users may not update the key columns, so a plain upsert is refused. */
export async function savePosition(userId: string, p: Position) {
  const table = () => supabase!.from("reading_history");
  const { error } = await table().insert({ user_id: userId, ...p });
  if (!error) return;
  if (error.code !== "23505") throw error;
  const update = await table().update({ last_read_page: p.last_read_page, total_pages: p.total_pages, last_opened_at: new Date().toISOString() })
    .eq("user_id", userId).eq("edition_id", p.edition_id);
  if (update.error) throw update.error;
}
