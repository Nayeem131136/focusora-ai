import { STATE_META } from "@/lib/utils/states";

/** A schematic of what the tracker looks for. It is an illustration, not live output. */
export function Viewfinder() {
  const eye = (cx: number) => (
    <g>
      <path d={`M${cx - 30} 150 Q${cx} 130 ${cx + 30} 150 Q${cx} 168 ${cx - 30} 150Z`} fill="none" stroke="var(--accent)" strokeWidth="1.5" />
      <circle cx={cx} cy="149" r="10" fill="none" stroke="var(--accent-2)" strokeWidth="1.5" />
      <circle cx={cx} cy="149" r="3.5" fill="var(--accent-2)" />
    </g>
  );
  return (
    <figure className="card relative mx-auto w-full max-w-md p-4" style={{ boxShadow: "0 40px 90px -45px color-mix(in srgb, var(--accent) 40%, transparent)" }}>
      <svg viewBox="0 0 360 340" className="w-full" role="img" aria-label="Illustration of face and eye landmarks inside a camera frame">
        <path d="M20 60V30a10 10 0 0 1 10-10h30M300 20h30a10 10 0 0 1 10 10v30M340 280v30a10 10 0 0 1-10 10h-30M60 320H30a10 10 0 0 1-10-10v-30" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="180" cy="172" rx="94" ry="124" fill="none" stroke="var(--muted)" strokeOpacity=".45" strokeDasharray="2 7" strokeWidth="2" />
        {eye(142)}
        {eye(218)}
        <path d="M180 160v48l-12 8M146 244q34 20 68 0" fill="none" stroke="var(--muted)" strokeOpacity=".55" strokeWidth="1.5" />
        <line className="scan" x1="62" x2="298" y1="92" y2="92" stroke="var(--accent-2)" strokeOpacity=".6" />
      </svg>
      <figcaption className="border-line mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 border-t pt-3 text-xs font-semibold">
        {(["focused", "looking_away", "no_face"] as const).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: STATE_META[s].color }} />{STATE_META[s].label}
          </span>
        ))}
        <span className="text-muted w-full text-center font-normal">Illustration</span>
      </figcaption>
    </figure>
  );
}
