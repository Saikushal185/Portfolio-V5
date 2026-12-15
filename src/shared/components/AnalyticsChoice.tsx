import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const id = import.meta.env.VITE_GA_MEASUREMENT_ID;
const allowed = new Set(["/", "/projects", "/blog", "/skills", "/about", "/credentials", "/coding", "/privacy", "/terms"]);
const preference = "portfolio-analytics";
let initialized = false;
let lastPath = "";

declare global {
    interface Window {
        dataLayer?: unknown[];
        [key: `ga-disable-${string}`]: boolean;
    }
}

// Google reads the arguments object from each dataLayer entry.
function tag(...args: unknown[]) {
    void args;
    // eslint-disable-next-line prefer-rest-params
    (window.dataLayer ??= []).push(arguments);
}

export default function AnalyticsChoice() {
    const { pathname } = useLocation();
    const [enabled, setEnabled] = useState(() => {
        try { return localStorage.getItem(preference) === "yes"; }
        catch { return false; }
    });
    const available = /^G-[A-Z0-9]{6,20}$/.test(id || "") && allowed.has(pathname);
    useEffect(() => {
        if (!available || !enabled) {
            if (initialized) window[`ga-disable-${id}`] = true;
            lastPath = "";
            return;
        }
        window[`ga-disable-${id}`] = false;
        if (!initialized) {
            initialized = true;
            const script = document.createElement("script");
            script.async = true;
            script.referrerPolicy = "no-referrer";
            script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
            tag("js", new Date());
            tag("config", id, {
                send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
                page_location: location.origin + pathname, page_referrer: "",
            });
            document.head.append(script);
        }
        if (pathname !== lastPath) {
            tag("event", "page_view", {
                page_location: location.origin + pathname, page_referrer: "", page_title: pathname,
            });
            lastPath = pathname;
        }
    }, [available, enabled, pathname]);
    if (!available) return null;
    return (
        <button className="min-h-11 text-left text-sm text-ink-soft underline" type="button"
            aria-pressed={enabled} onClick={() => {
                try { localStorage.setItem(preference, enabled ? "no" : "yes"); }
                catch { /* Only use the current page choice. */ }
                setEnabled(!enabled);
            }}>
            {enabled ? "Turn off Google Analytics" : "Allow Google Analytics cookies for page views"}
        </button>
    );
}
