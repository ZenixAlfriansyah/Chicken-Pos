import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Minus, Settings, Target } from "lucide-react";
import { api } from "../lib/api";
import { hariTgl, num, rupiah, tglPendek } from "../lib/format";
import type { Dash } from "../types";
import { Btn, Card, ErrorBox, IconBtn, PageHeader, Skeleton } from "../components/ui";
import { Donut, TIERS } from "../components/Donut";
import { SyncStatus } from "../components/Chrome";

function useCountUp(value: number) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(value); from.current = value; return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min((t - start) / 800, 1), e = 1 - Math.pow(1 - k, 4);
      setV(a + (value - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return Math.round(v);
}

export default function Dashboard({ onSettings }: { onSettings: () => void }) {
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dash>("/dashboard") });
  const d = q.data;
  const rev = useCountUp(d?.revenue ?? 0);
  const qty = useCountUp(d?.qty ?? 0);

  const header = (
    <PageHeader title={d?.storeName || "Dashboard"} sub={d ? hariTgl(d.today) : "Memuat…"}
      right={<><SyncStatus /><IconBtn label="Pengaturan" onClick={onSettings}><Settings className="size-5" /></IconBtn></>} />
  );
  if (q.isError) return <>{header}<ErrorBox error={q.error} onRetry={() => q.refetch()} /></>;
  if (!d) return (
    <>{header}<div className="space-y-3 px-4"><div className="grid grid-cols-2 gap-3"><Skeleton className="h-[116px]" /><Skeleton className="h-[116px]" /></div><Skeleton className="h-[250px]" /></div></>
  );

  const delta = d.deltaPct;
  const DeltaIcon = delta === null || Math.abs(delta) < 0.5 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  const deltaText = delta === null ? "Belum ada pembanding" : `${delta > 0 ? "+" : ""}${Math.round(delta)}% dari minggu lalu`;
  const noTarget = d.status === "belum_diatur";
  const empty = d.txCount === 0;
  const tierInfo = TIERS.find((t) => t.key === d.status);
  const centerTitle = noTarget ? "Target belum diatur" : empty ? "Belum ada transaksi" : tierInfo!.label;
  const pctText = d.pct === null ? undefined : `${Math.round(d.pct)}%`;

  return (
    <>
      {header}
      <div className="space-y-3 px-4 pb-6">
        <div className="grid grid-cols-2 gap-3">
          <section className="rounded-card bg-primary p-3.5" aria-label="Pendapatan mingguan">
            <p className="text-[13px] font-semibold">Pendapatan mingguan</p>
            <p className="num mt-2 whitespace-nowrap font-display text-[clamp(1.1rem,5.6vw,1.55rem)] font-extrabold leading-none tracking-tight">{rupiah(rev)}</p>
            <p className="mt-3 flex items-start gap-1 text-xs font-semibold leading-snug"><DeltaIcon className="mt-px size-4 shrink-0" />{deltaText}</p>
          </section>
          <section className="rounded-card bg-gold p-3.5" aria-label="Stok terjual minggu ini">
            <p className="text-[13px] font-semibold">Stok terjual minggu ini</p>
            <p className="num mt-2 font-display text-[clamp(1.1rem,5.6vw,1.55rem)] font-extrabold leading-none">{num(qty)} <span className="text-base font-bold">Produk</span></p>
            <p className="mt-3 text-xs font-semibold leading-snug">{d.txCount} transaksi, {tglPendek(d.weekStart)} – {tglPendek(d.weekEnd)}</p>
          </section>
        </div>

        <Card>
          <h2 className="text-[13px] font-bold uppercase tracking-wide">Performa penjualan mingguan</h2>
          <div className="mt-3 flex items-center gap-4">
            <Donut pct={d.pct} status={d.status} title={centerTitle} sub={noTarget || empty ? undefined : pctText} />
            <ul className="min-w-0 flex-1 space-y-2.5">
              {TIERS.map((t) => {
                const on = !noTarget && !empty && d.status === t.key;
                return (
                  <li key={t.key} className={on ? "" : "opacity-60"}>
                    <div className="flex items-center gap-2">
                      <span className="size-3 shrink-0 rounded-full" style={{ background: t.color }} />
                      <span className={`truncate text-[13px] ${on ? "font-extrabold" : "font-semibold"}`}>{t.label}</span>
                    </div>
                    <p className="ml-5 text-[11px] text-mute">{t.range}</p>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="mt-4 border-t border-line pt-3 text-sm">
            {noTarget ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-mute">Atur target pendapatan mingguan agar performa bisa dinilai.</p>
                <Btn variant="soft" onClick={onSettings} className="shrink-0"><Target className="size-4" />Atur target</Btn>
              </div>
            ) : empty ? (
              <p className="text-mute">Belum ada transaksi minggu ini. Target: <b className="num text-ink">{rupiah(d.target)}</b></p>
            ) : (
              <p className="text-mute"><b className="num text-ink">{rupiah(d.revenue)}</b> dari target <b className="num text-ink">{rupiah(d.target)}</b></p>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
