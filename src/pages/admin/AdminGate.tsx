import type { ReactNode } from "react";
import { useI18n, useLink } from "../../components/context";
import { buttonClass, EmptyState, Skeleton } from "../../components/ui";
import { useAuth } from "../../features/auth/AuthProvider";

/** Convenience only: the database rejects admin writes from anyone else. */
export function AdminGate({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const Link = useLink();
  const { status, account } = useAuth();
  if (status === "loading") return <div role="status" aria-label={t("common.loading")}><Skeleton className="h-32 w-full" /></div>;
  if (!account?.isAdmin || !account.accepted)
    return <EmptyState message={t("admin.denied")} action={<Link href="/account" className={buttonClass.primary}>{t("nav.account")}</Link>} />;
  return <>{children}</>;
}
