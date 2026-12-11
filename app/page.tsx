import Link from "next/link";
import { ArrowRight, BarChart3, BellRing, Camera, Crosshair, Eye, Lock, ScanFace, Timer, Trophy } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { Viewfinder } from "@/components/landing/Viewfinder";

const FEATURES = [
  [ScanFace, "Live attention status", "Face presence, head turns, off-screen gaze and closed eyes, smoothed so a blink does not count against you."],
  [Crosshair, "Personal calibration", "Teach it where your screen is. Thresholds are measured from your own camera angle."],
  [Timer, "Timer with tracking", "Pomodoro, 50-minute deep work and custom blocks, with breaks excluded from your score."],
  [BarChart3, "Honest analytics", "Daily and weekly trends built only from sessions you recorded. No sample data."],
  [BellRing, "Gentle alerts", "A quiet nudge after a distraction lasts longer than the limit you choose."],
  [Trophy, "Goals and streaks", "A daily focus target, uninterrupted streaks and achievements you earn."],
] as const;

const STEPS = [
  [Camera, "Allow the camera", "Nothing starts until you press the button and approve the browser prompt."],
  [Crosshair, "Calibrate", "Look at a few dots for about ten seconds so the estimate fits your setup."],
  [Eye, "Work", "Watch your status live, or leave it running and read the report afterwards."],
] as const;

export default function Landing() {
  return (
    <div className="overflow-x-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Brand />
        <nav className="flex items-center gap-4 text-sm font-semibold">
          <a href="#how" className="text-muted hover:text-fg hidden sm:block">How it works</a>
          <a href="#privacy" className="text-muted hover:text-fg hidden sm:block">Privacy</a>
          <Link href="/dashboard" className="btn">Open app</Link>
        </nav>
      </header>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-12 lg:grid-cols-[1.1fr_.9fr] lg:py-24">
          <div className="rise">
            <p className="text-accent text-sm font-bold">AI attention and productivity tracking</p>
            <h1 className="mt-4 text-4xl leading-[1.08] font-semibold sm:text-6xl">Your eyes reveal<br />your focus.</h1>
            <p className="text-muted mt-6 max-w-lg text-lg">FOCUSORA AI uses your webcam to estimate when you are facing your work and when you drift, then turns that into clear session reports. All of it runs inside your browser.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/monitor" className="btn btn-primary !px-6">Start tracking <ArrowRight size={16} aria-hidden /></Link>
              <a href="#how" className="btn">See how it works</a>
            </div>
            <p className="text-muted mt-5 flex items-center gap-2 text-sm"><Lock size={14} className="text-accent" aria-hidden />No account. No uploads. No API key.</p>
          </div>
          <Viewfinder />
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="max-w-md text-3xl font-semibold">Everything between pressing start and knowing how it went.</h2>
          <div className="border-line mt-10 grid gap-px overflow-hidden rounded-2xl border bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([Icon, title, body]) => (
              <article key={title} className="bg-surface p-6">
                <Icon className="text-accent" size={22} aria-hidden />
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="text-muted mt-2 text-sm">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-16">
          <h2 className="text-3xl font-semibold">How it works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map(([Icon, title, body], i) => (
              <li key={title} className="card p-6">
                <div className="flex items-center justify-between">
                  <Icon className="text-accent-2" size={22} aria-hidden />
                  <span className="font-display text-muted text-sm">{i + 1} of 3</span>
                </div>
                <h3 className="mt-5 font-semibold">{title}</h3>
                <p className="text-muted mt-2 text-sm">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="privacy" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-16">
          <div className="card grid gap-8 p-7 sm:p-10 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-semibold">Your camera stays yours.</h2>
              <p className="text-muted mt-4">Frames are processed on your device and thrown away. Only numbers such as durations and counts are saved, in your own browser.</p>
              <Link href="/privacy" className="btn mt-6">Read the privacy details</Link>
            </div>
            <ul className="space-y-4 text-sm">
              {["No video uploaded or recorded", "No screenshots stored", "No facial recognition or identity matching", "Export or delete your data whenever you like"].map((t) => (
                <li key={t} className="border-line flex items-center gap-3 border-b pb-4 last:border-0"><Lock size={16} className="text-accent" aria-hidden />{t}</li>
              ))}
            </ul>
          </div>
          <p className="text-muted mt-5 max-w-2xl text-sm">Webcam gaze estimation is approximate. Treat the focus score as a guide to your own habits, not as a measure of concentration.</p>
        </section>
      </main>
      <footer className="border-line mt-10 border-t">
        <div className="text-muted mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm">
          <Brand />
          <p>Your Eyes Reveal Your Focus.</p>
          <div className="flex gap-4"><Link href="/privacy">Privacy</Link><Link href="/dashboard">Dashboard</Link></div>
        </div>
      </footer>
    </div>
  );
}
