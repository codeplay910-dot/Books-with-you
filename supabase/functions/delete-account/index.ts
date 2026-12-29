// Deletes the signed-in user's own account. Related rows go with it through ON DELETE CASCADE.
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
    const { confirm } = await req.json().catch(() => ({}));
    if (confirm !== "DELETE") return reply(400, { error: "bad_request" });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
    // The id comes from the verified token only, never from the request body.
    const { data: auth } = await admin.auth.getUser(token);
    if (!auth.user) return reply(401, { error: "sign_in_required" });
    const id = auth.user.id;

    const role = await admin.from("user_roles").select("role").eq("user_id", id);
    if (role.error) throw role.error;
    if (role.data.length) return reply(403, { error: "admin_account" });
    // Deleting and signing up again must not lift a block.
    const blocks = await admin.from("user_blocks").select("expires_at").eq("user_id", id);
    if (blocks.error) throw blocks.error;
    if (blocks.data.some((b) => !b.expires_at || new Date(b.expires_at) > new Date())) return reply(403, { error: "blocked" });

    const photos = await admin.storage.from("avatars").list(id);
    if (photos.error) throw photos.error;
    if (photos.data.length) {
      const removed = await admin.storage.from("avatars").remove(photos.data.map((f) => `${id}/${f.name}`));
      if (removed.error) throw removed.error;
    }
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
    return reply(200, { deleted: true });
  } catch (e) {
    console.error(e);
    return reply(500, { error: "server_error" });
  }
});
