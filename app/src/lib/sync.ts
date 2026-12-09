import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

export type Meta = { version: number; today: string; storeName: string };

// Polling ringan: cukup membaca satu angka versi. Jika berubah, semua data dimuat ulang.
export function useMeta() {
  return useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta"), refetchInterval: 5000, retry: 1 });
}

export function useSyncWatcher() {
  const qc = useQueryClient();
  const m = useMeta();
  const last = useRef<string>();
  const sig = m.data ? `${m.data.version}|${m.data.today}` : undefined;
  useEffect(() => {
    if (!sig) return;
    if (last.current && last.current !== sig) qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "meta" });
    last.current = sig;
  }, [sig, qc]);
}
