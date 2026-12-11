import { STATE_META } from "@/lib/utils/states";
import { clock } from "@/lib/utils/format";
import type { Segment } from "@/types";

export function Timeline({ segments }: { segments: Segment[] }) {
  const end = segments.at(-1)?.to ?? 0;
  if (!end) return <p className="text-muted text-sm">The status timeline appears once a session is running.</p>;
  const seen = [...new Set(segments.map((s) => s.state))];
  return (
    <div>
      <div className="bg-surface-2 relative h-6 overflow-hidden rounded-lg" role="img" aria-label="Status timeline for this session">
        {segments.map((s, i) => (
          <div key={i} title={`${STATE_META[s.state].label} ${clock(s.from)}–${clock(s.to)}`} className="absolute inset-y-0"
            style={{ left: `${(s.from / end) * 100}%`, width: `${((s.to - s.from) / end) * 100}%`, background: STATE_META[s.state].color }} />
        ))}
      </div>
      <div className="text-muted mt-1 flex justify-between text-xs tabular-nums"><span>00:00</span><span>{clock(end)}</span></div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {seen.map((s) => (
          <span key={s} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: STATE_META[s].color }} />{STATE_META[s].label}</span>
        ))}
      </div>
    </div>
  );
}
