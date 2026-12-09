import type { Context } from "hono";

export type Env = { DB: D1Database; APP_KEY?: string };
export type AppEnv = { Bindings: Env };
export type Ctx = Context<AppEnv>;

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// ---------- waktu (WIB = UTC+7, tanpa DST) ----------
const WIB_MS = 7 * 3600 * 1000;
export const nowIso = () => new Date().toISOString();
export const wibDate = (d = new Date()) => new Date(d.getTime() + WIB_MS).toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => {
  const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const weekStart = (s: string) => addDays(s, -((new Date(s + "T00:00:00Z").getUTCDay() + 6) % 7));
export const isDate = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z")) &&
  new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;

// ---------- validasi ----------
export function int(v: unknown, min: number, max: number, label: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max)
    throw new HttpError(400, `${label} harus berupa angka bulat ${min}–${max}`);
  return v;
}
export function str(v: unknown, max: number, label: string): string {
  if (typeof v !== "string" || !v.trim()) throw new HttpError(400, `${label} wajib diisi`);
  const t = v.trim();
  if (t.length > max) throw new HttpError(400, `${label} maksimal ${max} karakter`);
  return t;
}
export async function body(c: Ctx): Promise<Record<string, unknown>> {
  try {
    const b = await c.req.json();
    if (b && typeof b === "object" && !Array.isArray(b)) return b as Record<string, unknown>;
  } catch { /* jatuh ke error di bawah */ }
  throw new HttpError(400, "Data yang dikirim tidak valid");
}

export const uid = () => crypto.randomUUID();

// ---------- statement pembantu (dipakai di db.batch) ----------
export const bumpStmt = (db: D1Database) =>
  db.prepare("UPDATE store_settings SET value = CAST(value AS INTEGER) + 1 WHERE key = 'data_version'");
export const auditStmt = (db: D1Database, action: string, entity: string | null, entityId: string | null, detail?: unknown) =>
  db.prepare("INSERT INTO audit_logs (id,action,entity,entity_id,detail,created_at) VALUES (?1,?2,?3,?4,?5,?6)")
    .bind(uid(), action, entity, entityId, detail ? JSON.stringify(detail) : null, nowIso());

export async function getSetting(db: D1Database, key: string) {
  const r = await db.prepare("SELECT value FROM store_settings WHERE key=?1").bind(key).first<{ value: string }>();
  return r?.value ?? null;
}

export function tier(pct: number | null) {
  if (pct === null) return "belum_diatur";
  if (pct >= 100) return "sangat_baik";
  if (pct >= 80) return "cukup_baik";
  if (pct >= 60) return "baik";
  if (pct >= 30) return "lumayan_buruk";
  return "sangat_buruk";
}
