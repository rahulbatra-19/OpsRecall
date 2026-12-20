export const THEME_STORAGE_KEY = "opsrecall-theme";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const themeChangeListeners = new Set<() => void>();

export function isThemePreference(value: string | null): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

export function getThemePreference(): ThemePreference {
  const storedPreference = localStorage.getItem(THEME_STORAGE_KEY);
  return isThemePreference(storedPreference) ? storedPreference : "system";
}

export function getServerThemePreference(): ThemePreference {
  return "system";
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === "system") {
    const systemPrefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;

    return systemPrefersDark ? "dark" : "light";
  }

  return preference;
}

export function applyTheme(preference: ThemePreference) {
  const resolvedTheme = resolveTheme(preference);
  document.documentElement.dataset.theme = preference;
  document.documentElement.dataset.resolvedTheme = resolvedTheme;
  document.documentElement.style.colorScheme = resolvedTheme;
}

function notifyThemeChangeListeners() {
  applyTheme(getThemePreference());

  for (const listener of themeChangeListeners) {
    listener();
  }
}

export function subscribeTheme(listener: () => void) {
  themeChangeListeners.add(listener);

  const systemThemeMediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  systemThemeMediaQuery.addEventListener("change", notifyThemeChangeListeners);
  window.addEventListener("storage", notifyThemeChangeListeners);

  return () => {
    themeChangeListeners.delete(listener);
    systemThemeMediaQuery.removeEventListener(
      "change",
      notifyThemeChangeListeners,
    );
    window.removeEventListener("storage", notifyThemeChangeListeners);
  };
}

export function setThemePreference(preference: ThemePreference) {
  localStorage.setItem(THEME_STORAGE_KEY, preference);
  notifyThemeChangeListeners();
}

export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var s=localStorage.getItem(k);var t=s==="light"||s==="dark"||s==="system"?s:"system";var r=t==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):t;var e=document.documentElement;e.dataset.theme=t;e.dataset.resolvedTheme=r;e.style.colorScheme=r;}catch(e){}})();`;