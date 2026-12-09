const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/$/, "");
const KEY = import.meta.env.VITE_APP_KEY as string | undefined;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: opts.method ?? "GET",
      headers: { "Content-Type": "application/json", ...(KEY ? { "X-App-Key": KEY } : {}) },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(0, "Tidak bisa terhubung ke server. Periksa internet lalu coba lagi.");
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* kosong */ }
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Terjadi kesalahan. Coba lagi.");
  return data as T;
}
