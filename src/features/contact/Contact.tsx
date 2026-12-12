import { configured, request } from "../../lib/backend";
import { useState, useRef } from "react";
import { Mail, MapPin, Send, Loader2, Check } from "lucide-react";
import { profile } from "../../data/profile";
import Section from "../../shared/components/Section";
import ResumeDownload from "../../shared/components/ResumeDownload";
import { TextMorph } from "../../shared/motion/text-morph";
import { useMotionOK } from "../../shared/motion/useMotionOK";

type Status = "idle" | "sending" | "sent" | "error";

export default function Contact() {
    const [message, setMessage] = useState("");
    const [status, setStatus] = useState<Status>("idle");
    const [error, setError] = useState("");
    const motionOK = useMotionOK();

    const pending = useRef(false);
    const [copyHint, setCopyHint] = useState("");
    const emailDraft = "mailto:" + profile.email + "?subject=Portfolio%20note&body=" + encodeURIComponent(message.trim());

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(message.trim());
            setCopyHint("Copied. Paste your note into your email app.");
        } catch {
            document.querySelector<HTMLTextAreaElement>("#note")?.select();
            setCopyHint("Select Copy, then paste into your email app.");
        }
    };

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        if (pending.current) return;
        const draft = message.trim();
        if (!draft) {
            setStatus("error");
            setError("Write a note first.");
            return;
        }
        if (!configured) {
            window.location.href = emailDraft;
            setCopyHint("Send the draft in your email app. If it didn't open, copy your note below.");
            return;
        }
        pending.current = true;
        setStatus("sending");
        setCopyHint("");
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 12000);
        try {
            const result = await request("note", { message: draft }, controller.signal);
            if (result.status === 429) {
                setStatus("error");
                setError("The note limit has been reached. Please email your draft or try again later.");
                return;
            }
            if (result.status !== 201) throw Error("Delivery failed");
            setStatus("sent");
            setMessage("");
        } catch {
            setStatus("error");
            setError("Delivery couldn't be confirmed. Your draft is here. Try again or send it by email.");
        } finally {
            clearTimeout(timer);
            pending.current = false;
        }
    };

    return (
        <Section
            id="contact"
            eyebrow="Contact"
            title={configured ? "Leave a note, or just email me." : "Send me an email."}
            lede={configured
                ? "Include your email if you’d like a reply. Each IP address can send up to three notes in 24 hours."
                : "Write your note here, then send it in your email app. You can also copy it and email me directly."}
        >
            <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <form onSubmit={send} className="card-surface p-6 sm:p-8">
                    <label
                        htmlFor="note"
                        className="eyebrow mb-4 block"
                    >
                        Your note
                    </label>
                    <textarea
                        id="note"
                        value={message}
                        readOnly={status === "sending"}
                        aria-describedby="note-count"
                        onChange={(e) => {
                            setMessage(e.target.value);
                            setCopyHint("");
                            if (status !== "idle") setStatus("idle");
                        }}
                        rows={6}
                        maxLength={2000}
                        placeholder="A question, a role or feedback on a project…"
                        className="w-full resize-y rounded-card border border-line bg-surface px-4 py-3 text-ink placeholder:text-ink-faint focus:border-sun focus:outline-none"
                    />

                    <p id="note-count" className="mt-2 text-right font-mono text-xs text-ink-faint">{message.length} / 2000</p>
                    <div className="mt-5 flex flex-wrap items-center gap-4">
                        <button
                            type="submit"
                            disabled={status === "sending"}
                            className="inline-flex items-center gap-2 rounded-pill bg-ink px-6 py-3 font-mono text-xs uppercase tracking-widest text-surface transition-opacity duration-150 hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {status === "sending" ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : status === "sent" ? (
                                <Check className="h-4 w-4" aria-hidden="true" />
                            ) : (
                                <Send className="h-4 w-4" aria-hidden="true" />
                            )}
                            {/* The label morphs between states rather than
                                cutting, so the button reads as one thing
                                changing rather than three different buttons.
                                TextMorph animates layout from JS, which the CSS
                                reduced-motion rule can't reach — hence the gate. */}
                            {(() => {
                                const label =
                                    status === "sending"
                                        ? "Sending"
                                        : status === "sent"
                                          ? "Sent"
                                          : configured ? "Send note" : "Open email app";
                                return motionOK ? (
                                    <TextMorph as="span">{label}</TextMorph>
                                ) : (
                                    <span>{label}</span>
                                );
                            })()}
                        </button>

                        {message.trim() && status !== "sending" && (
                            <>
                                {configured && <a href={emailDraft} className="text-sm font-semibold text-sun underline">Email draft</a>}
                                <button type="button" onClick={copy} className="text-sm font-semibold text-sun underline">Copy note</button>
                            </>
                        )}
                        <span
                            role="status"
                            aria-live="polite"
                            className={`text-sm ${status === "error" ? "text-ember" : "text-ink-soft"}`}
                        >
                            {status === "sent" && "Delivered. Thanks for reading."}
                            {status === "error" && error} {copyHint}
                        </span>
                    </div>
                </form>

                <div className="space-y-10">
                    <div className="space-y-4">
                        <a
                            href={`mailto:${profile.email}`}
                            className="group flex items-center gap-4 border-b border-line pb-4 transition-colors duration-150"
                        >
                            <Mail className="h-4 w-4 text-ink-faint transition-colors group-hover:text-sun" aria-hidden="true" />
                            <span>
                                <span className="eyebrow block">Email</span>
                                <span className="mt-1 block text-ink transition-colors group-hover:text-sun">
                                    {profile.email}
                                </span>
                            </span>
                        </a>

                        <div className="flex items-center gap-4 border-b border-line pb-4">
                            <MapPin className="h-4 w-4 text-ink-faint" aria-hidden="true" />
                            <span>
                                <span className="eyebrow block">Based in</span>
                                <span className="mt-1 block text-ink">{profile.location}</span>
                            </span>
                        </div>
                    </div>

                    <ResumeDownload compact />
                </div>
            </div>
        </Section>
    );
}
