import { useI18n } from "../components/context";
import type { MessageKey } from "../locales/en";

export function LegalPage({ title, paragraphs, version = true }: { title: MessageKey; paragraphs: MessageKey[]; version?: boolean }) {
  const { t } = useI18n();
  return (
    <article className="mx-auto max-w-prose space-y-4">
      <h1 className="text-3xl font-bold">{t(title)}</h1>
      {version && <p className="text-muted">{t("legal.version")}</p>}
      {paragraphs.map((k) => <p key={k}>{t(k)}</p>)}
    </article>
  );
}
