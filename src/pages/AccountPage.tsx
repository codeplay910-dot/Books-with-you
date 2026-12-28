import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useI18n, useLink } from "../components/context";
import { Button, buttonClass, EmptyState, Skeleton, TextField } from "../components/ui";
import { useAuth } from "../features/auth/AuthProvider";
import { acceptPolicy, signInWithGoogle, signOut, updateProfile, type Account } from "../services/auth";

/** Sign-in, consent, blocked notice and profile. The database enforces each rule; this is UI only. */
export function AccountPage() {
  const { t } = useI18n();
  const { status, account, refresh } = useAuth();
  const [error, setError] = useState(false);
  const run = (action: () => Promise<unknown>) => { setError(false); action().catch(() => setError(true)); };
  const signOutButton = <Button variant="secondary" onClick={() => run(signOut)}>{t("auth.signOut")}</Button>;

  let body;
  if (status === "loading") body = <div role="status" aria-label={t("common.loading")}><Skeleton className="h-32 w-full" /></div>;
  else if (status === "anonymous") body = <EmptyState message={t("auth.intro")} action={<Button onClick={() => run(signInWithGoogle)}>{t("auth.google")}</Button>} />;
  else if (status === "error" || !account) body = <EmptyState message={t("common.error")} action={<div className="flex flex-wrap justify-center gap-3"><Button onClick={() => void refresh()}>{t("common.retry")}</Button>{signOutButton}</div>} />;
  else if (account.blocked) body = <EmptyState message={t("auth.blocked")} action={signOutButton} />;
  else if (!account.accepted) body = <Consent account={account} run={run} onDone={refresh} signOutButton={signOutButton} />;
  else body = <>{account.isAdmin && <AdminLink />}<ProfileForm key={account.profile.id} account={account} onSaved={refresh} /><div className="mt-6">{signOutButton}</div></>;

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-3xl font-bold">{t("nav.account")}</h1>
      {error && <p role="alert" className="mb-4 text-red-700">{t("common.error")}</p>}
      {body}
    </div>
  );
}

function AdminLink() {
  const { t } = useI18n();
  const Link = useLink();
  return <Link href="/admin" className={`${buttonClass.primary} mb-6 w-full`}>{t("admin.title")}</Link>;
}

function Consent({ account, run, onDone, signOutButton }: { account: Account; run: (a: () => Promise<unknown>) => void; onDone: () => Promise<void>; signOutButton: ReactNode }) {
  const { t } = useI18n();
  const Link = useLink();
  const [checked, setChecked] = useState(false);
  return (
    <div className="space-y-4 rounded-card bg-surface p-6 shadow-card">
      <p>{t("consent.text")}</p>
      <p className="flex flex-wrap gap-4"><Link href="/privacy" className="underline">{t("footer.privacy")}</Link><Link href="/terms" className="underline">{t("footer.terms")}</Link></p>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={checked} onChange={(e) => setChecked(e.target.checked)} />{t("consent.agree")}</label>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!checked} onClick={() => run(async () => { await acceptPolicy(account.profile.id); await onDone(); })}>{t("consent.continue")}</Button>
        {signOutButton}
      </div>
    </div>
  );
}

function ProfileForm({ account, onSaved }: { account: Account; onSaved: () => Promise<void> }) {
  const { t, setLanguage } = useI18n();
  const p = account.profile;
  const [values, setValues] = useState({ username: p.username, display_name: p.display_name, biography: p.biography ?? "", preferred_language: p.preferred_language, is_public: p.is_public });
  const [state, setState] = useState<"idle" | "saving" | "saved" | "taken" | "error">("idle");
  useEffect(() => setLanguage(p.preferred_language), [p.preferred_language]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch: Partial<typeof values>) => { setValues({ ...values, ...patch }); setState("idle"); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState("saving");
    try {
      await updateProfile(p.id, { ...values, display_name: values.display_name.trim(), biography: values.biography.trim() || null });
      await onSaved();
      setLanguage(values.preferred_language);
      setState("saved");
    } catch (err) {
      setState((err as { code?: string }).code === "23505" ? "taken" : "error");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField id="username" label={t("profile.username")} required pattern="[a-z0-9_]{3,30}" title={t("profile.usernameRule")} value={values.username}
        onChange={(e) => set({ username: e.target.value })} error={state === "taken" ? t("profile.taken") : undefined} />
      <TextField id="display_name" label={t("profile.displayName")} required maxLength={80} pattern=".*\S.*" value={values.display_name} onChange={(e) => set({ display_name: e.target.value })} />
      <div>
        <label htmlFor="biography" className="mb-1 block text-sm font-medium">{t("profile.bio")}</label>
        <textarea id="biography" maxLength={1000} rows={4} value={values.biography} onChange={(e) => set({ biography: e.target.value })} className="w-full rounded-lg border border-control bg-surface p-3" />
      </div>
      <div>
        <label htmlFor="lang" className="mb-1 block text-sm font-medium">{t("nav.language")}</label>
        <select id="lang" value={values.preferred_language} onChange={(e) => set({ preferred_language: e.target.value as "en" | "ru" })} className="min-h-11 rounded-lg border border-control bg-surface px-3">
          <option value="en">English</option><option value="ru">Русский</option>
        </select>
      </div>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={values.is_public} onChange={(e) => set({ is_public: e.target.checked })} />{t("profile.public")}</label>
      <Button type="submit" disabled={state === "saving"}>{t("profile.save")}</Button>
      <p role="status">{state === "saved" ? t("profile.saved") : state === "error" ? t("common.error") : ""}</p>
    </form>
  );
}
