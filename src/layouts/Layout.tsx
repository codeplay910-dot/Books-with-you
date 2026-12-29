import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, Heart, Home, Menu, Moon, Sun, User, X } from "lucide-react";
import { initialTheme, saveTheme } from "../services/theme";
import { useI18n, useLink, type Language } from "../components/context";

const nav = [["/", "nav.home"], ["/library", "nav.library"], ["/categories", "nav.categories"], ["/about", "nav.about"], ["/account", "nav.account"]] as const;
const legal = [["/privacy", "footer.privacy"], ["/terms", "footer.terms"], ["/contact", "footer.contact"]] as const;

export function Layout({ path, children }: { path: string; children: ReactNode }) {
  const { t, language, setLanguage } = useI18n();
  const Link = useLink();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    saveTheme(next); setTheme(next);
  }
  const title = [...nav, ...legal].find(([href]) => href === path)?.[1];
  useEffect(() => { document.title = title && path !== "/" ? `${t(title)} · Books with You` : "Books with You"; });
  const links = nav.map(([href, key]) => (
    <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined}
      className="flex min-h-11 items-center px-2 font-medium aria-[current=page]:text-green aria-[current=page]:underline">{t(key)}</Link>
  ));
  return (
    <div className="flex min-h-dvh flex-col pb-16 md:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">{t("nav.skip")}</a>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo/emblem-small.webp" alt="" width="69" height="40" className="h-10 w-auto" />
            <span className="sr-only whitespace-nowrap font-serif text-base font-bold text-green-dark min-[420px]:not-sr-only sm:text-lg">Books with You</span>
          </Link>
          <nav className="hidden gap-4 md:flex">{links}</nav>
          <div className="flex items-center gap-2">
            <button type="button" onClick={toggleTheme} aria-pressed={theme === "dark"} aria-label={t("nav.dark")} className="grid size-11 place-items-center">
              {theme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}
            </button>
            <select aria-label={t("nav.language")} value={language} onChange={(e) => setLanguage(e.target.value as Language)}
              className="min-h-11 rounded-lg border border-control bg-surface px-2">
              <option value="en">EN</option><option value="ru">RU</option>
            </select>
            <button type="button" className="grid size-11 place-items-center md:hidden" aria-expanded={open} aria-controls="mobile-nav"
              aria-label={t(open ? "nav.close" : "nav.menu")} onClick={() => setOpen(!open)}>
              {open ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </div>
        </div>
        {open && <nav id="mobile-nav" className="border-t border-line px-4 py-2 md:hidden">{links}</nav>}
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      {/* Phones have the bottom bar, so the footer keeps only what is not in it */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-1 px-4 py-4 text-xs md:flex-row md:justify-between md:py-6 md:text-sm">
          <img src="/logo/logo.webp" alt="Books with You" loading="lazy" className="hidden h-24 w-auto md:block" />
          <nav className="hidden flex-wrap gap-4 md:flex">{[...nav, ...legal].map(([href, key]) => <Link key={href} href={href} className="py-2 underline">{t(key)}</Link>)}</nav>
          <nav className="flex flex-wrap justify-center gap-4 md:hidden">{legal.map(([href, key]) => <Link key={href} href={href} className="py-2 text-muted underline">{t(key)}</Link>)}</nav>
          <p className="text-muted">© {new Date().getFullYear()} Books with You</p>
        </div>
      </footer>
      <nav aria-label={t("nav.menu")} className="fixed inset-x-0 bottom-0 z-10 grid h-16 grid-cols-4 border-t border-line bg-surface md:hidden">
        {([["/", "nav.home", Home], ["/library", "nav.library", BookOpen], ["/saved", "nav.saved", Heart], ["/account", "nav.account", User]] as const).map(([href, key, Icon]) => (
          <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined}
            className="flex flex-col items-center justify-center gap-0.5 text-xs text-muted aria-[current=page]:font-bold aria-[current=page]:text-green">
            <Icon size={22} aria-hidden /><span className="max-w-full truncate px-1">{t(key)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
