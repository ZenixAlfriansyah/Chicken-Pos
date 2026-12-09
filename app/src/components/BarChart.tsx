import { num } from "../lib/format";

export function BarChart({ data, label }: { data: { label: string; value: number }[]; label: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const W = Math.max(data.length * 44, 280), H = 140;
  return (
    <div className="no-scrollbar overflow-x-auto">
      <svg width={W} height={H + 26} role="img" aria-label={label}>
        {data.map((d, i) => {
          const h = Math.max((d.value / max) * (H - 18), d.value > 0 ? 3 : 0);
          const x = i * 44 + 6;
          return (
            <g key={d.label + i}>
              <rect x={x} y={H - h} width="32" height={h} rx="6" fill={d.value === max && d.value > 0 ? "#E8751A" : "#F5A524"} />
              {d.value === max && d.value > 0 && <text x={x + 16} y={H - h - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#2B2623">{num(d.value / 1000)}rb</text>}
              <text x={x + 16} y={H + 16} textAnchor="middle" fontSize="10" fill="#7A736C">{d.label}</text>
            </g>
          );
        })}
        <line x1="0" y1={H} x2={W} y2={H} stroke="#E7E3DE" />
      </svg>
    </div>
  );
}
