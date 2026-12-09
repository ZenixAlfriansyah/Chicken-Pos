import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, ClipboardCheck, History, TriangleAlert } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { jam, num, rupiah, tgl, tglJam } from "../lib/format";
import type { DayDetail, DaySummary, DayStatus, Item } from "../types";
import { Btn, Card, Confirm, Empty, ErrorBox, PageHeader, Skeleton, cx, useToast } from "../components/ui";
import { SyncStatus } from "../components/Chrome";
import { useBack } from "../lib/back";
import { useMeta } from "../lib/sync";

export function StatusBadge({ status }: { status: DayStatus }) {
  const m = { open: ["Belum direkap", "bg-warn/20 text-ink"], closed: ["Sudah direkap", "bg-ok/15 text-ok"], needs_recap: ["Rekap ulang", "bg-bad/10 text-bad"] }[status];
  return <span className={cx("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", m[1])}>{m[0]}</span>;
}

export default function Riwayat({ openDate, onOpened }: { openDate: string | null; onOpened: () => void }) {
  const [date, setDate] = useState<string | null>(null);
  useEffect(() => { if (openDate) { setDate(openDate); onOpened(); } }, [openDate]);
  useBack(!!date, () => setDate(null));
  return date ? <Detail date={date} onBack={() => setDate(null)} /> : <List onOpen={setDate} />;
}

function List({ onOpen }: { onOpen: (d: string) => void }) {
  const q = useQuery({ queryKey: ["days"], queryFn: () => api<DaySummary[]>("/days") });
  return (
    <>
      <PageHeader title="Riwayat" sub="Penjualan per tanggal (WIB)" right={<SyncStatus />} />
      {q.isError ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : !q.data ? (
        <div className="space-y-3 px-4"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
      ) : q.data.length === 0 ? (
        <Empty icon={<History className="size-7" />} title="Belum ada penjualan" text="Transaksi yang disimpan dari menu Kasir akan muncul di sini, dikelompokkan per tanggal." />
      ) : (
        <ul className="space-y-3 px-4 pb-6">
          {q.data.map((d) => (
            <li key={d.date}>
              <button type="button" onClick={() => onOpen(d.date)} className="w-full rounded-card border border-line bg-white p-4 text-left transition-transform duration-150 active:scale-[0.98]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[17px] font-bold uppercase leading-tight">Penjualan {tgl(d.date)}</span>
                  <ChevronRight className="size-5 shrink-0 text-mute" />
                </div>
                <div className="num mt-2 flex flex-wrap gap-x-4 text-sm text-mute">
                  <span>{d.txCount} transaksi</span><span>{num(d.mainQty)} produk</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="num font-display text-xl font-extrabold">{rupiah(d.revenue)}</span>
                  <StatusBadge status={d.status} />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Detail({ date, onBack }: { date: string; onBack: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const today = useMeta().data?.today;
  const q = useQuery({ queryKey: ["day", date], queryFn: () => api<DayDetail>(`/days/${date}`) });
  const prods = useQuery({ queryKey: ["products"], queryFn: () => api<Item[]>("/products") });
  const adds = useQuery({ queryKey: ["addons"], queryFn: () => api<Item[]>("/addons") });
  const [ask, setAsk] = useState(false);
  const close = useMutation({
    mutationFn: () => api<{ correction?: boolean; alreadyClosed?: boolean }>(`/days/${date}/close`, { method: "POST" }),
    onSuccess: (r) => {
      setAsk(false);
      toast(r.alreadyClosed ? "Tanggal ini sudah direkap" : r.correction ? "Rekap diperbarui (koreksi tercatat)" : "Penjualan direkap");
      qc.invalidateQueries({ predicate: (x) => x.queryKey[0] !== "meta" });
    },
    onError: (e) => { setAsk(false); toast(e instanceof ApiError ? e.message : "Gagal merekap", "error"); },
  });

  const header = <PageHeader title={`Penjualan ${tgl(date)}`} onBack={onBack} right={<SyncStatus />} />;
  if (q.isError) return <>{header}<ErrorBox error={q.error} onRetry={() => q.refetch()} /></>;
  if (!q.data) return <>{header}<div className="space-y-3 px-4"><Skeleton className="h-40" /><Skeleton className="h-32" /></div></>;
  const { summary: s, products, addons, transactions } = q.data;

  const merge = (sold: { id: string; name: string; qty: number }[], all: Item[] | undefined) => {
    const m = new Map(sold.map((x) => [x.id, x]));
    const rows = (all ?? []).filter((i) => i.active || m.has(i.id)).map((i) => ({ id: i.id, name: m.get(i.id)?.name ?? i.name, qty: m.get(i.id)?.qty ?? 0 }));
    sold.forEach((x) => { if (!rows.some((r) => r.id === x.id)) rows.push(x); });
    return rows;
  };
  const Group = ({ title, rows }: { title: string; rows: { id: string; name: string; qty: number }[] }) => (
    <Card>
      <h2 className="mb-1 font-display text-lg font-bold">{title}</h2>
      {rows.length === 0 ? <p className="py-2 text-sm text-mute">Belum ada penjualan.</p> : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className={cx("flex items-center justify-between py-2.5", r.qty === 0 && "text-mute")}>
              <span className="font-semibold">{r.name}</span><span className="num font-display text-lg font-bold">{num(r.qty)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  return (
    <>
      {header}
      <div className="space-y-3 px-4 pb-6">
        <div className="flex items-center justify-between"><StatusBadge status={s.status} /><span className="num text-sm text-mute">{s.txCount} transaksi</span></div>
        <Group title="Menu utama" rows={merge(products, prods.data)} />
        <Group title="Addon" rows={merge(addons, adds.data)} />
        <section className="rounded-card bg-primary p-4" aria-label="Pendapatan">
          <p className="text-[13px] font-bold uppercase tracking-wide">{date === today ? "Pendapatan hari ini" : "Pendapatan hari itu"}</p>
          <p className="num mt-1 font-display text-[34px] font-extrabold leading-none">{rupiah(s.revenue)}</p>
        </section>

        {s.status === "needs_recap" && (
          <div className="flex gap-2.5 rounded-card border border-warn bg-warn/15 p-3.5 text-sm" role="status">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" />
            <p><b>{s.lateCount} transaksi masuk setelah rekap.</b> Rekap ulang untuk memperbarui angka. Koreksi ini tercatat di audit log.</p>
          </div>
        )}
        {s.status === "closed" ? (
          <p className="flex items-center gap-2 rounded-card bg-ok/10 p-3.5 text-sm font-semibold text-ok"><ClipboardCheck className="size-5" />Direkap {tglJam(s.closedAt!)}</p>
        ) : (
          <Btn variant="dark" block onClick={() => setAsk(true)}>
            {s.status === "needs_recap" ? "Rekap ulang penjualan" : date === today ? "Rekap penjualan hari ini" : "Rekap penjualan tanggal ini"}
          </Btn>
        )}

        <Card>
          <h2 className="mb-1 font-display text-lg font-bold">Daftar transaksi</h2>
          <ul className="divide-y divide-line">
            {transactions.map((t) => (
              <li key={t.id} className="py-2.5 text-sm">
                <div className="flex justify-between font-semibold"><span className="num">{jam(t.createdAt)} WIB</span><span className="num">{rupiah(t.total)}</span></div>
                <p className="mt-0.5 text-mute">{t.items.map((i) => `${i.name} ×${i.qty}${i.addons.length ? " (" + i.addons.map((a) => `${a.name} ×${a.qty}`).join(", ") + ")" : ""}`).join(", ")}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Confirm open={ask} onClose={() => setAsk(false)} loading={close.isPending} onConfirm={() => close.mutate()}
        title="Rekap penjualan?" action="Ya, rekap"
        text={`Penjualan ${tgl(date)} akan ditandai selesai direkap. Data transaksi tidak dihapus. Transaksi berikutnya otomatis masuk ke tanggal yang sesuai (WIB).`} />
    </>
  );
}
