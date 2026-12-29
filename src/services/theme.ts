export type Theme = "light" | "dark";

export function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem("bwy.theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* storage unavailable */ }
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export const applyTheme = (theme: Theme) => { document.documentElement.dataset.theme = theme; };

export function saveTheme(theme: Theme) {
  applyTheme(theme);
  try { localStorage.setItem("bwy.theme", theme); } catch { /* not remembered */ }
}
