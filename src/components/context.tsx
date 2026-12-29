import { createContext, useContext, useEffect, useState, type AnchorHTMLAttributes, type ComponentType, type ReactNode } from "react";
import { en, type MessageKey } from "../locales/en";
import { ru } from "../locales/ru";

export type Language = "en" | "ru";
const dictionaries = { en, ru };
const STORAGE_KEY = "bwy.language";

function readLanguage(): Language {
  try { return localStorage.getItem(STORAGE_KEY) === "ru" ? "ru" : "en"; } catch { return "en"; }
}

export function hasLanguageChoice() {
  try { return localStorage.getItem(STORAGE_KEY) !== null; } catch { return false; }
}

type I18n = { language: Language; setLanguage: (l: Language) => void; t: (k: MessageKey) => string };
const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setState] = useState<Language>(readLanguage);
  const setLanguage = (next: Language) => {
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked: choice lasts for this visit */ }
    setState(next);
  };
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return <I18nContext.Provider value={{ language, setLanguage, t: (k) => dictionaries[language][k] }}>{children}</I18nContext.Provider>;
}
export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("I18nProvider is missing");
  return value;
}

export type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
export const LinkContext = createContext<ComponentType<LinkProps>>((props) => <a {...props} />);
export const useLink = () => useContext(LinkContext);
