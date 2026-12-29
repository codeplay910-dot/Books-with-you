import { BookOpen, FileText, Heart, Mail, Lock, Menu, Pencil, Shield, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { hasLanguageChoice, useI18n, useLink } from "../components/context";
import { Button, EmptyState, Skeleton, TextField } from "../components/ui";
import { useAuth } from "../features/auth/AuthProvider";
import { acceptPolicy, deleteAccount, signInWithGoogle, signOut, updateAvatar, updateProfile, type Account } from "../services/auth";

/** Sign-in, consent, blocked notice and profile. The database enforces each rule; this is UI only. */
export function AccountPage() {
  const { t } = useI18n();
  const { status, account, refresh } = useAuth();
  const Link = useLink();
  const [error, setError] = useState(false);
  // Google sends a failed sign-in back with ?error=... in the address.
  const [signInFailed] = useState(() => /[?&#]error(_description|_code)?=/.test(location.search + location.hash));
  const run = (action: () => Promise<unknown>) => { setError(false); action().catch(() => setError(true)); };
  const signOutButton = <Button variant="secondary" onClick={() => run(signOut)}>{t("auth.signOut")}</Button>;

  let body;
  if (status === "loading") body = <div role="status" aria-label={t("common.loading")}><Skeleton className="h-32 w-full" /></div>;
  else if (status === "anonymous") body = <EmptyState message={t("auth.intro")} action={<Button onClick={() => run(signInWithGoogle)}>{t("auth.google")}</Button>} />;
  else if (status === "error" || !account) body = <EmptyState message={t("common.error")} action={<div className="flex flex-wrap justify-center gap-3"><Button onClick={() => void refresh()}>{t("common.retry")}</Button>{signOutButton}</div>} />;
  else if (account.blocked) body = <EmptyState message={t("auth.blocked")} action={signOutButton} />;
  else if (!account.accepted) body = <Consent account={account} run={run} onDone={refresh} signOutButton={signOutButton} />;
  else body = <ProfileScreen key={account.profile.id} account={account} refresh={refresh} signOutButton={signOutButton} />;

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="sr-only">{t("nav.account")}</h1>
      {signInFailed && status === "anonymous" && <p role="alert" className="mb-4 text-red-700">{t("auth.failed")}</p>}
      {error && <p role="alert" className="mb-4 text-red-700">{t("common.error")}</p>}
      {body}
      {status !== "loading" && !account?.accepted && <p className="mt-6 text-center"><Link href="/contact" className="inline-flex min-h-11 items-center font-medium text-green underline">{t("contact.title")}</Link></p>}
    </div>
  );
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

function Avatar({ url, name }: { url: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  return url && !broken
    ? <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="size-28 rounded-full border-4 border-surface object-cover" />
    : <span aria-hidden className="grid size-28 place-items-center rounded-full border-4 border-surface bg-paper text-4xl font-bold text-green-dark">{[...name.trim()][0]?.toUpperCase()}</span>;
}

const rowClass = "flex min-h-14 w-full items-center gap-4 px-4 text-left font-medium hover:bg-paper";

function ProfileScreen({ account, refresh, signOutButton }: { account: Account; refresh: () => Promise<void>; signOutButton: ReactNode }) {
  const { t, setLanguage } = useI18n();
  const Link = useLink();
  const p = account.profile;
  const [editing, setEditing] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  // The profile language is only the starting value on a new device.
  useEffect(() => { if (!hasLanguageChoice()) setLanguage(p.preferred_language); }, [p.preferred_language]); // eslint-disable-line react-hooks/exhaustive-deps

  if (editing) return <><ProfileForm account={account} refresh={refresh} onDone={() => setEditing(false)} />{!account.isAdmin && !account.blocked && <DeleteAccount />}</>;

  const links = (
    <>
      <Link href="/saved" className={rowClass}><Heart aria-hidden className="text-green" />{t("nav.saved")}</Link>
      <Link href="/library" className={rowClass}><BookOpen aria-hidden className="text-green" />{t("nav.library")}</Link>
      {account.isAdmin && <Link href="/admin" className={rowClass}><Shield aria-hidden className="text-green" />{t("admin.title")}</Link>}
      <Link href="/contact" className={rowClass}><Mail aria-hidden className="text-green" />{t("contact.title")}</Link>
      <Link href="/privacy" className={rowClass}><Lock aria-hidden className="text-green" />{t("footer.privacy")}</Link>
      <Link href="/terms" className={rowClass}><FileText aria-hidden className="text-green" />{t("footer.terms")}</Link>
    </>
  );
  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-card bg-surface shadow-card">
        <div className="relative flex flex-col items-center gap-2 bg-green px-4 pb-6 pt-8 text-center text-white">
          <button type="button" aria-label={t("nav.menu")} aria-haspopup="dialog" onClick={() => menu.current?.showModal()} className="absolute right-2 top-2 grid size-11 place-items-center rounded-full hover:bg-green-dark"><Menu aria-hidden /></button>
          <Avatar key={p.avatar_url} url={p.avatar_url} name={p.display_name} />
          <h2 className="max-w-full break-words text-2xl font-bold">{p.display_name}</h2>
          <p className="text-sm">{t(p.is_public ? "profile.isPublic" : "profile.isPrivate")}</p>
        </div>
        {p.biography && <div className="border-b border-line px-4 py-3"><p className="whitespace-pre-line break-words">{p.biography}</p><p className="text-sm text-muted">{t("profile.bio")}</p></div>}
        <button type="button" className={rowClass} onClick={() => setEditing(true)}><Pencil aria-hidden className="text-green" />{t("profile.edit")}</button>
        {links}
      </section>
      <dialog ref={menu} aria-label={t("nav.menu")} onClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).closest("a, button")) menu.current?.close(); }}
        className="mb-0 mr-0 mt-0 h-dvh max-h-none w-[min(20rem,85vw)] bg-surface p-0 text-ink backdrop:bg-ink/50">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line p-4">
            <p className="min-w-0 break-words font-bold">{p.display_name}</p>
            <button type="button" aria-label={t("nav.close")} className="grid size-11 shrink-0 place-items-center"><X aria-hidden /></button>
          </div>
          <button type="button" className={rowClass} onClick={() => setEditing(true)}><Pencil aria-hidden className="text-green" />{t("profile.edit")}</button>
          {links}
          <div className="mt-auto p-4">{signOutButton}</div>
        </div>
      </dialog>
    </div>
  );
}

function DeleteAccount() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function remove() {
    if (!confirm(t("account.confirmDelete"))) return;
    setBusy(true); setError(false);
    try { await deleteAccount(); location.assign("/"); } catch { setError(true); setBusy(false); }
  }
  return (
    <div className="mt-6 space-y-2 text-center">
      <button type="button" disabled={busy} onClick={() => void remove()} className="min-h-11 font-medium text-red-700 underline">{t("account.delete")}</button>
      {error && <p role="alert" className="text-red-700">{t("common.error")}</p>}
    </div>
  );
}

function ProfileForm({ account, refresh, onDone }: { account: Account; refresh: () => Promise<void>; onDone: () => void }) {
  const { t, setLanguage } = useI18n();
  const p = account.profile;
  const [values, setValues] = useState({ display_name: p.display_name, biography: p.biography ?? "", preferred_language: p.preferred_language, is_public: p.is_public });
  const [photo, setPhoto] = useState<File | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const set = (patch: Partial<typeof values>) => { setValues({ ...values, ...patch }); setState("idle"); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState("saving");
    try {
      if (photo) await updateAvatar(p.id, photo, p.avatar_url);
      await updateProfile(p.id, { ...values, display_name: values.display_name.trim(), biography: values.biography.trim() || null });
      setLanguage(values.preferred_language);
      await refresh();
      onDone();
    } catch {
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-card bg-surface p-4 shadow-card">
      <h2 className="text-xl font-bold">{t("profile.edit")}</h2>
      <div>
        <label htmlFor="photo" className="mb-1 block text-sm font-medium">{t("profile.photo")}</label>
        <input id="photo" type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="block min-h-11 w-full rounded-lg border border-control p-2" />
      </div>
      <TextField id="display_name" label={t("profile.displayName")} required maxLength={30} pattern=".*\S.*" value={values.display_name} onChange={(e) => set({ display_name: e.target.value })} />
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
      {state === "error" && <p role="alert" className="text-red-700">{t("common.error")}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={state === "saving"}>{t("profile.save")}</Button>
        <Button variant="secondary" disabled={state === "saving"} onClick={onDone}>{t("profile.cancel")}</Button>
      </div>
    </form>
  );
}
