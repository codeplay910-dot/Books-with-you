import { supabase } from "./supabase";

/** Admin data access. Every write is authorised by RLS and storage policies, not by this code. */
function db() {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}
function check<T>(r: { data: T; error: unknown }): NonNullable<T> {
  if (r.error) throw r.error;
  return r.data as NonNullable<T>;
}

export const LANGS = ["en", "ru"] as const;
export type Lang = (typeof LANGS)[number];
export const PDF_MAX = 50 * 1024 * 1024;
export const COVER_MAX = 5 * 1024 * 1024;
export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type Edition = { id: string; language: Lang; page_count: number; license: string; copyright_holder: string | null };
export type AdminBook = {
  id: string; title: string; description: string; publication_year: number | null;
  cover_path: string | null; status: "draft" | "published"; featured: boolean;
  authors: string[]; categories: string[]; editions: Edition[];
};
export type BookInput = {
  title: string; description: string; publication_year: number | null; status: "draft" | "published"; featured: boolean;
  authors: string[]; categories: string[]; cover: File | null;
  editions: Partial<Record<Lang, { file: File | null; page_count: number; license: string; copyright_holder: string }>>;
};

export async function loadCounts() {
  const count = async (table: string, published = false) => {
    let q = db().from(table).select("*", { count: "exact", head: true });
    if (published) q = q.eq("status", "published");
    const { count: n, error } = await q;
    if (error) throw error;
    return n ?? 0;
  };
  const [books, published, users, authors, categories] = await Promise.all([
    count("books"), count("books", true), count("profiles"), count("authors"), count("categories"),
  ]);
  return { books, published, users, authors, categories };
}

export type BookRow = { id: string; title: string; status: "draft" | "published"; cover_path: string | null };

export async function listBooks(search: string, status: "" | "draft" | "published") {
  let q = db().from("books").select("id,title,status,cover_path").order("created_at", { ascending: false }).limit(50);
  if (status) q = q.eq("status", status);
  if (search.trim()) q = q.ilike("title", `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`);
  return check(await q) as BookRow[];
}

export async function listNames(table: "authors" | "categories") {
  return (check(await db().from(table).select("name").order("name").limit(100)) as { name: string }[]).map((r) => r.name);
}

/** XMLHttpRequest, because fetch cannot report upload progress. The signed URL is issued only to administrators. */
async function uploadWithProgress(bucket: "books" | "covers", path: string, file: File, type: string, onProgress: (percent: number) => void) {
  const { signedUrl } = check(await db().storage.from(bucket).createSignedUploadUrl(path));
  await new Promise<void>((done, fail) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl);
    xhr.setRequestHeader("content-type", type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? done() : fail(new Error(`upload ${xhr.status}`)));
    xhr.onerror = () => fail(new Error("network"));
    xhr.send(file);
  });
}

export async function loadBook(id: string): Promise<AdminBook> {
  const row = check(await db().from("books")
    .select("id,title,description,publication_year,cover_path,status,featured,book_authors(authors(name)),book_categories(categories(name)),book_editions(id,language,page_count,license,copyright_holder)")
    .eq("id", id).single()) as any;
  return {
    ...row,
    authors: row.book_authors.map((x: any) => x.authors.name),
    categories: row.book_categories.map((x: any) => x.categories.name),
    editions: row.book_editions,
  };
}

export const coverUrl = (path: string) => db().storage.from("covers").getPublicUrl(path).data.publicUrl;

const translit: Record<string, string> = Object.fromEntries(
  "а:a б:b в:v г:g д:d е:e ё:e ж:zh з:z и:i й:y к:k л:l м:m н:n о:o п:p р:r с:s т:t у:u ф:f х:kh ц:ts ч:ch ш:sh щ:shch ъ: ы:y ь: э:e ю:yu я:ya ў:o қ:q ғ:g ҳ:h"
    .split(" ").map((p) => p.split(":")),
);
function slugify(text: string) {
  const base = [...text.toLowerCase()].map((c) => translit[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return `${base || "item"}-${crypto.randomUUID().slice(0, 6)}`;
}

/** Finds authors/categories by name (case-insensitive) and creates the missing ones. */
async function resolveNames(table: "authors" | "categories", names: string[]) {
  if (!names.length) return [];
  const existing = check(await db().from(table).select("id,name")) as { id: string; name: string }[];
  const ids = new Set<string>();
  for (const name of names) {
    let found = existing.find((e) => e.name.toLowerCase() === name.toLowerCase());
    if (!found) {
      const values: Record<string, string> = table === "categories" ? { name, slug: slugify(name) } : { name };
      found = check(await db().from(table).insert(values).select("id,name").single()) as { id: string; name: string };
      existing.push(found);
    }
    ids.add(found.id);
  }
  return [...ids];
}

/** Adds the new links first, then removes stale ones, so a failure never leaves a book without them. */
async function setLinks(table: "book_authors" | "book_categories", column: "author_id" | "category_id", bookId: string, ids: string[]) {
  if (ids.length) {
    const { error } = await db().from(table).upsert(ids.map((id) => ({ book_id: bookId, [column]: id })), { onConflict: `book_id,${column}`, ignoreDuplicates: true });
    if (error) throw error;
  }
  let q = db().from(table).delete().eq("book_id", bookId);
  if (ids.length) q = q.not(column, "in", `(${ids.join(",")})`);
  const { error } = await q;
  if (error) throw error;
}

async function editionPaths(bookId: string) {
  return check(await db().rpc("admin_edition_files", { p_book: bookId })) as { edition_id: string; storage_path: string }[];
}

/** Returns false if the file could not be removed. */
async function removeFiles(bucket: "books" | "covers", paths: string[]) {
  if (!paths.length) return true;
  return !(await db().storage.from(bucket).remove(paths)).error;
}

/** Creates or updates a book. New files are uploaded first; old ones are removed only after the database points to the new ones. */
export type Progress = { name: string; percent: number };

export async function saveBook(current: AdminBook | null, input: BookInput, onProgress: (p: Progress) => void): Promise<{ id: string; clean: boolean }> {
  const id = current?.id ?? crypto.randomUUID();
  const uploaded: { bucket: "books" | "covers"; path: string }[] = [];
  const obsolete: { bucket: "books" | "covers"; path: string }[] = [];
  const committed = new Set<string>();
  const upload = async (bucket: "books" | "covers", file: File) => {
    const ext = bucket === "books" ? "pdf" : file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${id}/${crypto.randomUUID()}.${ext}`;
    onProgress({ name: file.name, percent: 0 });
    await uploadWithProgress(bucket, path, file, bucket === "books" ? "application/pdf" : file.type, (percent) => onProgress({ name: file.name, percent }));
    uploaded.push({ bucket, path });
    return path;
  };

  let created = false;
  try {
    const coverPath = input.cover ? await upload("covers", input.cover) : null;
    const pdfPaths: Partial<Record<Lang, string>> = {};
    for (const lang of LANGS) {
      const file = input.editions[lang]?.file;
      if (file) pdfPaths[lang] = await upload("books", file);
    }
    const fields = {
      title: input.title, description: input.description, publication_year: input.publication_year, featured: input.featured,
      ...(coverPath ? { cover_path: coverPath } : {}),
    };
    if (!current) {
      // Stays a draft until its files and links are in place.
      const { error } = await db().from("books").insert({ id, slug: slugify(input.title), ...fields });
      if (error) throw error;
      created = true;
    }
    await setLinks("book_authors", "author_id", id, await resolveNames("authors", input.authors));
    await setLinks("book_categories", "category_id", id, await resolveNames("categories", input.categories));

    const oldPaths = current?.editions.length ? await editionPaths(id) : [];
    for (const lang of LANGS) {
      const e = input.editions[lang];
      if (!e) continue;
      const old = current?.editions.find((x) => x.language === lang);
      const path = pdfPaths[lang];
      const values = {
        page_count: e.page_count, license: e.license, copyright_holder: e.copyright_holder || null, status: input.status,
        ...(path ? { storage_path: path, file_size: e.file!.size } : {}),
      };
      if (old) {
        check(await db().from("book_editions").update(values).eq("id", old.id).select("id").single());
        const previous = oldPaths.find((p) => p.edition_id === old.id);
        if (path && previous) obsolete.push({ bucket: "books", path: previous.storage_path });
      } else if (path) {
        const { error } = await db().from("book_editions").insert({ book_id: id, language: lang, ...values });
        if (error) throw error;
      }
      if (path) committed.add(path);
    }

    check(await db().from("books").update({ ...fields, status: input.status }).eq("id", id).select("id").single());
    if (coverPath) committed.add(coverPath);
    if (coverPath && current?.cover_path) obsolete.push({ bucket: "covers", path: current.cover_path });
  } catch (error) {
    if (created) await db().from("books").delete().eq("id", id);
    for (const f of uploaded) if (created || !committed.has(f.path)) await removeFiles(f.bucket, [f.path]);
    throw error;
  }
  let clean = true;
  for (const f of obsolete) clean = (await removeFiles(f.bucket, [f.path])) && clean;
  return { id, clean };
}

export async function deleteBook(book: AdminBook) {
  const paths = (await editionPaths(book.id)).map((p) => p.storage_path);
  check(await db().from("books").delete().eq("id", book.id).select("id").single());
  const pdfs = await removeFiles("books", paths);
  const cover = await removeFiles("covers", book.cover_path ? [book.cover_path] : []);
  return pdfs && cover;
}

export async function removeEdition(bookId: string, editionId: string) {
  const path = (await editionPaths(bookId)).find((p) => p.edition_id === editionId)?.storage_path;
  check(await db().from("book_editions").delete().eq("id", editionId).select("id").single());
  return removeFiles("books", path ? [path] : []);
}

export async function pdfLink(editionId: string) {
  const data = check(await db().functions.invoke("get-book-url", { body: { edition_id: editionId } })) as { url: string };
  return data.url;
}
