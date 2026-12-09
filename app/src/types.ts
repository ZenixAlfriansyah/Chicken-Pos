export type Item = { id: string; name: string; price: number; cost: number | null; active: boolean; sort: number };
export type Tier = "sangat_baik" | "cukup_baik" | "baik" | "lumayan_buruk" | "sangat_buruk" | "belum_diatur";
export type Dash = {
  today: string; weekStart: string; weekEnd: string; storeName: string;
  revenue: number; qty: number; txCount: number; prevRevenue: number; deltaPct: number | null;
  target: number; pct: number | null; status: Tier;
};
export type DayStatus = "open" | "closed" | "needs_recap";
export type DaySummary = {
  date: string; txCount: number; revenue: number; mainQty: number; addonQty: number;
  closedAt: string | null; revision: number | null; lateCount: number; status: DayStatus;
};
export type Qty = { id: string; name: string; qty: number; amount: number };
export type Tx = {
  id: string; createdAt: string; total: number; mainQty: number; addonQty: number;
  items: { name: string; qty: number; lineTotal: number; addons: { name: string; qty: number }[] }[];
};
export type DayDetail = { summary: DaySummary; products: Qty[]; addons: Qty[]; transactions: Tx[] };
export type Report = {
  from: string; to: string; group: string;
  summary: {
    revenue: number; txCount: number; mainQty: number; addonQty: number; avgTx: number;
    cogs: number | null; expenses: number; expenseCount: number;
    grossProfit: number | null; netProfit: number | null; profitNote: string | null;
  };
  series: { bucket: string; revenue: number; mainQty: number; txCount: number }[];
  topProducts: Qty[]; topAddons: Qty[]; recaps: DaySummary[];
};
export type Expense = { id: string; name: string; amount: number; date: string; note: string | null };
