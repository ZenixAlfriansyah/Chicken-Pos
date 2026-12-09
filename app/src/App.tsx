import { useState } from "react";
import { useSyncWatcher } from "./lib/sync";
import { BottomNav, type Tab } from "./components/Chrome";
import Dashboard from "./pages/Dashboard";
import Kasir from "./pages/Kasir";
import Riwayat from "./pages/Riwayat";
import Produk from "./pages/Produk";
import Laporan from "./pages/Laporan";
import Pengaturan from "./pages/Pengaturan";

export default function App() {
  useSyncWatcher();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [settings, setSettings] = useState(false);
  const [dayToOpen, setDayToOpen] = useState<string | null>(null);

  return (
    <div className="flex h-full flex-col">
      <main className="relative min-h-0 flex-1">
        {/* Kasir tetap terpasang agar keranjang tidak hilang saat pindah menu */}
        <div className={tab === "kasir" ? "h-full" : "hidden"}><Kasir onGoProduk={() => setTab("produk")} /></div>
        {tab === "dashboard" && <div className="h-full overflow-y-auto"><Dashboard onSettings={() => setSettings(true)} /></div>}
        {tab === "riwayat" && <div className="h-full overflow-y-auto"><Riwayat openDate={dayToOpen} onOpened={() => setDayToOpen(null)} /></div>}
        {tab === "produk" && <div className="h-full overflow-y-auto"><Produk /></div>}
        {tab === "laporan" && <div className="h-full overflow-y-auto"><Laporan onOpenDay={(d) => { setDayToOpen(d); setTab("riwayat"); }} /></div>}
        {settings && <div className="absolute inset-0 z-40"><Pengaturan onBack={() => setSettings(false)} /></div>}
      </main>
      <BottomNav tab={tab} onChange={(t) => { setTab(t); setSettings(false); }} />
    </div>
  );
}
