"use client";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const toggle = () => {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("cs_theme", dark ? "dark" : "light");
  };
  return (
    <button onClick={toggle} aria-label="Toggle dark mode" className={`grid size-10 place-items-center rounded-full hover:bg-surface ${className}`}>
      <Sun className="hidden size-5 dark:block" />
      <Moon className="size-5 dark:hidden" />
    </button>
  );
}

/** Inline script: applies saved/system theme before paint (no flash). */
export const themeScript = `(function(){try{var t=localStorage.getItem('cs_theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}})()`;
