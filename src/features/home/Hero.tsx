import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { profile } from "../../data/profile";
import { projects, projectPath } from "../../data/projects";
import ResumeDownload from "../../shared/components/ResumeDownload";
import Wallpaper from "../../shared/components/Wallpaper";
import { TextLoop } from "../../shared/motion/text-loop";
import { RevealGroup, RevealText } from "../../shared/motion/Reveal";
import { useMotionOK } from "../../shared/motion/useMotionOK";

// The three findings themselves stay stated flat — they are the thesis, and a
// ticker cycling them would make the site's central claim harder to read, not
// easier. The one looping thing in this viewport is the role line below, which
// cycles copy that would otherwise only ever show one of its two forms.
// Drawn from projects that are actually on the wall. Two of the previous three
// were demoted below it, so the hero was quoting findings a visitor then
// couldn't find when they clicked through.
const OPENERS = [
    "Customer Segmentation Platform",
    "Healthcare Readmission Analytics",
    "A/B Testing Analytics",
];

const ROLES = [profile.roleShort, profile.specialism];

const findings = OPENERS.map((title) => projects.find((p) => p.title === title)).filter(
    (p): p is (typeof projects)[number] => Boolean(p?.story),
);

export default function Hero() {
    const motionOK = useMotionOK();

    return (
        <section className="relative overflow-hidden">
            <Wallpaper name="porch" position="top" priority />
            <div className="daylight" aria-hidden="true" />

            {/* `min-w-0` on both columns is load-bearing, not defensive. A grid
                item defaults to `min-width: auto`, so it refuses to shrink below
                its content's min-content width — and the nowrap eyebrow below
                made that 440px. The single-column mobile track inflated to match,
                both columns rendered 485px wide inside a 320px content box, and
                this section's `overflow-hidden` clipped the difference instead of
                scrolling: text cut off on the right on every phone, and the
                findings column visibly out of line with everything above it. */}
            <div className="shell relative z-10 grid gap-10 sm:gap-16 py-20 sm:py-28 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start lg:gap-20">
                <div className="min-w-0">
                    {/* A div, not a p: TextLoop wraps itself in a div, which is
                        invalid inside a p and made React re-parent it — the two
                        roles stacked on separate lines instead of cross-fading.
                        The cycling half sits last so its changing width shoves
                        nothing, and it stays on one line from `sm` up. Below that
                        the two halves stack — 'Andhra Pradesh, IN' plus the longer
                        role is 440px of unbreakable text, which no phone has. The
                        middot only separates things that share a line. */}
                    <div className="eyebrow mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap">
                        <span className="whitespace-nowrap">{profile.locationShort}</span>
                        <span aria-hidden="true" className="hidden sm:inline">·</span>
                        {motionOK ? (
                            <TextLoop interval={3.4}>
                                {ROLES.map((r) => (
                                    <span key={r}>{r}</span>
                                ))}
                            </TextLoop>
                        ) : (
                            <span>{profile.roleShort}</span>
                        )}
                    </div>

                    <RevealText
                        as="h1"
                        per="char"
                        preset="fade-in-blur"
                        speedReveal={1.4}
                        className="max-w-[12ch] font-display text-hero font-extrabold"
                    >
                        Data science for decisions.
                    </RevealText>

                    <RevealText
                        as="p"
                        per="word"
                        preset="fade"
                        delay={0.35}
                        speedReveal={2.2}
                        className="mt-8 max-w-readable text-lg leading-relaxed text-ink-soft"
                    >
                        {"I'm Sai Kushal. I build models, dashboards and data pipelines that help teams decide what to ship, where to invest and when to change course."}
                    </RevealText>

                    <div className="mt-10 flex flex-wrap items-center gap-4">
                        <Link
                            to="/projects"
                            className="inline-flex items-center gap-2 rounded-pill bg-ink px-6 py-3.5 font-mono text-xs uppercase tracking-widest text-surface transition-opacity duration-150 hover:opacity-85"
                        >
                            See the work
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <Link
                            to="/contact"
                            className="inline-flex items-center gap-2 rounded-pill border border-line px-6 py-3.5 font-mono text-xs uppercase tracking-widest text-ink transition-colors duration-150 hover:border-sun/60 hover:text-sun"
                        >
                            Get in touch
                        </Link>
                    </div>

                    <div className="mt-8 sm:mt-14">
                        <ResumeDownload />
                    </div>
                </div>

                {/* Three real findings, stated flat. This is the thesis of the whole
                    site, so it sits level with the headline rather than under it. */}
                <div className="min-w-0 rounded-card border border-line bg-card/95 p-5 shadow-raking sm:p-7 lg:mt-1">
                    <p className="eyebrow mb-4">Three findings · Explore the work</p>
                    <RevealGroup preset="blur-slide" className="divide-y divide-line border-y border-line">
                        {findings.map((p) => (
                            <Link key={p.title} to={projectPath(p)} className="group block rounded-sm py-4 hover:underline decoration-sun/60 underline-offset-4">
                                <p className="font-display text-2xl font-bold text-sun">
                                    {p.story!.metric}
                                </p>
                                <p className="mt-2 font-prose italic leading-snug text-ink">
                                    {p.story!.hook}
                                </p>
                                <p className="mt-2 font-mono text-[0.7rem] uppercase tracking-widest text-ink-faint">
                                    {p.title} <ArrowRight className="inline h-4 w-4 text-sun transition-transform group-hover:translate-x-1" aria-hidden="true" />
                                </p>
                            </Link>
                        ))}
                    </RevealGroup>
                </div>
            </div>
        </section>
    );
}
