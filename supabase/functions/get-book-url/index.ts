// Returns a short-lived URL for a PDF in the private "books" bucket.
import { createClient } from "npm:@supabase/supabase-js@2";

const allowed = [/^https:\/\/([a-z0-9-]+--)?bookswithyou(-test)?\.netlify\.app$/, /^http:\/\/localhost:5173$/];

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin") ?? "";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  if (allowed.some((r) => r.test(origin))) headers["Access-Control-Allow-Origin"] = origin;
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  try {
    const { edition_id, download } = await req.json().catch(() => ({}));
    if (typeof edition_id !== "string" || !/^[0-9a-f-]{36}$/i.test(edition_id)) return reply(400, { error: "bad_request" });

    const url = Deno.env.get("SUPABASE_URL")!;
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
    const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: auth } = await asUser.auth.getUser(token);
    if (!auth.user) return reply(401, { error: "sign_in_required" });

    const [consent, blocks, edition] = await Promise.all([
      asUser.from("privacy_acceptances").select("id").eq("user_id", auth.user.id).eq("policy_version", "1.0"),
      asUser.from("user_blocks").select("expires_at").eq("user_id", auth.user.id),
      // RLS hides unpublished editions from everyone except administrators
      asUser.from("book_editions").select("id, language, books(slug)").eq("id", edition_id).maybeSingle(),
    ]);
    if (consent.error || blocks.error || edition.error) throw consent.error ?? blocks.error ?? edition.error;
    if (!consent.data.length) return reply(403, { error: "consent_required" });
    if (blocks.data.some((b) => !b.expires_at || new Date(b.expires_at) > new Date())) return reply(403, { error: "blocked" });
    if (!edition.data) return reply(404, { error: "not_found" });

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const file = await admin.from("book_editions").select("storage_path").eq("id", edition_id).single();
    if (file.error) throw file.error;
    const slug = (edition.data.books as unknown as { slug: string }).slug;
    const signed = await admin.storage.from("books").createSignedUrl(
      file.data.storage_path,
      300,
      download === true ? { download: `${slug}-${edition.data.language}.pdf` } : undefined,
    );
    if (signed.error) return reply(404, { error: "file_missing" });
    return reply(200, { url: signed.data.signedUrl, expires_in: 300 });
  } catch (e) {
    console.error(e);
    return reply(500, { error: "server_error" });
  }
});
