import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import { rupiah } from "../lib/format";
import { Btn, Card, ErrorBox, Field, PageHeader, useToast } from "../components/ui";
import { SyncStatus } from "../components/Chrome";
import { useBack } from "../lib/back";

export default function Pengaturan({ onBack }: { onBack: () => void }) {
  useBack(true, onBack);
  const qc = useQueryClient();
  const toast = useToast();
  const st = useQuery({ queryKey: ["settings"], queryFn: () => api<{ storeName: string; weeklyTarget: number }>("/settings") });
  const [name, setName] = useState(""), [target, setTarget] = useState(""), [err, setErr] = useState("");
  useEffect(() => { if (st.data) { setName(st.data.storeName); setTarget(String(st.data.weeklyTarget || "")); } }, [st.data]);

  const save = useMutation({
    mutationFn: () => api("/settings", { method: "PUT", body: { storeName: name, weeklyTarget: Number(target || 0) } }),
    onSuccess: () => { toast("Pengaturan disimpan"); setErr(""); qc.invalidateQueries({ predicate: (x) => x.queryKey[0] !== "meta" }); },
    onError: (e) => setErr(e instanceof ApiError ? e.message : "Gagal menyimpan"),
  });

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <PageHeader title="Pengaturan" onBack={onBack} right={<SyncStatus />} />
      <div className="space-y-3 px-4 pb-8">
        <Card className="space-y-4">
          <h2 className="font-display text-lg font-bold">Toko</h2>
          {st.isError ? <ErrorBox error={st.error} onRetry={() => st.refetch()} /> : (
            <>
              <Field label="Nama toko"><input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Target pendapatan mingguan (Rp)" hint={`Dipakai menilai performa di Dashboard. Senin sampai Minggu. ${target ? "Saat ini " + rupiah(Number(target)) + "." : "Kosongkan atau 0 jika belum ada target."}`}>
                <input className="field num" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} />
              </Field>
              {err && <p role="alert" className="rounded-xl bg-bad/10 px-3.5 py-3 text-sm font-semibold text-bad">{err}</p>}
              <Btn variant="dark" block loading={save.isPending} onClick={() => save.mutate()}>Simpan pengaturan</Btn>
            </>
          )}
        </Card>
        <p className="px-1 text-sm text-mute">Semua HP yang memasang aplikasi ini memakai data yang sama di Cloudflare. Tidak perlu login.</p>
      </div>
    </div>
  );
}
