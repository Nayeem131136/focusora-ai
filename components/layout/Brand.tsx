import Link from "next/link";

export function Mark({ size = 34 }: { size?: number }) {
  const eye = (cx: number) => (
    <g key={cx} className="logo-blink" style={{ transformOrigin: `${cx}px 100px` }}>
      <path d={`M${cx - 46} 100Q${cx} 62 ${cx + 46} 100Q${cx} 136 ${cx - 46} 100Z`} fill="var(--bg)" stroke="var(--accent)" strokeWidth="6" />
      <circle cx={cx} cy="100" r="14" fill="none" stroke="var(--accent-2)" strokeWidth="6" />
      <circle cx={cx} cy="100" r="6" fill="var(--accent-2)" />
    </g>
  );
  return (
    <svg width={size * 1.2} height={size} viewBox="0 0 240 200" aria-hidden>
      <path d="M20 60V20H60M180 20H220V60M220 140V180H180M60 180H20V140" fill="none" stroke="var(--accent)" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
      {eye(68)}
      {eye(172)}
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
