export const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const rupiah = (n: number) => (n < 0 ? "-Rp" : "Rp") + num(Math.abs(n));
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const parts = (s: string) => s.split("-").map(Number) as [number, number, number];
export const tgl = (s: string) => { const [y, m, d] = parts(s); return `${d} ${BULAN[m - 1]} ${y}`; };
export const tglPendek = (s: string) => { const [, m, d] = parts(s); return `${d} ${BULAN[m - 1].slice(0, 3)}`; };
export const hariTgl = (s: string) => `${HARI[new Date(s + "T00:00:00Z").getUTCDay()]}, ${tgl(s)}`;
const wib = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString();
export const jam = (iso: string) => wib(iso).slice(11, 16);
export const tglJam = (iso: string) => `${tgl(wib(iso).slice(0, 10))}, ${jam(iso)} WIB`;
export const addDays = (s: string, n: number) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const weekStart = (s: string) => addDays(s, -((new Date(s + "T00:00:00Z").getUTCDay() + 6) % 7));
export const monthStart = (s: string) => s.slice(0, 7) + "-01";
export const monthEnd = (s: string) => { const d = new Date(monthStart(s) + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1, 0); return d.toISOString().slice(0, 10); };
export const uuid = () => (crypto as Crypto & { randomUUID: () => string }).randomUUID();

export const ringkas = (n: number) => (n % 1000 === 0 ? `${n / 1000}rb` : rupiah(n));
