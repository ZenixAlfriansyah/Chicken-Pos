// Uji alur utama terhadap API (lokal atau produksi).
// Pakai: API=http://127.0.0.1:8787 [APP_KEY=...] node scripts/smoke.mjs
const API = (process.env.API ?? "http://127.0.0.1:8787") + "/api";
const KEY = process.env.APP_KEY;
let pass = 0, fail = 0;
const ok = (cond, name, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "LULUS" : "GAGAL"}  ${name}${cond ? "" : "  " + extra}`); };
async function call(path, { method = "GET", body, key = KEY } = {}) {
  const r = await fetch(API + path, { method, headers: { "Content-Type": "application/json", ...(key ? { "X-App-Key": key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  return { s: r.status, j };
}

if (KEY) ok((await call("/products", { key: "" })).s === 401 && (await call("/products", { key: "salah" })).s === 401, "tanpa kunci aplikasi / kunci salah ditolak (401)");

const prods = (await call("/products")).j, adds = (await call("/addons")).j;
ok(prods.length >= 4 && adds.length >= 6, "produk & addon bawaan ada di database");
const dada = prods.find((p) => p.name === "Dada"), sayap = prods.find((p) => p.name === "Sayap");
const geprek = adds.find((a) => a.name === "Geprek"), nasi = adds.find((a) => a.name === "Nasi");

// --- transaksi
const v0 = (await call("/meta")).j.version;
const order = { idempotencyKey: "kunci-" + Date.now(), items: [
  { productId: dada.id, qty: 2, addons: [{ addonId: geprek.id, qty: 2 }, { addonId: nasi.id, qty: 1 }] },
  { productId: sayap.id, qty: 1, addons: [] }] };
const expected = 2 * dada.price + 2 * geprek.price + nasi.price + sayap.price;
const t1 = await call("/transactions", { method: "POST", body: { ...order, total: 1 } });
ok(t1.s === 201 && t1.j.total === expected, "total dihitung server (abaikan total dari klien)", JSON.stringify(t1.j));
const t2 = await call("/transactions", { method: "POST", body: order });
ok(t2.j?.duplicate === true && t2.j.id === t1.j.id, "kirim ulang kunci yang sama tidak membuat transaksi ganda");
ok((await call("/transactions", { method: "POST", body: { idempotencyKey: "kosong-" + Date.now(), items: [] } })).s === 400, "pesanan kosong ditolak");
ok((await call("/transactions", { method: "POST", body: { idempotencyKey: "ngawur-" + Date.now(), items: [{ productId: "tidak-ada", qty: 1 }] } })).s === 400, "produk tidak dikenal ditolak");

// --- data sama di semua HP (satu database)
const m1 = (await call("/meta")).j;
ok(m1.version > v0, "versi data naik setelah transaksi (pemicu sinkronisasi antar-HP)");
const today = m1.today;
const day = (await call(`/days/${today}`)).j;
ok(day.summary.txCount === 1 && day.summary.revenue === expected, "riwayat tanggal hari ini berisi transaksi");
const q = (n) => day.products.find((p) => p.name === n)?.qty, aq = (n) => day.addons.find((p) => p.name === n)?.qty;
ok(q("Dada") === 2 && q("Sayap") === 1 && aq("Geprek") === 2 && aq("Nasi") === 1, "jumlah produk utama & addon dipisah dengan benar");
const dash = (await call("/dashboard")).j;
ok(dash.revenue >= expected && dash.qty >= 3, "dashboard ikut terbarui");
ok(dash.qty === (await call(`/reports?from=${dash.weekStart}&to=${today}`)).j.summary.mainQty, "jumlah produk dashboard = laporan (addon tidak dihitung)");

// --- ubah harga: transaksi lama tetap
await call(`/products/${dada.id}`, { method: "PUT", body: { price: dada.price + 5000 } });
ok((await call("/products")).j.find((p) => p.id === dada.id).price === dada.price + 5000, "perubahan produk tersimpan");
ok((await call(`/days/${today}`)).j.summary.revenue === expected, "transaksi lama memakai harga saat transaksi (snapshot)");
await call(`/products/${dada.id}`, { method: "PUT", body: { price: dada.price } });

ok((await call(`/products/${dada.id}`, { method: "DELETE" })).s === 409, "produk yang sudah terjual tidak bisa dihapus");
const baru = (await call("/products", { method: "POST", body: { name: "Uji " + Date.now(), price: 7000 } })).j;
ok((await call(`/products/${baru.id}`, { method: "DELETE" })).s === 200, "produk yang belum terjual bisa dihapus");
ok((await call("/products", { method: "POST", body: { name: "dada", price: 5000 } })).s === 409, "nama produk kembar ditolak");

// --- rekap
const c1 = await call(`/days/${today}/close`, { method: "POST" });
const c2 = await call(`/days/${today}/close`, { method: "POST" });
ok(c1.j.ok && !c1.j.alreadyClosed && c2.j.alreadyClosed, "rekap idempotent (tidak ganda)");
const after = (await call(`/days/${today}`)).j;
ok(after.summary.status === "closed" && after.transactions.length === 1, "rekap tidak menghapus transaksi");
await call("/transactions", { method: "POST", body: { idempotencyKey: "telat-" + Date.now(), items: [{ productId: sayap.id, qty: 1, addons: [] }] } });
ok((await call(`/days/${today}`)).j.summary.status === "needs_recap", "transaksi setelah rekap ditandai, bukan mengubah rekap diam-diam");
ok((await call(`/days/${today}/close`, { method: "POST" })).j.correction === true, "rekap ulang tercatat sebagai koreksi");

// --- pengeluaran & laba
await call("/expenses", { method: "POST", body: { name: "Minyak goreng", amount: 50000 } });
const rep = (await call(`/reports?from=${today}&to=${today}`)).j;
ok(rep.summary.netProfit === null && rep.summary.profitNote, "laba bersih tidak ditampilkan jika modal belum lengkap");
await call("/settings", { method: "PUT", body: { weeklyTarget: 50000 } });
const d2 = (await call("/dashboard")).j;
ok(d2.target === 50000 && d2.pct !== null && d2.status === "sangat_baik", "target mingguan menentukan status performa");

console.log(`\n${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
