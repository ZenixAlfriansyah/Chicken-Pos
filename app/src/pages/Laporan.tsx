import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, Plus, Receipt, Trash2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { addDays, monthEnd, monthStart, num, rupiah, tgl, tglPendek, weekStart } from "../lib/format";
import type { Expense, Qty, Report } from "../types";
import { Btn, Card, Confirm, Empty, ErrorBox, Field, IconBtn, PageHeader, Sheet, Skeleton, cx, useToast } from "../components/ui";
import { BarChart } from "../components/BarChart";
import { SyncStatus } from "../components/Chrome";
import { StatusBadge } from "./Riwayat";
import { useMeta } from "../lib/sync";

type Preset = "today" | "yesterday" | "week" | "lastweek" | "month" | "lastmonth" | "custom";
const PRESETS: [Preset, string][] = [["today", "Hari ini"], ["yesterday", "Kemarin"], ["week", "Minggu ini"], ["lastweek", "Minggu lalu"], ["month", "Bulan ini"], ["lastmonth", "Bulan sebelumnya"], ["custom", "Pilih tanggal"]];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function rangeOf(p: Preset, today: string): [string, string] {
  const ws = weekStart(today), pm = addDays(monthStart(today), -1);
  switch (p) {
    case "today": return [today, today];
    case "yesterday": return [addDays(today, -1), addDays(today, -1)];
    case "week": return [ws, today];
    case "lastweek": return [addDays(ws, -7), addDays(ws, -1)];
    case "month": return [monthStart(today), today];
    case "lastmonth": return [monthStart(pm), monthEnd(pm)];
    default: return [today, today];
  }
}
const bucketLabel = (b: string, g: string) => g === "month" ? `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(2, 4)}` : tglPendek(b);

export default function Laporan({ onOpenDay }: { onOpenDay: (d: string) => void }) {
  const today = useMeta().data?.today;
  const [preset, setPreset] = useState<Preset>("week");
  const [custom, setCustom] = useState<[string, string] | null>(null);
  const [group, setGroup] = useState<"day" | "week" | "month">("day");
  const header = <PageHeader title="Laporan" right={<SyncStatus />} />;
  if (!today) return <>{header}<div className="space-y-3 px-4"><Skeleton className="h-12" /><Skeleton className="h-48" /></div></>;
  const [from, to] = preset === "custom" ? (custom ?? [today, today]) : rangeOf(preset, today);

  return (
    <>
      {header}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3" role="tablist" aria-label="Periode">
        {PRESETS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={preset === id} onClick={() => { setPreset(id); if (id === "custom" && !custom) setCustom([today, today]); }}
            className={cx("min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-transform active:scale-95", preset === id ? "border-ink bg-ink text-white" : "border-line bg-white")}>{label}</button>
        ))}
      </div>
      {preset === "custom" && custom && (
        <div className="grid grid-cols-2 gap-3 px-4 pb-3">
          <Field label="Dari"><input className="field" type="date" value={custom[0]} max={custom[1]} onChange={(e) => e.target.value && setCustom([e.target.value, custom[1]])} /></Field>
          <Field label="Sampai"><input className="field" type="date" value={custom[1]} min={custom[0]} onChange={(e) => e.target.value && setCustom([custom[0], e.target.value])} /></Field>
        </div>
      )}
      <Body from={from} to={to} group={group} setGroup={setGroup} today={today} onOpenDay={onOpenDay} />
    </>
  );
}

function Body({ from, to, group, setGroup, today, onOpenDay }: { from: string; to: string; group: "day" | "week" | "month"; setGroup: (g: "day" | "week" | "month") => void; today: string; onOpenDay: (d: string) => void }) {
  const q = useQuery({ queryKey: ["report", from, to, group], queryFn: () => api<Report>(`/reports?from=${from}&to=${to}&group=${group}`) });
  if (q.isError) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <div className="space-y-3 px-4"><Skeleton className="h-32" /><Skeleton className="h-44" /></div>;
  const r = q.data, s = r.summary;
  const label = from === to ? tgl(from) : `${tgl(from)} – ${tgl(to)}`;

  return (
    <div className="space-y-3 px-4 pb-6">
      <p className="text-sm text-mute">{label}</p>
      {s.txCount === 0 ? (
        <Card><Empty icon={<BarChart3 className="size-7" />} title="Belum ada data" text="Belum ada penjualan pada periode ini. Coba pilih periode lain." /></Card>
      ) : (
        <>
          <section className="rounded-card bg-primary p-4" aria-label="Total pendapatan">
            <p className="text-[13px] font-semibold">Total pendapatan</p>
            <p className="num font-display text-[34px] font-extrabold leading-tight">{rupiah(s.revenue)}</p>
          </section>
          <div className="grid grid-cols-2 gap-3">
            {[["Transaksi", num(s.txCount)], ["Produk utama terjual", num(s.mainQty)], ["Addon terjual", num(s.addonQty)], ["Rata-rata transaksi", rupiah(s.avgTx)]].map(([k, v]) => (
              <Card key={k} className="!p-3.5"><p className="text-xs font-semibold text-mute">{k}</p><p className="num font-display text-xl font-extrabold">{v}</p></Card>
            ))}
          </div>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Grafik penjualan</h2>
              <div className="flex rounded-xl bg-paper p-1" role="tablist" aria-label="Pengelompokan">
                {([["day", "Harian"], ["week", "Mingguan"], ["month", "Bulanan"]] as const).map(([id, l]) => (
                  <button key={id} role="tab" aria-selected={group === id} onClick={() => setGroup(id)}
                    className={cx("min-h-9 rounded-lg px-2.5 text-xs font-bold", group === id ? "bg-white shadow-sm" : "text-mute")}>{l}</button>
                ))}
              </div>
            </div>
            <BarChart label={`Pendapatan ${group === "day" ? "harian" : group === "week" ? "mingguan" : "bulanan"}`} data={r.series.map((x) => ({ label: bucketLabel(x.bucket, group), value: x.revenue }))} />
          </Card>

          <Card>
            <h2 className="mb-2 font-display text-lg font-bold">Untung rugi</h2>
            <Row k="Pendapatan" v={rupiah(s.revenue)} />
            <Row k="Total modal" v={s.cogs === null ? "Belum lengkap" : rupiah(s.cogs)} dim={s.cogs === null} />
            <Row k="Keuntungan kotor" v={s.grossProfit === null ? "Belum lengkap" : rupiah(s.grossProfit)} dim={s.grossProfit === null} />
            <Row k="Pengeluaran operasional" v={rupiah(s.expenses)} />
            <Row k="Keuntungan bersih" v={s.netProfit === null ? "Belum lengkap" : rupiah(s.netProfit)} dim={s.netProfit === null} strong />
            {s.profitNote && <p className="mt-2 rounded-xl bg-warn/15 p-3 text-sm">{s.profitNote}</p>}
          </Card>

          <Rank title="Produk terlaris" rows={r.topProducts} />
          <Rank title="Addon terlaris" rows={r.topAddons} />

          <Card>
            <h2 className="mb-1 font-display text-lg font-bold">Riwayat rekap</h2>
            <ul className="divide-y divide-line">
              {r.recaps.map((d) => (
                <li key={d.date}>
                  <button type="button" onClick={() => onOpenDay(d.date)} className="flex min-h-14 w-full items-center justify-between gap-2 py-2 text-left">
                    <span><span className="block font-semibold">{tgl(d.date)}</span><span className="num text-sm text-mute">{rupiah(d.revenue)}</span></span>
                    <StatusBadge status={d.status} />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
      <Expenses from={from} to={to} today={today} />
    </div>
  );
}

const Row = ({ k, v, dim, strong }: { k: string; v: string; dim?: boolean; strong?: boolean }) => (
  <div className={cx("flex justify-between gap-3 border-b border-line py-2.5 last:border-0", strong && "font-bold")}>
    <span>{k}</span><span className={cx("num", dim && "font-medium text-mute")}>{v}</span>
  </div>
);

function Rank({ title, rows }: { title: string; rows: Qty[] }) {
  const max = Math.max(...rows.map((x) => x.qty), 1);
  return (
    <Card>
      <h2 className="mb-2 font-display text-lg font-bold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-mute">Belum ada.</p> : (
        <ol className="space-y-2.5">
          {rows.map((x, i) => (
            <li key={x.id}>
              <div className="flex justify-between text-sm font-semibold"><span>{i + 1}. {x.name}</span><span className="num">{num(x.qty)}</span></div>
              <div className="mt-1 h-2 rounded-full bg-paper"><div className="h-2 rounded-full bg-gold" style={{ width: `${(x.qty / max) * 100}%` }} /></div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function Expenses({ from, to, today }: { from: string; to: string; today: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["expenses", from, to], queryFn: () => api<Expense[]>(`/expenses?from=${from}&to=${to}`) });
  const [add, setAdd] = useState(false);
  const [del, setDel] = useState<Expense | null>(null);
  const refresh = () => qc.invalidateQueries({ predicate: (x) => x.queryKey[0] !== "meta" });
  const rm = useMutation({
    mutationFn: (e: Expense) => api(`/expenses/${e.id}`, { method: "DELETE" }),
    onSuccess: () => { setDel(null); toast("Pengeluaran dihapus"); refresh(); },
    onError: (e) => { setDel(null); toast(e instanceof ApiError ? e.message : "Gagal menghapus", "error"); },
  });
  return (
    <Card>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">Pengeluaran operasional</h2>
        <Btn variant="soft" className="!min-h-11" onClick={() => setAdd(true)}><Plus className="size-4" />Catat</Btn>
      </div>
      {!q.data ? <Skeleton className="h-12" /> : q.data.length === 0 ? (
        <Empty icon={<Receipt className="size-6" />} title="Belum ada pengeluaran" text="Catat minyak, tepung, gas, atau kemasan agar keuntungan bersih akurat." />
      ) : (
        <ul className="divide-y divide-line">
          {q.data.map((e) => (
            <li key={e.id} className="flex items-center gap-1 py-2">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{e.name}</p><p className="num text-sm text-mute">{tgl(e.date)}{e.note ? ` · ${e.note}` : ""}</p></div>
              <span className="num font-bold">{rupiah(e.amount)}</span>
              <IconBtn label={`Hapus ${e.name}`} className="text-bad" onClick={() => setDel(e)}><Trash2 className="size-[18px]" /></IconBtn>
            </li>
          ))}
        </ul>
      )}
      {add && <ExpenseForm today={today} onClose={() => setAdd(false)} onSaved={() => { setAdd(false); refresh(); }} />}
      <Confirm open={!!del} danger title="Hapus pengeluaran?" action="Hapus" loading={rm.isPending} onClose={() => setDel(null)} onConfirm={() => del && rm.mutate(del)}
        text={<>“{del?.name}” sebesar {del && rupiah(del.amount)} akan dihapus dari laporan.</>} />
    </Card>
  );
}

function ExpenseForm({ today, onClose, onSaved }: { today: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(""), [amount, setAmount] = useState(""), [date, setDate] = useState(today), [note, setNote] = useState(""), [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => api("/expenses", { method: "POST", body: { name, amount: Number(amount), date, note } }),
    onSuccess: () => { toast("Pengeluaran dicatat"); onSaved(); },
    onError: (e) => setErr(e instanceof ApiError ? e.message : "Gagal menyimpan"),
  });
  const submit = () => {
    if (!name.trim()) return setErr("Nama pengeluaran wajib diisi.");
    if (!amount || Number(amount) < 1) return setErr("Nominal harus lebih dari 0.");
    setErr(""); save.mutate();
  };
  return (
    <Sheet open onClose={onClose} title="Catat pengeluaran">
      <div className="space-y-4">
        <Field label="Nama pengeluaran"><input className="field" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Minyak goreng" /></Field>
        <Field label="Nominal (Rp)"><input className="field num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="Tanggal"><input className="field" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
        <Field label="Catatan, opsional"><input className="field" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></Field>
        {err && <p role="alert" className="rounded-xl bg-bad/10 px-3.5 py-3 text-sm font-semibold text-bad">{err}</p>}
        <Btn variant="dark" block loading={save.isPending} onClick={submit}>Simpan pengeluaran</Btn>
      </div>
    </Sheet>
  );
}
