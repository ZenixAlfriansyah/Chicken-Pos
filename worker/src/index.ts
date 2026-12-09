import { Hono } from "hono";
import { cors } from "hono/cors";
import { addons, products, settings } from "./catalog";
import { reports } from "./reports";
import { sales } from "./sales";
import { type AppEnv, HttpError } from "./lib";

const app = new Hono<AppEnv>();

app.use("/api/*", cors({ origin: "*", allowHeaders: ["X-App-Key", "Content-Type"], allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"], maxAge: 86400 }));
app.get("/api/health", (c) => c.json({ ok: true }));

// Tanpa login. Jika secret APP_KEY diisi di Cloudflare, hanya aplikasi yang membawa kunci itu yang boleh mengakses data.
const api = new Hono<AppEnv>();
api.use("*", async (c, next) => {
  if (c.env.APP_KEY && c.req.header("X-App-Key") !== c.env.APP_KEY) throw new HttpError(401, "Kunci aplikasi tidak cocok. Periksa APP_KEY di Cloudflare dan GitHub.");
  await next();
});
api.route("/products", products);
api.route("/addons", addons);
api.route("/settings", settings);
api.route("/", sales);
api.route("/", reports);
app.route("/api", api);

app.notFound((c) => c.json({ error: "Alamat tidak ditemukan" }, 404));
app.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status as 400);
  console.error(err);
  return c.json({ error: "Terjadi kesalahan di server. Coba lagi." }, 500);
});

export default app;
