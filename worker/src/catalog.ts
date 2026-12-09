import { Hono } from "hono";
import { type AppEnv, HttpError, auditStmt, body, bumpStmt, getSetting, int, nowIso, str, uid } from "./lib";

type Row = { id: string; name: string; price: number; cost: number | null; active: number; sort: number };
const out = (r: Row) => ({ ...r, active: !!r.active });

function crud(table: "products" | "addons", minPrice: number, usedSql: string, label: string) {
  const r = new Hono<AppEnv>();

  function parse(b: Record<string, unknown>, partial: boolean) {
    const v: { name?: string; price?: number; cost?: number | null; active?: number } = {};
    if (!partial || "name" in b) v.name = str(b.name, 60, "Nama");
    if (!partial || "price" in b) v.price = int(b.price, minPrice, 10_000_000, "Harga");
    if ("cost" in b) v.cost = b.cost === null || b.cost === "" ? null : int(b.cost, 0, 10_000_000, "Modal");
    if ("active" in b) v.active = b.active ? 1 : 0;
    return v;
  }
  async function dup(db: D1Database, name: string, exceptId?: string) {
    const d = await db.prepare(`SELECT id FROM ${table} WHERE lower(name)=lower(?1) AND id<>?2`).bind(name, exceptId ?? "").first();
    if (d) throw new HttpError(409, `${label} bernama "${name}" sudah ada`);
  }

  r.get("/", async (c) => {
    const { results } = await c.env.DB.prepare(`SELECT id,name,price,cost,active,sort FROM ${table} ORDER BY active DESC, sort, name`).all<Row>();
    return c.json(results.map(out));
  });
  r.post("/", async (c) => {
    const v = parse(await body(c), false);
    await dup(c.env.DB, v.name!);
    const id = uid(), now = nowIso();
    const max = await c.env.DB.prepare(`SELECT COALESCE(MAX(sort),-1)+1 n FROM ${table}`).first<{ n: number }>();
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO ${table} (id,name,price,cost,active,sort,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?7)`)
        .bind(id, v.name, v.price, v.cost ?? null, v.active ?? 1, max?.n ?? 0, now),
      auditStmt(c.env.DB, `${table}_create`, table, id, v),
      bumpStmt(c.env.DB),
    ]);
    return c.json({ id }, 201);
  });
  r.put("/:id", async (c) => {
    const id = c.req.param("id");
    const cur = await c.env.DB.prepare(`SELECT id FROM ${table} WHERE id=?1`).bind(id).first();
    if (!cur) throw new HttpError(404, `${label} tidak ditemukan`);
    const v = parse(await body(c), true);
    if (v.name) await dup(c.env.DB, v.name, id);
    const keys = Object.keys(v) as (keyof typeof v)[];
    if (!keys.length) throw new HttpError(400, "Tidak ada perubahan");
    const sets = keys.map((k, i) => `${k}=?${i + 1}`).join(",");
    await c.env.DB.batch([
      c.env.DB.prepare(`UPDATE ${table} SET ${sets}, updated_at=?${keys.length + 1} WHERE id=?${keys.length + 2}`)
        .bind(...keys.map((k) => v[k] ?? null), nowIso(), id),
      auditStmt(c.env.DB, `${table}_update`, table, id, v),
      bumpStmt(c.env.DB),
    ]);
    return c.json({ ok: true });
  });
  r.delete("/:id", async (c) => {
    const id = c.req.param("id");
    const cur = await c.env.DB.prepare(`SELECT name FROM ${table} WHERE id=?1`).bind(id).first<{ name: string }>();
    if (!cur) throw new HttpError(404, `${label} tidak ditemukan`);
    if (await c.env.DB.prepare(usedSql).bind(id).first())
      throw new HttpError(409, `${label} ini sudah pernah dipakai di transaksi, jadi tidak bisa dihapus. Nonaktifkan saja agar riwayat tetap aman.`);
    await c.env.DB.batch([
      c.env.DB.prepare(`DELETE FROM ${table} WHERE id=?1`).bind(id),
      auditStmt(c.env.DB, `${table}_delete`, table, id, { name: cur.name }),
      bumpStmt(c.env.DB),
    ]);
    return c.json({ ok: true });
  });
  return r;
}

export const products = crud("products", 1, "SELECT 1 FROM transaction_items WHERE product_id=?1 LIMIT 1", "Produk");
export const addons = crud("addons", 0, "SELECT 1 FROM transaction_item_addons WHERE addon_id=?1 LIMIT 1", "Addon");

export const settings = new Hono<AppEnv>();
settings.get("/", async (c) => c.json({
  storeName: (await getSetting(c.env.DB, "store_name")) ?? "",
  weeklyTarget: Number((await getSetting(c.env.DB, "weekly_target")) ?? 0),
}));
settings.put("/", async (c) => {
  const b = await body(c);
  const st: D1PreparedStatement[] = [];
  if ("storeName" in b) st.push(c.env.DB.prepare("UPDATE store_settings SET value=?1 WHERE key='store_name'").bind(str(b.storeName, 60, "Nama toko")));
  if ("weeklyTarget" in b) st.push(c.env.DB.prepare("UPDATE store_settings SET value=?1 WHERE key='weekly_target'").bind(String(int(b.weeklyTarget, 0, 1_000_000_000, "Target"))));
  if (!st.length) throw new HttpError(400, "Tidak ada perubahan");
  await c.env.DB.batch([...st, auditStmt(c.env.DB, "settings_update", "settings", null, b), bumpStmt(c.env.DB)]);
  return c.json({ ok: true });
});
