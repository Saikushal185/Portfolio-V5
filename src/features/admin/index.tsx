import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { configured, request } from "../../lib/backend";
import Page from "../../shared/components/Page";
import { AdminLogin } from "./AdminLogin";
import { Dashboard } from "./Dashboard";

const IDLE = 15 * 60 * 1000;

export function AdminPage() {
    const [session, setSession] = useState<number | null>(null);
    const [checking, setChecking] = useState(configured);
    const [expired, setExpired] = useState(false);

    const logout = useCallback((idle = false) => {
        setSession(null);
        setExpired(idle);
        void request("logout").catch(() => {});
    }, []);

    useEffect(() => {
        if (!configured) return;
        let current = true;
        request("session").then(async response => {
            const last = response.ok ? (await response.json()).last : null;
            if (current) setSession(last);
        }).catch(() => {}).finally(() => { if (current) setChecking(false); });
        return () => { current = false; };
    }, []);

    useEffect(() => {
        if (!session) return;
        let last = session;
        let synced = session;
        let stopped = false;
        let timer: number;
        let syncTimer: number;
        const expire = () => {
            if (stopped) return;
            stopped = true;
            logout(true);
        };
        const check = () => {
            window.clearTimeout(timer);
            const left = last + IDLE - Date.now();
            if (left <= 0) expire();
            else timer = window.setTimeout(check, left);
        };
        const sync = () => {
            if (stopped || Date.now() >= last + IDLE) return;
            synced = Date.now();
            void request("touch").catch(() => {});
        };
        const activity = () => {
            if (Date.now() >= last + IDLE) return expire();
            last = Date.now();
            check();
            window.clearTimeout(syncTimer);
            if (last - synced >= 30000) sync();
            else syncTimer = window.setTimeout(sync, 1500);
        };
        check();
        const events = ["keydown", "pointerdown", "wheel", "touchstart", "scroll"];
        events.forEach(name => window.addEventListener(name, activity, {passive:true}));
        window.addEventListener("inbox-expired", expire);
        document.addEventListener("visibilitychange", check);
        return () => {
            stopped = true;
            window.clearTimeout(timer);
            window.clearTimeout(syncTimer);
            events.forEach(name => window.removeEventListener(name, activity));
            window.removeEventListener("inbox-expired", expire);
            document.removeEventListener("visibilitychange", check);
        };
    }, [session]);

    return (
        <Page title="Admin — Sai Kushal" description="Private area.">
            <div className="shell py-16">
                {!configured ? (
                    <div className="card-surface mx-auto max-w-lg p-8">
                        <p className="eyebrow">Admin</p>
                        <h1 className="mt-4 font-display text-3xl font-bold">Inbox offline</h1>
                        <p className="mt-3 text-ink-soft">Connect Supabase to enable sign-in. Visitors can still contact you by email.</p>
                    </div>
                ) : checking ? (
                    <div className="grid min-h-[60vh] place-items-center">
                        <Loader2 className="h-6 w-6 animate-spin text-sun" aria-hidden="true" />
                        <span className="sr-only">Checking your session</span>
                    </div>
                ) : session ? (
                    <Dashboard onLogout={() => logout()} />
                ) : (
                    <>
                        {expired && <p role="status" className="text-center text-ink-soft">Session ended. Sign in again to view notes.</p>}
                        <AdminLogin onLogin={last => { setExpired(false); setSession(last); }} />
                    </>
                )}
            </div>
        </Page>
    );
}
