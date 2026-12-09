import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { rupiah } from "../lib/format";
import type { Item } from "../types";
import { Btn, Card, Confirm, Empty, ErrorBox, Field, IconBtn, PageHeader, Sheet, Skeleton, Toggle, cx, useToast } from "../components/ui";
import { SyncStatus } from "../components/Chrome";

type Kind = "products" | "addons";
const L = { products: { one: "produk", name: "Produk utama", min: 1 }, addons: { one: "addon", name: "Addon", min: 0 } };

export default function Produk() {
  return (
    <>
      <PageHeader title="Produk" sub="Harga di sini dipakai di menu Kasir" right={<SyncStatus />} />
      <div className="space-y-4 px-4 pb-6">
        <Section kind="products" />
        <Section kind="addons" />
      </div>
    </>
  );
}

function Section({ kind }: { kind: Kind }) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: [kind], queryFn: () => api<Item[]>(`/${kind}`) });
  const [edit, setEdit] = useState<Item | "new" | null>(null);
  const [del, setDel] = useState<Item | null>(null);
  const [delErr, setDelErr] = useState("");
  const refresh = () => qc.invalidateQueries({ predicate: (x) => x.queryKey[0] !== "meta" });

  const remove = useMutation({
    mutationFn: (i: Item) => api(`/${kind}/${i.id}`, { method: "DELETE" }),
    onSuccess: () => { setDel(null); toast("Berhasil dihapus"); refresh(); },
    onError: (e) => setDelErr(e instanceof ApiError ? e.message : "Gagal menghapus"),
  });
  const deactivate = useMutation({
    mutationFn: (i: Item) => api(`/${kind}/${i.id}`, { method: "PUT", body: { active: false } }),
    onSuccess: () => { setDel(null); toast("Dinonaktifkan. Riwayat tetap aman."); refresh(); },
  });

  return (
    <Card className="!p-0">
      <div className="flex items-center justify-between px-4 pt-3">
        <h2 className="font-display text-lg font-bold">{L[kind].name}</h2>
        <Btn variant="soft" className="!min-h-11" onClick={() => setEdit("new")}><Plus className="size-4" />Tambah {L[kind].one}</Btn>
      </div>
      {q.isError ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : !q.data ? <div className="space-y-2 p-4"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        : q.data.length === 0 ? <Empty icon={<Plus className="size-6" />} title={`Belum ada ${L[kind].one}`} text="Tekan tombol tambah di atas." /> : (
        <ul className="divide-y divide-line px-4 pb-1">
          {q.data.map((i) => (
            <li key={i.id} className="flex items-center gap-1 py-1.5">
              <div className={cx("min-w-0 flex-1", !i.active && "opacity-55")}>
                <p className="truncate font-semibold">{i.name}{!i.active && <span className="ml-2 rounded-full bg-line px-2 py-0.5 text-[11px] font-bold">Nonaktif</span>}</p>
                <p className="num text-sm text-mute">{i.price ? rupiah(i.price) : "Gratis"}{i.cost !== null && ` · modal ${rupiah(i.cost)}`}</p>
              </div>
              <IconBtn label={`Edit ${i.name}`} onClick={() => setEdit(i)}><Pencil className="size-[18px]" /></IconBtn>
              <IconBtn label={`Hapus ${i.name}`} onClick={() => { setDelErr(""); setDel(i); }} className="text-bad"><Trash2 className="size-[18px]" /></IconBtn>
            </li>
          ))}
        </ul>
      )}
      {edit && <Form kind={kind} item={edit === "new" ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refresh(); }} />}
      <Confirm open={!!del} danger onClose={() => setDel(null)} loading={remove.isPending}
        title={`Hapus ${L[kind].one}?`} action="Hapus" onConfirm={() => del && remove.mutate(del)}
        text={<>“{del?.name}” akan dihapus permanen. Yang sudah pernah terjual tidak bisa dihapus.</>}
        extra={delErr && (
          <div role="alert" className="mt-3 rounded-xl bg-bad/10 p-3 text-sm font-semibold text-bad">
            {delErr}
            <Btn variant="dark" block className="mt-3" loading={deactivate.isPending} onClick={() => del && deactivate.mutate(del)}>Nonaktifkan saja</Btn>
          </div>
        )} />
    </Card>
  );
}

function Form({ kind, item, onClose, onSaved }: { kind: Kind; item: Item | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(item ? String(item.price) : "");
  const [cost, setCost] = useState(item?.cost != null ? String(item.cost) : "");
  const [active, setActive] = useState(item?.active ?? true);
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => api(item ? `/${kind}/${item.id}` : `/${kind}`, {
      method: item ? "PUT" : "POST",
      body: { name, price: Number(price), cost: cost.trim() === "" ? null : Number(cost), active },
    }),
    onSuccess: () => { toast(item ? "Perubahan disimpan" : `${L[kind].name === "Addon" ? "Addon" : "Produk"} ditambahkan`); onSaved(); },
    onError: (e) => setErr(e instanceof ApiError ? e.message : "Gagal menyimpan"),
  });
  const submit = () => {
    if (!name.trim()) return setErr("Nama wajib diisi.");
    if (price.trim() === "" || !Number.isInteger(Number(price)) || Number(price) < L[kind].min) return setErr(`Harga harus angka bulat${L[kind].min ? " lebih dari 0" : ""}.`);
    if (cost.trim() !== "" && (!Number.isInteger(Number(cost)) || Number(cost) < 0)) return setErr("Modal harus angka bulat.");
    setErr(""); save.mutate();
  };
  return (
    <Sheet open onClose={onClose} title={item ? `Edit ${L[kind].one}` : `Tambah ${L[kind].one}`}>
      <div className="space-y-4">
        <Field label="Nama"><input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={kind === "products" ? "Contoh: Dada" : "Contoh: Geprek"} /></Field>
        <Field label="Harga jual (Rp)"><input className="field num" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="Modal per item (Rp), opsional" hint="Diisi agar keuntungan bisa dihitung di Laporan.">
          <input className="field num" inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Toggle checked={active} onChange={setActive} label="Tampil di Kasir" />
        {err && <p role="alert" className="rounded-xl bg-bad/10 px-3.5 py-3 text-sm font-semibold text-bad">{err}</p>}
        <Btn variant="dark" block loading={save.isPending} onClick={submit}>Simpan</Btn>
      </div>
    </Sheet>
  );
}
