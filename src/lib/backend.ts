export const configured = import.meta.env.VITE_INBOX_READY === "yes";

export async function request(action: string, fields: Record<string, unknown> = {}, signal?: AbortSignal) {
    const response = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Portfolio": "1" },
        body: JSON.stringify({action, ...fields}),
        signal: signal ?? AbortSignal.timeout(15000),
        cache: "no-store",
    });
    if (response.status === 401 && action !== "login") window.dispatchEvent(new Event("inbox-expired"));
    return response;
}
