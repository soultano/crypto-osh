// Crypto prices in Uzbek som: dollar prices times the Central Bank of
// Uzbekistan dollar rate. They come only from content/prices-snapshot.json,
// saved once a day with the USDT rates (.github/workflows/daily-rates.yml), so
// pages stay static and use no Vercel functions or repeated cache writes. The
// page shows the snapshot's own time.

import snapshotFile from "@/content/prices-snapshot.json";
import { coins, type CoinQuotes } from "./prices-live";

export { coins } from "./prices-live";

export type CoinPrice = { symbol: string; name: string; usd: number; uzs: number; change24h: number | null };
export type Prices = { usdUzs: number; cbuDate: string; coins: CoinPrice[]; fetchedAt: string };
export type PricesSnapshot = { fetchedAt: string | null; usdUzs: number | null; cbuDate: string; coins: CoinQuotes };

export async function getPrices(): Promise<Prices | null> {
  const snap = snapshotFile as PricesSnapshot;
  const { usdUzs, fetchedAt } = snap;
  if (!fetchedAt || !usdUzs) return null;
  const list: CoinPrice[] = [];
  for (const c of coins) {
    const q = snap.coins[c.symbol];
    if (q) list.push({ symbol: c.symbol, name: c.name, usd: q.usd, uzs: q.usd * usdUzs, change24h: q.change24h });
  }
  return list.length ? { usdUzs, cbuDate: snap.cbuDate, coins: list, fetchedAt } : null;
}

export function fmtUzs(n: number): string {
  const digits = n >= 100 ? 0 : n >= 1 ? 2 : 4;
  return n.toLocaleString("ru-RU", { maximumFractionDigits: digits }).replace(/,/g, ".");
}

export function fmtUsd(n: number): string {
  const digits = n >= 100 ? 2 : n >= 1 ? 3 : 5;
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
}
