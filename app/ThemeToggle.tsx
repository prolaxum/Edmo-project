import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

const key = "edmo.theme";
type Preference = "dark" | "light" | null;

export function ThemeToggle() {
  const [preference, setPreference] = useState<Preference>(null);
  const [systemDark, setSystemDark] = useState(false);
  const dark = preference ? preference === "dark" : systemDark;

  useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(system.matches);
    sync();
    try {
      const saved = localStorage.getItem(key);
      if (saved === "dark" || saved === "light") setPreference(saved);
    } catch {
      /* Storage may be disabled in private browsing. */
    }
    system.addEventListener("change", sync);
    return () => system.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  function toggle() {
    const next = dark ? "light" : "dark";
    setPreference(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      /* Apply for this tab only. */
    }
  }

  return (
    <button
      className="theme"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label="Dark mode"
      aria-pressed={dark}
      onClick={toggle}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
