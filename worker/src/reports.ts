import { Hono } from "hono";
import { type AppEnv, HttpError, addDays, auditStmt, body, bumpStmt, getSetting, int, isDate, nowIso, str, tier, uid, weekStart, wibDate } from "./lib";
import { DAYS_SQL, dayStatus } from "./sales";

export const reports = new Hono<AppEnv>();

async function range(db: D1Database, from: string, to: string) {
  return db.prepare(`SELECT COALESCE(SUM(total),0) AS revenue, COALESCE(SUM(main_qty),0) AS qty, COUNT(*) AS n
    FROM transactions WHERE local_date BETWEEN ?1 AND ?2`).bind(from, to).first<{ revenue: number; qty: number; n: number }>();
}

reports.get("/dashboard", async (c) => {
  const db = c.env.DB;
  const today = wibDate(), ws = weekStart(today), we = addDays(ws, 6);
  const elapsed = Math.round((Date.parse(today) - Date.parse(ws)) / 864e5); // 0..6
  const pws = addDays(ws, -7);
  const [cur, prev, targetRaw, storeName] = await Promise.all([
    range(db, ws, today), range(db, pws, addDays(pws, elapsed)),
    getSetting(db, "weekly_target"), getSetting(db, "store_name"),
  ]);
  const target = Number(targetRaw ?? 0);
  const pct = target > 0 ? (cur!.revenue / target) * 100 : null;
  return c.json({
    today, weekStart: ws, weekEnd: we, storeName,
    revenue: cur!.revenue, qty: cur!.qty, txCount: cur!.n,
    prevRevenue: prev!.revenue,
    deltaPct: prev!.revenue > 0 ? ((cur!.revenue - prev!.revenue) / prev!.revenue) * 100 : null,
    target, pct, status: tier(pct),
  });
});

reports.get("/meta", async (c) => {
  const [v, name] = await Promise.all([getSetting(c.env.DB, "data_version"), getSetting(c.env.DB, "store_name")]);
  return c.json({ version: Number(v ?? 0), today: wibDate(), storeName: name ?? "" });
});

reports.get("/reports", async (c) => {
  const from = c.req.query("from"), to = c.req.query("to"), group = c.req.query("group") ?? "day";
  if (!isDate(from) || !isDate(to) || from > to) throw new HttpError(400, "Rentang tanggal tidak valid");
  if ((Date.parse(to) - Date.parse(from)) / 864e5 > 400) throw new HttpError(400, "Rentang maksimal 400 hari");
  if (!["day", "week", "month"].includes(group)) throw new HttpError(400, "Pengelompokan tidak valid");
  const db = c.env.DB;
  const bucket = group === "day" ? "t.local_date" : group === "week" ? "date(t.local_date,'-6 days','weekday 1')" : "substr(t.local_date,1,7)";

  const [sum, exp, series, prods, adds, days] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS txCount, COALESCE(SUM(total),0) AS revenue, COALESCE(SUM(main_qty),0) AS mainQty,
                COALESCE(SUM(addon_qty),0) AS addonQty, COALESCE(SUM(cogs),0) AS cogs,
                COALESCE(SUM(CASE WHEN cogs_known=0 THEN 1 ELSE 0 END),0) AS unknownCogs
                FROM transactions WHERE local_date BETWEEN ?1 AND ?2`).bind(from, to).first<any>(),
    db.prepare("SELECT COALESCE(SUM(amount),0) AS total, COUNT(*) AS n FROM expenses WHERE local_date BETWEEN ?1 AND ?2").bind(from, to).first<any>(),
    db.prepare(`SELECT ${bucket} AS bucket, SUM(t.total) AS revenue, SUM(t.main_qty) AS mainQty, COUNT(*) AS txCount
                FROM transactions t WHERE t.local_date BETWEEN ?1 AND ?2 GROUP BY bucket ORDER BY bucket`).bind(from, to).all(),
    db.prepare(`SELECT i.product_id AS id, MAX(i.name) AS name, SUM(i.qty) AS qty, SUM(i.line_total) AS amount
                FROM transaction_items i JOIN transactions t ON t.id=i.transaction_id
                WHERE t.local_date BETWEEN ?1 AND ?2 GROUP BY i.product_id ORDER BY qty DESC LIMIT 10`).bind(from, to).all(),
    db.prepare(`SELECT a.addon_id AS id, MAX(a.name) AS name, SUM(a.qty) AS qty, SUM(a.line_total) AS amount
                FROM transaction_item_addons a JOIN transactions t ON t.id=a.transaction_id
                WHERE t.local_date BETWEEN ?1 AND ?2 GROUP BY a.addon_id ORDER BY qty DESC LIMIT 10`).bind(from, to).all(),
    db.prepare(`${DAYS_SQL} WHERE t.local_date BETWEEN ?1 AND ?2 GROUP BY t.local_date ORDER BY t.local_date DESC`).bind(from, to).all<any>(),
  ]);

  const cogsComplete = sum.unknownCogs === 0;
  const grossProfit = sum.txCount > 0 && cogsComplete ? sum.revenue - sum.cogs : null;
  const netProfit = grossProfit !== null && exp.n > 0 ? grossProfit - exp.total : null;
  const note = sum.txCount === 0 ? null
    : !cogsComplete ? "Modal sebagian produk/addon belum diisi di menu Produk."
    : exp.n === 0 ? "Belum ada pengeluaran operasional yang dicatat pada periode ini." : null;

  return c.json({
    from, to, group,
    summary: {
      revenue: sum.revenue, txCount: sum.txCount, mainQty: sum.mainQty, addonQty: sum.addonQty,
      avgTx: sum.txCount ? Math.round(sum.revenue / sum.txCount) : 0,
      cogs: cogsComplete ? sum.cogs : null, expenses: exp.total, expenseCount: exp.n,
      grossProfit, netProfit, profitNote: note,
    },
    series: series.results, topProducts: prods.results, topAddons: adds.results,
    recaps: days.results.map((d) => ({ ...d, status: dayStatus(d) })),
  });
});

reports.get("/expenses", async (c) => {
  const from = c.req.query("from"), to = c.req.query("to");
  if (!isDate(from) || !isDate(to)) throw new HttpError(400, "Rentang tanggal tidak valid");
  const { results } = await c.env.DB.prepare(
    `SELECT id,name,amount,local_date AS date,note FROM expenses WHERE local_date BETWEEN ?1 AND ?2 ORDER BY local_date DESC, created_at DESC`)
    .bind(from, to).all();
  return c.json(results);
});
reports.post("/expenses", async (c) => {
  const b = await body(c);
  const name = str(b.name, 80, "Nama pengeluaran");
  const amount = int(b.amount, 1, 1_000_000_000, "Nominal");
  const date = b.date === undefined ? wibDate() : isDate(b.date) ? b.date : (() => { throw new HttpError(400, "Tanggal tidak valid"); })();
  const note = typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 200) : null;
  const id = uid();
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO expenses (id,name,amount,local_date,note,created_at) VALUES (?1,?2,?3,?4,?5,?6)")
      .bind(id, name, amount, date, note, nowIso()),
    auditStmt(c.env.DB, "expense_create", "expense", id, { name, amount, date }),
    bumpStmt(c.env.DB),
  ]);
  return c.json({ id }, 201);
});
reports.delete("/expenses/:id", async (c) => {
  const id = c.req.param("id");
  const e = await c.env.DB.prepare("SELECT name,amount FROM expenses WHERE id=?1").bind(id).first();
  if (!e) throw new HttpError(404, "Pengeluaran tidak ditemukan");
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM expenses WHERE id=?1").bind(id),
    auditStmt(c.env.DB, "expense_delete", "expense", id, e),
    bumpStmt(c.env.DB),
  ]);
  return c.json({ ok: true });
});
