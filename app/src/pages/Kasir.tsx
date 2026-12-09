import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, ShoppingBag, Trash2, X, Drumstick } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { ringkas, rupiah, uuid } from "../lib/format";
import type { Item } from "../types";
import { Btn, Empty, ErrorBox, IconBtn, PageHeader, Sheet, Skeleton, cx, useToast } from "../components/ui";
import { SyncStatus } from "../components/Chrome";

type Line = { uid: string; productId: string; qty: number; addons: { addonId: string; qty: number }[] };

export default function Kasir({ onGoProduk }: { onGoProduk: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const prods = useQuery({ queryKey: ["products"], queryFn: () => api<Item[]>("/products") });
  const adds = useQuery({ queryKey: ["addons"], queryFn: () => api<Item[]>("/addons") });
  const [lines, setLines] = useState<Line[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [err, setErr] = useState("");
  const key = useRef("");

  const P = useMemo(() => new Map((prods.data ?? []).map((p) => [p.id, p])), [prods.data]);
  const A = useMemo(() => new Map((adds.data ?? []).map((a) => [a.id, a])), [adds.data]);
  const lineTotal = (l: Line) => (P.get(l.productId)?.price ?? 0) * l.qty + l.addons.reduce((s, a) => s + (A.get(a.addonId)?.price ?? 0) * a.qty, 0);
  const total = lines.reduce((s, l) => s + lineTotal(l), 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const tapProduct = (p: Item) => {
    const cur = lines.find((l) => l.uid === active);
    if (cur && cur.productId === p.id) return setLines(lines.map((l) => (l.uid === cur.uid ? { ...l, qty: Math.min(l.qty + 1, 99) } : l)));
    const l: Line = { uid: uuid(), productId: p.id, qty: 1, addons: [] };
    setLines([...lines, l]); setActive(l.uid);
  };
  const tapAddon = (a: Item) => {
    if (!active) return toast("Pilih produk dulu, lalu pilih addon.", "error");
    setLines(lines.map((l) => {
      if (l.uid !== active) return l;
      const has = l.addons.find((x) => x.addonId === a.id);
      return { ...l, addons: has ? l.addons.map((x) => (x === has ? { ...x, qty: Math.min(x.qty + 1, 99) } : x)) : [...l.addons, { addonId: a.id, qty: 1 }] };
    }));
  };
  const setQty = (uidv: string, d: number) => setLines(lines.map((l) => (l.uid === uidv ? { ...l, qty: Math.max(1, Math.min(99, l.qty + d)) } : l)));
  const setAddonQty = (uidv: string, id: string, d: number) => setLines(lines.map((l) => l.uid !== uidv ? l : {
    ...l, addons: l.addons.map((a) => (a.addonId === id ? { ...a, qty: a.qty + d } : a)).filter((a) => a.qty > 0),
  }));
  const remove = (uidv: string) => { setLines(lines.filter((l) => l.uid !== uidv)); if (active === uidv) setActive(null); };

  const save = useMutation({
    mutationFn: () => api("/transactions", {
      method: "POST",
      body: { idempotencyKey: key.current, items: lines.map((l) => ({ productId: l.productId, qty: l.qty, addons: l.addons })) },
    }),
    onSuccess: () => {
      toast(`Pesanan tersimpan, ${rupiah(total)}`);
      setLines([]); setActive(null); setReview(false); setErr("");
      qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "meta" });
      qc.invalidateQueries({ queryKey: ["meta"] });
    },
    onError: (e) => setErr(e instanceof ApiError ? e.message : "Pesanan belum tersimpan. Coba lagi."),
  });
  const openReview = () => { key.current = uuid(); setErr(""); setReview(true); };

  const activeProducts = (prods.data ?? []).filter((p) => p.active);
  const activeAddons = (adds.data ?? []).filter((a) => a.active);
  const badge = (id: string) => lines.filter((l) => l.productId === id).reduce((s, l) => s + l.qty, 0);
  const activeLine = lines.find((l) => l.uid === active);

  if (prods.isError || adds.isError) return <><PageHeader title="Kasir" /><ErrorBox error={prods.error ?? adds.error} onRetry={() => { prods.refetch(); adds.refetch(); }} /></>;

  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Kasir" right={<SyncStatus />} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        {!prods.data ? (
          <div className="grid grid-cols-2 gap-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        ) : activeProducts.length === 0 ? (
          <Empty icon={<Drumstick className="size-7" />} title="Belum ada produk" text="Tambahkan produk dulu agar bisa dijual di kasir." action={<Btn onClick={onGoProduk}>Buka menu Produk</Btn>} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {activeProducts.map((p) => {
                const n = badge(p.id);
                return (
                  <button key={p.id} type="button" onClick={() => tapProduct(p)} aria-label={`${p.name}, ${rupiah(p.price)}${n ? `, dipilih ${n}` : ""}`}
                    className={cx("relative min-h-[76px] rounded-card border p-3 text-left transition-transform duration-150 active:scale-[0.96]",
                      n ? "border-primary bg-primary/10" : "border-line bg-white")}>
                    <span className="block font-display text-[18px] font-bold leading-tight">{p.name}</span>
                    <span className="num mt-1 block text-[15px] font-semibold text-mute">{rupiah(p.price)}</span>
                    {n > 0 && <span key={n} className="animate-pop num absolute right-2.5 top-2.5 flex size-7 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{n}</span>}
                  </button>
                );
              })}
            </div>
            <h2 className="mb-2 mt-5 text-sm font-bold">Addon {activeLine ? <span className="font-medium text-mute">untuk {P.get(activeLine.productId)?.name}</span> : <span className="font-medium text-mute">pilih produk dulu</span>}</h2>
            <div className="flex flex-wrap gap-2">
              {activeAddons.length === 0 && <p className="text-sm text-mute">Belum ada addon aktif. Tambahkan di menu Produk.</p>}
              {activeAddons.map((a) => {
                const n = activeLine?.addons.find((x) => x.addonId === a.id)?.qty ?? 0;
                return (
                  <button key={a.id} type="button" onClick={() => tapAddon(a)}
                    className={cx("min-h-11 rounded-full border px-3.5 text-[15px] font-semibold transition-transform duration-150 active:scale-95",
                      n ? "border-ink bg-ink text-white" : "border-line bg-white", !activeLine && "opacity-50")}>
                    {a.name}{n > 0 && <span className="num ml-1.5">×{n}</span>}
                    <span className={cx("num ml-1.5 text-xs font-medium", n ? "text-white/75" : "text-mute")}>{a.price ? "+" + ringkas(a.price) : ""}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <section aria-label="Pesanan" className="shrink-0 rounded-t-[20px] border-t border-line bg-white shadow-[0_-8px_24px_-12px_rgba(43,38,35,.25)]">
        {lines.length > 0 && (
          <ul className="max-h-[30dvh] space-y-1.5 overflow-y-auto px-3 pt-3">
            {lines.map((l) => {
              const p = P.get(l.productId);
              const on = active === l.uid;
              const addonText = l.addons.map((a) => `${A.get(a.addonId)?.name} ×${a.qty}`).join(", ");
              return (
                <li key={l.uid} onClick={() => setActive(l.uid)}
                  className={cx("rounded-xl border-l-4 bg-paper px-2.5 py-2", on ? "border-primary" : "border-transparent")}>
                  <div className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{p?.name} <span className="num">×{l.qty}</span></p>
                      {!on && addonText && <p className="truncate text-xs text-mute">{addonText}</p>}
                    </div>
                    {on ? (
                      <>
                        <IconBtn label={`Kurangi ${p?.name}`} onClick={(e) => { e.stopPropagation(); setQty(l.uid, -1); }} className="!size-9 bg-white"><Minus className="size-4" /></IconBtn>
                        <IconBtn label={`Tambah ${p?.name}`} onClick={(e) => { e.stopPropagation(); setQty(l.uid, 1); }} className="!size-9 bg-white"><Plus className="size-4" /></IconBtn>
                        <IconBtn label={`Hapus ${p?.name}`} onClick={(e) => { e.stopPropagation(); remove(l.uid); }} className="!size-9 text-bad"><Trash2 className="size-4" /></IconBtn>
                      </>
                    ) : <span className="num text-sm font-semibold">{rupiah(lineTotal(l))}</span>}
                  </div>
                  {on && l.addons.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {l.addons.map((a) => (
                        <span key={a.addonId} className="num inline-flex items-center gap-1 rounded-full bg-white py-0.5 pl-2.5 pr-0.5 text-xs font-semibold">
                          {A.get(a.addonId)?.name} ×{a.qty}
                          <button type="button" aria-label={`Kurangi ${A.get(a.addonId)?.name}`} onClick={(e) => { e.stopPropagation(); setAddonQty(l.uid, a.addonId, -1); }}
                            className="flex size-7 items-center justify-center rounded-full bg-paper"><X className="size-3.5" /></button>
                        </span>
                      ))}
                    </div>
                  )}
                  {on && <p className="num mt-0.5 text-right text-xs font-semibold text-mute">{rupiah(lineTotal(l))}</p>}
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-mute">{count ? `${count} produk` : "Total"}</p>
            <p className="num font-display text-2xl font-extrabold leading-tight">{rupiah(total)}</p>
          </div>
          <Btn variant="dark" disabled={lines.length === 0} onClick={openReview} className="px-6"><ShoppingBag className="size-5" />Konfirmasi pesanan</Btn>
        </div>
      </section>

      <Sheet open={review} onClose={() => !save.isPending && setReview(false)} title="Periksa pesanan">
        <ul className="divide-y divide-line">
          {lines.map((l) => (
            <li key={l.uid} className="py-2.5">
              <div className="flex justify-between gap-3 font-semibold"><span>{P.get(l.productId)?.name} ×{l.qty}</span><span className="num">{rupiah((P.get(l.productId)?.price ?? 0) * l.qty)}</span></div>
              {l.addons.map((a) => (
                <div key={a.addonId} className="mt-0.5 flex justify-between gap-3 pl-3 text-sm text-mute">
                  <span>+ {A.get(a.addonId)?.name} ×{a.qty}</span><span className="num">{rupiah((A.get(a.addonId)?.price ?? 0) * a.qty)}</span>
                </div>
              ))}
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-baseline justify-between border-t border-ink pt-3">
          <span className="font-semibold">Total pembayaran (tunai)</span>
          <span className="num font-display text-2xl font-extrabold">{rupiah(total)}</span>
        </div>
        {err && <p role="alert" className="mt-3 rounded-xl bg-bad/10 px-3.5 py-3 text-sm font-semibold text-bad">{err}</p>}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Btn variant="ghost" disabled={save.isPending} onClick={() => setReview(false)}>Kembali</Btn>
          <Btn variant="dark" loading={save.isPending} onClick={() => save.mutate()}>{err ? "Coba simpan lagi" : "Konfirmasi dan simpan"}</Btn>
        </div>
      </Sheet>
    </div>
  );
}
