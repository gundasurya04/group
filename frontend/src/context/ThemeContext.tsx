import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type GroupCartTheme = "cream" | "bright";

interface ThemeContextValue {
  theme: GroupCartTheme;
  setTheme: (next: GroupCartTheme) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = "groupcart_theme";

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function getInitialTheme(): GroupCartTheme {
  if (typeof window === "undefined") return "cream";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved === "bright" ? "bright" : "cream";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<GroupCartTheme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const setTheme = (next: GroupCartTheme) => setThemeState(next);
  const toggleTheme = () => setThemeState((prev) => (prev === "cream" ? "bright" : "cream"));

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
