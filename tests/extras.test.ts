import { describe, expect, it } from "vitest";
import { classifyFrame, isTooClose } from "@/lib/focus/classifier";
import { SessionAccumulator } from "@/lib/focus/session";
import { taskStats } from "@/lib/analytics/aggregate";
import { toCsv } from "@/lib/storage/export";

const f = { faceCount: 1, yaw: 0, pitch: 0, gazeX: 0, gazeY: 0, closure: 0, brightness: 120, contrast: 40, faceSize: 0.3, phone: true };
const s = { sensitivity: 1, graceSec: 1.5, lookDownIsFocused: false };

describe("extra features", () => {
  it("treats a visible phone as a distraction, even without a face", () => {
    expect(classifyFrame(f, null, s).state).toBe("phone");
    expect(classifyFrame({ ...f, faceCount: 0 }, null, s).state).toBe("phone");
    expect(classifyFrame({ ...f, faceCount: 0, brightness: 3 }, null, s).state).toBe("camera_blocked");
  });
  it("counts separate pickups", () => {
    const a = new SessionAccumulator("free", 0);
    a.add("phone", 1000, 1000); a.add("phone", 1000, 2000); a.add("focused", 1000, 3000); a.add("phone", 1000, 4000);
    expect(a.record.phonePickups).toBe(2);
    expect(a.record.breakdown.phone).toBe(3000);
    expect(a.record.distractedMs).toBe(3000);
  });
  it("compares face size with the calibrated size", () => {
    const cal = { yaw: 0, pitch: 0, gazeX: 0, gazeY: 0, range: null, createdAt: 0, faceSize: 0.25 };
    expect(isTooClose(0.3, cal)).toBe(false);
    expect(isTooClose(0.36, cal)).toBe(true);
    expect(isTooClose(0.4, null)).toBe(false);
  });
  it("groups tasks ignoring case and neutralises formulas in CSV", () => {
    const mk = (task: string) => {
      const a = new SessionAccumulator("free", 0);
      a.add("focused", 5000, 5000);
      return { ...a.record, task };
    };
    expect(taskStats([mk("Maths"), mk("maths "), mk("")]).map((t) => [t.name, t.sessions])).toEqual([["maths", 2]]);
    expect(toCsv([mk("=1+1")])).toContain(",'=1+1,");
  });
});
