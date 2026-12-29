import { supabase } from "./supabase";

/** Must match private.current_policy_version() in the database. */
export const POLICY_VERSION = "1.0";

export type Profile = {
  id: string; username: string; display_name: string; avatar_url: string | null;
  biography: string | null; preferred_language: "en" | "ru"; is_public: boolean;
};
export type ProfileUpdate = Pick<Profile, "display_name" | "biography" | "preferred_language" | "is_public">;
export type Account = { profile: Profile; accepted: boolean; blocked: boolean; isAdmin: boolean };

function client() {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}

export async function signInWithGoogle() {
  const { error } = await client().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${location.origin}/account` },
  });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await client().auth.signOut();
  if (error) throw error;
}

export async function loadAccount(userId: string): Promise<Account> {
  const db = client();
  const [profile, acceptance, blocks, roles] = await Promise.all([
    db.from("profiles").select("id,username,display_name,avatar_url,biography,preferred_language,is_public").eq("id", userId).single(),
    db.from("privacy_acceptances").select("id").eq("user_id", userId).eq("policy_version", POLICY_VERSION),
    db.from("user_blocks").select("expires_at").eq("user_id", userId),
    db.from("user_roles").select("role").eq("user_id", userId),
  ]);
  const error = profile.error ?? acceptance.error ?? blocks.error ?? roles.error;
  if (error) throw error;
  const blocked = blocks.data!.some((b) => !b.expires_at || new Date(b.expires_at) > new Date());
  return {
    profile: profile.data as Profile,
    accepted: acceptance.data!.length > 0,
    blocked,
    isAdmin: !blocked && roles.data!.some((r) => r.role === "admin"),
  };
}

export async function acceptPolicy(userId: string) {
  const { error } = await client().from("privacy_acceptances").insert({ user_id: userId, policy_version: POLICY_VERSION });
  if (error && error.code !== "23505") throw error; // 23505: already accepted in another tab
}

export async function updateProfile(userId: string, values: ProfileUpdate) {
  const { error } = await client().from("profiles").update(values).eq("id", userId).select("id").single();
  if (error) throw error;
}

/** Shrinks the picture on the phone first, so it uploads quickly on a slow connection. */
async function squareJpeg(file: File) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(side, 512);
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("image"))), "image/jpeg", 0.85));
}

export async function updateAvatar(userId: string, file: File, previousUrl: string | null) {
  const bucket = client().storage.from("avatars");
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const uploaded = await bucket.upload(path, await squareJpeg(file), { contentType: "image/jpeg" });
  if (uploaded.error) throw uploaded.error;
  const { error } = await client().from("profiles").update({ avatar_url: bucket.getPublicUrl(path).data.publicUrl }).eq("id", userId).select("id").single();
  if (error) { await bucket.remove([path]); throw error; }
  // A Google picture lives elsewhere; only remove files we uploaded ourselves.
  const old = previousUrl?.split("/object/public/avatars/")[1];
  if (old) await bucket.remove([old]);
}

export async function deleteAccount() {
  const { error } = await client().functions.invoke("delete-account", { body: { confirm: "DELETE" } });
  if (error) throw error;
  // The server session is already gone; only clear it from this device.
  await client().auth.signOut({ scope: "local" });
}
