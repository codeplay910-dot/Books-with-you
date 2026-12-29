import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useI18n, useLink } from "../../components/context";
import { Button, Skeleton } from "../../components/ui";
import { cleanUnusedFiles, deleteName, exportCatalogue, loadNameRows, renameName, type NameRow } from "../../services/admin";

function Names({ table }: { table: "authors" | "categories" }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<NameRow[]>();
  const [error, setError] = useState(false);
  const load = useCallback(() => loadNameRows(table).then(setRows, () => setError(true)), [table]);
  useEffect(() => { void load(); }, [load]);
  async function run(action: () => Promise<void>) {
    setError(false);
    try { await action(); } catch { setError(true); }
    await load();
  }
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-semibold">{t(`admin.${table}`)}</h2>
      {error && <p role="alert" className="text-red-700">{t("common.error")}</p>}
      {!rows ? <Skeleton className="h-16 w-full" /> : (
        <ul className="divide-y divide-line rounded-card bg-surface shadow-card">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-2 px-3 py-1">
              <span className="min-w-0 flex-1 break-words">{r.name} <span className="text-sm text-muted">({r.used})</span></span>
              <button type="button" aria-label={`${t("admin.rename")}: ${r.name}`} className="grid size-11 place-items-center text-green"
                onClick={() => { const name = prompt(t("admin.rename"), r.name)?.trim().slice(0, 200); if (name && name !== r.name) void run(() => renameName(table, r.id, name)); }}><Pencil size={18} aria-hidden /></button>
              <button type="button" aria-label={`${t("review.delete")}: ${r.name}`} disabled={r.used > 0} className="grid size-11 place-items-center text-red-700 disabled:opacity-30"
                onClick={() => confirm(`${t("review.delete")}: ${r.name}?`) && void run(() => deleteName(table, r.id))}><Trash2 size={18} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminManage() {
  const { t } = useI18n();
  const Link = useLink();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>();
  async function clean() {
    setBusy(true); setResult(undefined);
    try { setResult(`${t("admin.cleaned")} ${await cleanUnusedFiles()}`); } catch { setResult(t("common.error")); }
    setBusy(false);
  }
  async function backup() {
    setBusy(true); setResult(undefined);
    try {
      const data = await exportCatalogue();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      link.download = `books-with-you-${data.exported_at.slice(0, 10)}.json`;
      link.click();
    } catch { setResult(t("common.error")); }
    setBusy(false);
  }
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href="/admin" className="inline-flex min-h-11 items-center gap-2 font-medium text-green"><ArrowLeft size={18} aria-hidden />{t("admin.title")}</Link>
      <h1 className="text-3xl font-bold">{t("admin.manage")}</h1>
      <p className="text-sm text-muted">{t("admin.manageHint")}</p>
      <Names table="authors" />
      <Names table="categories" />
      <Button variant="secondary" disabled={busy} onClick={() => void clean()}>{t("admin.clean")}</Button>
      <div className="space-y-2">
        <Button disabled={busy} onClick={() => void backup()}>{t("admin.backup")}</Button>
        <p className="text-sm text-muted">{t("admin.backupHint")}</p>
      </div>
      {result && <p role="status">{result}</p>}
    </div>
  );
}
