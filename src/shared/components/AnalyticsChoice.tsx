import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const id = import.meta.env.VITE_GA_MEASUREMENT_ID;
const allowed = new Set(["/", "/projects", "/blog", "/skills", "/about", "/credentials", "/coding", "/privacy", "/terms"]);
const preference = "portfolio-analytics";
let frame: HTMLIFrameElement | undefined;
let lastPath = "";

declare global {
    interface Window {
        recordView?: (id: string, path: string) => void;
        [key: `ga-disable-${string}`]: boolean;
    }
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
            if (frame?.contentWindow) frame.contentWindow[`ga-disable-${id}`] = true;
            frame?.remove();
            frame = undefined;
            lastPath = "";
            return;
        }
        // Keep enhanced measurement listeners off the app's history, links and forms.
        if (!frame) {
            frame = document.createElement("iframe");
            frame.tabIndex = -1;
            frame.setAttribute("aria-hidden", "true");
            frame.style.cssText = "position:fixed;width:1px;height:1px;visibility:hidden;pointer-events:none;border:0";
            frame.title = "Google Analytics";
            frame.referrerPolicy = "no-referrer";
            frame.src = "/analytics.html";
            frame.onload = () => frame?.contentWindow?.recordView?.(id, lastPath);
            document.body.append(frame);
        }
        if (pathname !== lastPath) {
            lastPath = pathname;
            frame.contentWindow?.recordView?.(id, pathname);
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
