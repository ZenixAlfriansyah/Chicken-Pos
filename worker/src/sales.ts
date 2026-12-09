import { Hono } from "hono";
import { type AppEnv, HttpError, auditStmt, body, bumpStmt, int, isDate, nowIso, uid, wibDate } from "./lib";

export const sales = new Hono<AppEnv>();

type Cat = { id: string; name: string; price: number; cost: number | null; active: number };
const placeholders = (n: number) => Array.from({ length: n }, (_, i) => `?${i + 1}`).join(",");

async function loadTx(db: D1Database, ids: string[]) {
  if (!ids.length) return [];
  const ph = placeholders(ids.length);
  const [tx, items, adds] = await Promise.all([
    db.prepare(`SELECT id, local_date AS date, created_at AS createdAt, total, main_qty AS mainQty, addon_qty AS addonQty, payment_method AS paymentMethod
                FROM transactions WHERE id IN (${ph}) ORDER BY created_at`).bind(...ids).all<any>(),
    db.prepare(`SELECT id, transaction_id AS tx, name, price, qty, line_total AS lineTotal FROM transaction_items
                WHERE transaction_id IN (${ph}) ORDER BY position`).bind(...ids).all<any>(),
    db.prepare(`SELECT item_id AS item, name, price, qty, line_total AS lineTotal FROM transaction_item_addons
                WHERE transaction_id IN (${ph})`).bind(...ids).all<any>(),
  ]);
  return tx.results.map((t) => ({
    ...t,
    items: items.results.filter((i) => i.tx === t.id).map((i) => ({
      name: i.name, price: i.price, qty: i.qty, lineTotal: i.lineTotal,
      addons: adds.results.filter((a) => a.item === i.id).map((a) => ({ name: a.name, price: a.price, qty: a.qty, lineTotal: a.lineTotal })),
    })),
  }));
}

// Simpan transaksi. Harga & total SELALU dihitung ulang dari database.
sales.post("/transactions", async (c) => {
  const b = await body(c);
  const key = b.idempotencyKey;
  if (typeof key !== "string" || key.length < 8 || key.length > 64) throw new HttpError(400, "Kunci transaksi tidak valid");
  const db = c.env.DB;

  const dupe = await db.prepare("SELECT id FROM transactions WHERE idempotency_key=?1").bind(key).first<{ id: string }>();
  if (dupe) return c.json({ ...(await loadTx(db, [dupe.id]))[0], duplicate: true });

  if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 50) throw new HttpError(400, "Pesanan kosong");
  const reqItems = b.items.map((it: any) => ({
    productId: String(it?.productId ?? ""),
    qty: int(it?.qty, 1, 99, "Jumlah"),
    addons: (Array.isArray(it?.addons) ? it.addons : []).map((a: any) => ({ addonId: String(a?.addonId ?? ""), qty: int(a?.qty, 1, 99, "Jumlah addon") })),
  }));
  const pIds = [...new Set(reqItems.map((i) => i.productId))];
  const aIds = [...new Set(reqItems.flatMap((i) => i.addons.map((a: any) => a.addonId)))];
  const pRows = (await db.prepare(`SELECT id,name,price,cost,active FROM products WHERE id IN (${placeholders(pIds.length)})`).bind(...pIds).all<Cat>()).results;
  const aRows = aIds.length
    ? (await db.prepare(`SELECT id,name,price,cost,active FROM addons WHERE id IN (${placeholders(aIds.length)})`).bind(...aIds).all<Cat>()).results : [];
  const P = new Map(pRows.map((r) => [r.id, r])), A = new Map(aRows.map((r) => [r.id, r]));

  const txId = uid(), now = nowIso(), local = wibDate();
  let total = 0, mainQty = 0, addonQty = 0, cogs = 0, known = 1;
  const stmts: D1PreparedStatement[] = [];
  const itemStmts: D1PreparedStatement[] = [], addonStmts: D1PreparedStatement[] = [], stockStmts: D1PreparedStatement[] = [];

  reqItems.forEach((it, pos) => {
    const p = P.get(it.productId);
    if (!p || !p.active) throw new HttpError(400, "Ada produk yang tidak tersedia. Muat ulang menu Kasir.");
    const itemId = uid(), line = p.price * it.qty;
    total += line; mainQty += it.qty;
    if (p.cost === null) known = 0; else cogs += p.cost * it.qty;
    itemStmts.push(db.prepare("INSERT INTO transaction_items (id,transaction_id,product_id,name,price,cost,qty,line_total,position) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)")
      .bind(itemId, txId, p.id, p.name, p.price, p.cost, it.qty, line, pos));
    stockStmts.push(db.prepare("INSERT INTO stock_movements (id,product_id,qty_delta,reason,ref_id,created_at) VALUES (?1,?2,?3,'sale',?4,?5)")
      .bind(uid(), p.id, -it.qty, txId, now));
    for (const ad of it.addons as { addonId: string; qty: number }[]) {
      const a = A.get(ad.addonId);
      if (!a || !a.active) throw new HttpError(400, "Ada addon yang tidak tersedia. Muat ulang menu Kasir.");
      const l = a.price * ad.qty;
      total += l; addonQty += ad.qty;
      if (a.cost === null) known = 0; else cogs += a.cost * ad.qty;
      addonStmts.push(db.prepare("INSERT INTO transaction_item_addons (id,item_id,transaction_id,addon_id,name,price,cost,qty,line_total) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)")
        .bind(uid(), itemId, txId, a.id, a.name, a.price, a.cost, ad.qty, l));
    }
  });

  stmts.push(db.prepare(`INSERT INTO transactions (id,idempotency_key,local_date,created_at,payment_method,total,main_qty,addon_qty,cogs,cogs_known)
    VALUES (?1,?2,?3,?4,'cash',?5,?6,?7,?8,?9)`).bind(txId, key, local, now, total, mainQty, addonQty, cogs, known));
  stmts.push(...itemStmts, ...addonStmts, ...stockStmts);

  const closed = await db.prepare("SELECT closed_at FROM daily_reports WHERE local_date=?1").bind(local).first();
  if (closed) stmts.push(auditStmt(db, "late_transaction", "transaction", txId, { date: local, total, note: "Transaksi masuk setelah tanggal direkap" }));
  stmts.push(bumpStmt(db));

  try {
    await db.batch(stmts); // satu transaksi database: semua tersimpan atau tidak sama sekali
  } catch (e) {
    const again = await db.prepare("SELECT id FROM transactions WHERE idempotency_key=?1").bind(key).first<{ id: string }>();
    if (again) return c.json({ ...(await loadTx(db, [again.id]))[0], duplicate: true });
    throw e;
  }
  return c.json((await loadTx(db, [txId]))[0], 201);
});

export const DAYS_SQL = `
  SELECT t.local_date AS date, COUNT(*) AS txCount, SUM(t.total) AS revenue,
         SUM(t.main_qty) AS mainQty, SUM(t.addon_qty) AS addonQty,
         r.closed_at AS closedAt, r.revision AS revision,
         SUM(CASE WHEN r.closed_at IS NOT NULL AND t.created_at > r.closed_at THEN 1 ELSE 0 END) AS lateCount
  FROM transactions t LEFT JOIN daily_reports r ON r.local_date = t.local_date`;
export const dayStatus = (d: { closedAt: string | null; lateCount: number }) =>
  !d.closedAt ? "open" : d.lateCount > 0 ? "needs_recap" : "closed";

sales.get("/days", async (c) => {
  const { results } = await c.env.DB.prepare(`${DAYS_SQL} GROUP BY t.local_date ORDER BY t.local_date DESC LIMIT 366`).all<any>();
  return c.json(results.map((d) => ({ ...d, status: dayStatus(d) })));
});

sales.get("/days/:date", async (c) => {
  const date = c.req.param("date");
  if (!isDate(date)) throw new HttpError(400, "Tanggal tidak valid");
  const db = c.env.DB;
  const [sum, prods, adds, ids] = await Promise.all([
    db.prepare(`${DAYS_SQL} WHERE t.local_date=?1 GROUP BY t.local_date`).bind(date).first<any>(),
    db.prepare(`SELECT i.product_id AS id, MAX(i.name) AS name, SUM(i.qty) AS qty, SUM(i.line_total) AS amount
                FROM transaction_items i JOIN transactions t ON t.id=i.transaction_id WHERE t.local_date=?1 GROUP BY i.product_id ORDER BY qty DESC`).bind(date).all(),
    db.prepare(`SELECT a.addon_id AS id, MAX(a.name) AS name, SUM(a.qty) AS qty, SUM(a.line_total) AS amount
                FROM transaction_item_addons a JOIN transactions t ON t.id=a.transaction_id WHERE t.local_date=?1 GROUP BY a.addon_id ORDER BY qty DESC`).bind(date).all(),
    db.prepare("SELECT id FROM transactions WHERE local_date=?1 ORDER BY created_at DESC").bind(date).all<{ id: string }>(),
  ]);
  const txs = (await loadTx(db, ids.results.map((r) => r.id))).reverse();
  const summary = sum
    ? { ...sum, status: dayStatus(sum) }
    : { date, txCount: 0, revenue: 0, mainQty: 0, addonQty: 0, closedAt: null, revision: null, lateCount: 0, status: "open" };
  return c.json({ summary, products: prods.results, addons: adds.results, transactions: txs });
});

// Rekap: menandai tanggal selesai. Tidak menghapus apa pun. Idempotent.
sales.post("/days/:date/close", async (c) => {
  const date = c.req.param("date");
  if (!isDate(date)) throw new HttpError(400, "Tanggal tidak valid");
  const db = c.env.DB;
  const s = await db.prepare(`${DAYS_SQL} WHERE t.local_date=?1 GROUP BY t.local_date`).bind(date).first<any>();
  if (!s) throw new HttpError(400, "Belum ada penjualan pada tanggal ini");
  if (s.closedAt && s.lateCount === 0) return c.json({ ok: true, alreadyClosed: true, closedAt: s.closedAt });
  const now = nowIso();
  const correction = !!s.closedAt;
  await db.batch([
    correction
      ? db.prepare("UPDATE daily_reports SET closed_at=?1, revision=revision+1, tx_count=?2, revenue=?3 WHERE local_date=?4")
          .bind(now, s.txCount, s.revenue, date)
      : db.prepare("INSERT OR IGNORE INTO daily_reports (local_date,closed_at,revision,tx_count,revenue) VALUES (?1,?2,1,?3,?4)")
          .bind(date, now, s.txCount, s.revenue),
    auditStmt(db, correction ? "recap_correction" : "recap", "daily_report", date,
      { txCount: s.txCount, revenue: s.revenue, lateTransactions: s.lateCount }),
    bumpStmt(db),
  ]);
  return c.json({ ok: true, correction, closedAt: now });
});
