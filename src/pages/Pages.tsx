import { useI18n, useLink } from "../components/context";
import { buttonClass, EmptyState } from "../components/ui";
import { ContinueReading, Highlights, RecentBooks, Streak } from "./LibraryPages";
import type { MessageKey } from "../locales/en";

export function HomePage() {
  const { t } = useI18n();
  const Link = useLink();
  return (
    <>
      <section className="grid items-center gap-6 py-6 md:grid-cols-2">
        <div>
          <h1 className="text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mt-4 max-w-prose text-lg text-muted">{t("hero.text")}</p>
          <Link href="/library" className={`${buttonClass.primary} mt-6`}>{t("hero.cta")}</Link>
        </div>
        <img src="/logo/emblem.webp" alt="" className="mx-auto w-1/2 max-w-sm md:w-3/4" />
      </section>
      <Highlights />
      <Streak />
      <ContinueReading />
      <section className="mt-10">
        <h2 className="mb-4 text-2xl font-semibold">{t("home.recent")}</h2>
        <RecentBooks />
      </section>
    </>
  );
}

export function PlaceholderPage({ title, message = "page.unavailable" }: { title: MessageKey; message?: MessageKey }) {
  const { t } = useI18n();
  return <><h1 className="mb-6 text-3xl font-bold">{t(title)}</h1><EmptyState message={t(message)} /></>;
}

const CONTACT_EMAIL = "abdumutalpolatov@gmail.com";

export function ContactPage() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-prose space-y-4">
      <h1 className="text-3xl font-bold">{t("contact.title")}</h1>
      <p>{t("contact.text")}</p>
      <a href={`mailto:${CONTACT_EMAIL}`} className={`${buttonClass.primary} break-all`}>{CONTACT_EMAIL}</a>
    </div>
  );
}
