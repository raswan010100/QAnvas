// Tema tampilan: terang, gelap, atau ikut pengaturan sistem. Disimpan di browser.
export type Theme = "light" | "dark" | "system";
export const THEME_KEY = "qanvas.theme";

/** Skrip kecil di <head>: pasang tema tersimpan sebelum halaman digambar. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export function loadTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* penyimpanan browser tidak tersedia: tema hanya berlaku sampai halaman dimuat ulang */
  }
}
