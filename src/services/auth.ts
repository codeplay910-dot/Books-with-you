import { supabase } from "./supabase";

/** Must match private.current_policy_version() in the database. */
export const POLICY_VERSION = "1.0";

export type Profile = {
  id: string; username: string; display_name: string; avatar_url: string | null;
  biography: string | null; preferred_language: "en" | "ru"; is_public: boolean;
};
export type ProfileUpdate = Pick<Profile, "username" | "display_name" | "biography" | "preferred_language" | "is_public">;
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
