import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { BarChart3, Drumstick, History, LayoutDashboard, ShoppingBag } from "lucide-react";
import { cx } from "./ui";
import { useMeta } from "../lib/sync";

export type Tab = "dashboard" | "kasir" | "riwayat" | "produk" | "laporan";
const TABS: { id: Tab; label: string; Icon: typeof History }[] = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "kasir", label: "Kasir", Icon: ShoppingBag },
  { id: "riwayat", label: "Riwayat", Icon: History },
  { id: "produk", label: "Produk", Icon: Drumstick },
  { id: "laporan", label: "Laporan", Icon: BarChart3 },
];

export function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav aria-label="Menu utama" className="grid shrink-0 grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      {TABS.map(({ id, label, Icon }) => {
        const on = tab === id;
        return (
          <button key={id} type="button" onClick={() => onChange(id)} aria-current={on ? "page" : undefined}
            className="flex min-h-[60px] flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform duration-150">
            <span className={cx("flex h-8 w-14 items-center justify-center rounded-full transition-colors", on ? "bg-primary text-ink" : "text-mute")}>
              <Icon className="size-[22px]" strokeWidth={on ? 2.4 : 2} />
            </span>
            <span className={cx("text-[11px] font-semibold", on ? "text-ink" : "text-mute")}>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function SyncStatus() {
  const m = useMeta();
  const busy = useIsFetching({ predicate: (q) => q.queryKey[0] !== "meta" }) + useIsMutating() > 0;
  const state = m.isError ? "bad" : busy ? "busy" : "ok";
  const text = { bad: "Gagal menyinkronkan", busy: "Menyinkronkan", ok: "Tersinkron" }[state];
  const dot = { bad: "bg-bad", busy: "bg-warn animate-pulse", ok: "bg-ok" }[state];
  return (
    <button type="button" onClick={() => m.refetch()} aria-label={`${text}. Ketuk untuk muat ulang`}
      className="flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-mute">
      <span className={cx("size-2.5 rounded-full", dot)} />
      <span className={state === "ok" ? "sr-only" : ""}>{text}</span>
    </button>
  );
}
