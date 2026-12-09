import { useEffect, useState } from "react";
import type { Tier } from "../types";

export const TIERS: { key: Exclude<Tier, "belum_diatur">; label: string; range: string; color: string }[] = [
  { key: "sangat_baik", label: "Sangat Baik", range: "100% atau lebih", color: "#166534" },
  { key: "cukup_baik", label: "Cukup Baik", range: "80–99%", color: "#4ADE80" },
  { key: "baik", label: "Baik", range: "60–79%", color: "#A3E635" },
  { key: "lumayan_buruk", label: "Lumayan Buruk", range: "30–59%", color: "#FACC15" },
  { key: "sangat_buruk", label: "Sangat Buruk", range: "di bawah 30%", color: "#DC2626" },
];

// Cincin = pencapaian pendapatan terhadap target (100% = penuh). Warna = tingkat performa.
export function Donut({ pct, status, title, sub }: { pct: number | null; status: Tier; title: string; sub?: string }) {
  const R = 54, C = 2 * Math.PI * R;
  const color = TIERS.find((t) => t.key === status)?.color ?? "#E7E3DE";
  const target = pct === null ? 0 : Math.min(pct, 100) / 100;
  const [p, setP] = useState(0);
  useEffect(() => { const h = requestAnimationFrame(() => setP(target)); return () => cancelAnimationFrame(h); }, [target]);
  return (
    <div className="relative size-[148px] shrink-0">
      <svg viewBox="0 0 128 128" className="size-full -rotate-90" role="img" aria-label={`${title}${sub ? ", " + sub : ""}`}>
        <circle cx="64" cy="64" r={R} fill="none" stroke="#EFEBE6" strokeWidth="14" />
        <circle cx="64" cy="64" r={R} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - p)}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.16,1,.3,1)" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
        <span className="font-display text-[13px] font-bold uppercase leading-tight">{title}</span>
        {sub && <span className="num mt-1 text-xs text-mute">{sub}</span>}
      </div>
    </div>
  );
}
