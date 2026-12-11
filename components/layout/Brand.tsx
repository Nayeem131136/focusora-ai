import Link from "next/link";

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d="M3 10V6a3 3 0 0 1 3-3h4M22 3h4a3 3 0 0 1 3 3v4M29 22v4a3 3 0 0 1-3 3h-4M10 29H6a3 3 0 0 1-3-3v-4" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M7 16s3.4-5.5 9-5.5S25 16 25 16s-3.4 5.5-9 5.5S7 16 7 16Z" fill="none" stroke="var(--fg)" strokeWidth="1.8" />
      <circle cx="16" cy="16" r="3" fill="var(--accent-2)" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="font-display flex items-center gap-2.5 text-[15px] font-semibold tracking-wide">
      <Mark />
      <span>FOCUSORA <span className="text-accent">AI</span></span>
    </Link>
  );
}
