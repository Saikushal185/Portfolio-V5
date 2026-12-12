import { useCallback, useLayoutEffect, useState } from "react";

export type Theme = "day" | "night";

const STORAGE_KEY = "v5-theme";

/** Matches the travel duration in index.css (--travel). */
const TRAVEL_MS = 900;

const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let explicit: Theme | null = null;
function preference() {
    if (explicit) return explicit;
    try { return localStorage.getItem(STORAGE_KEY); }
    catch { return null; }
}

export function readInitialTheme(): Theme {
    const stored = preference();
    if (stored === "day" || stored === "night") return stored;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "day";
}

export function useTheme() {
    const [theme, setThemeState] = useState<Theme>(() =>
        typeof window === "undefined" ? "day" : readInitialTheme(),
    );

    const apply = useCallback((next: Theme, manual = true) => {
        const root = document.documentElement;

        // The long cross-fade is switched on only for the duration of the move,
        // so ordinary hovers stay snappy the rest of the time.
        if (!prefersReducedMotion()) {
            root.classList.add("is-travelling");
            window.setTimeout(() => root.classList.remove("is-travelling"), TRAVEL_MS);
        }

        root.dataset.theme = next === "night" ? "dark" : "light";
        document
            .querySelector('meta[name="theme-color"]')
            ?.setAttribute("content", next === "night" ? "#131A24" : "#FBEBD2");

        if (manual) {
            explicit = next;
            try { localStorage.setItem(STORAGE_KEY, next); }
            catch { /* Keep the in-memory preference for this tab. */ }
        }
        setThemeState(next);
    }, []);

    const toggle = useCallback(
        () => apply(theme === "day" ? "night" : "day"),
        [apply, theme],
    );

    // Follow the OS only while the visitor hasn't expressed a preference.
    useLayoutEffect(() => {
        const mq = window.matchMedia("(prefers-color-scheme: dark)");
        const onChange = (e: MediaQueryListEvent) => {
            if (preference()) return;
            apply(e.matches ? "night" : "day", false);
        };
        mq.addEventListener("change", onChange);
        // Reconcile changes between first paint and listener registration.
        const initial = readInitialTheme();
        document.documentElement.dataset.theme = initial === "night" ? "dark" : "light";
        setThemeState(initial);
        return () => mq.removeEventListener("change", onChange);
    }, [apply]);

    return { theme, toggle, setTheme: apply };
}
