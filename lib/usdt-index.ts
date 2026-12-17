// Weekly USDT/UZS index: what licensed exchangers in Uzbekistan charged for
// 1 USDT, week by week. Built from content/usdt-history.json, one entry per
// Tashkent day with each exchanger's last verified buy and sell rate that day
// (scripts/rates/update.mts writes today's entry on every run; the start was
// backfilled from the git history of content/usdt-rates.json, 14 Oct 2026).
//
// A day's rate is the median across exchangers, so one odd quote does not move
// it; a week's rate is the average of its days. Weeks run Monday to Sunday.

import history from "@/content/usdt-history.json";
import { providers, type ProviderId } from "@/lib/usdt";

export type DayQuotes = { day: string; quotes: Partial<Record<ProviderId, { buy: number | null; sell: number | null }>> };
export const days = (history as { days: DayQuotes[] }).days;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const vals = (d: DayQuotes, k: "buy" | "sell") =>
  Object.values(d.quotes)
    .map((q) => q?.[k])
    .filter((v): v is number => typeof v === "number");

export type DayPoint = { day: string; buy: number; sell: number };
export const daily: DayPoint[] = days
  .filter((d) => vals(d, "buy").length && vals(d, "sell").length)
  .map((d) => ({ day: d.day, buy: median(vals(d, "buy")), sell: median(vals(d, "sell")) }));

// Monday of the week a YYYY-MM-DD day falls in.
export function weekStart(day: string): string {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}
export function addDays(day: string, n: number): string {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export type ProviderWeek = { id: ProviderId; name: string; buy: number | null; sell: number | null };
export type Week = {
  start: string;
  end: string;
  days: number;
  buy: number;
  sell: number;
  spread: number; // buy − sell, som
  low: number; // cheapest daily median buy
  high: number; // dearest daily median buy
  buyChange: number | null; // % vs the week before
  sellChange: number | null;
  providers: ProviderWeek[];
  bestBuy: ProviderWeek | null; // cheapest to buy USDT at, on average
  bestSell: ProviderWeek | null; // pays the most for USDT, on average
};

const round = (n: number) => Math.round(n);
const pct = (a: number, b: number) => Math.round(((a - b) / b) * 10000) / 100;

export function weeks(): Week[] {
  const groups = new Map<string, DayPoint[]>();
  for (const p of daily) {
    const w = weekStart(p.day);
    groups.set(w, [...(groups.get(w) ?? []), p]);
  }
  const out: Week[] = [];
  for (const [start, pts] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    const inWeek = days.filter((d) => weekStart(d.day) === start);
    const per = providers
      .map((p) => {
        const b = inWeek.map((d) => d.quotes[p.id]?.buy).filter((v): v is number => typeof v === "number");
        const s = inWeek.map((d) => d.quotes[p.id]?.sell).filter((v): v is number => typeof v === "number");
        return { id: p.id, name: p.name, buy: b.length ? round(mean(b)) : null, sell: s.length ? round(mean(s)) : null, n: Math.max(b.length, s.length) };
      })
      .filter((p) => p.n > 0);
    // Best only among exchangers quoted on at least half the week's days.
    const steady = per.filter((p) => p.n * 2 >= pts.length);
    const pick = (k: "buy" | "sell", better: (a: number, b: number) => boolean) => {
      const live = steady.filter((p) => p[k] != null);
      return live.length < 2 ? null : live.reduce((a, p) => (better(p[k]!, a[k]!) ? p : a));
    };
    const buy = round(mean(pts.map((p) => p.buy)));
    const sell = round(mean(pts.map((p) => p.sell)));
    const prev = out[out.length - 1];
    const strip = (p: (typeof per)[number] | null): ProviderWeek | null => (p ? { id: p.id, name: p.name, buy: p.buy, sell: p.sell } : null);
    out.push({
      start,
      end: addDays(start, 6),
      days: pts.length,
      buy,
      sell,
      spread: buy - sell,
      low: round(Math.min(...pts.map((p) => p.buy))),
      high: round(Math.max(...pts.map((p) => p.buy))),
      buyChange: prev ? pct(buy, prev.buy) : null,
      sellChange: prev ? pct(sell, prev.sell) : null,
      providers: per.map(strip) as ProviderWeek[],
      bestBuy: strip(pick("buy", (a, b) => a < b)),
      bestSell: strip(pick("sell", (a, b) => a > b)),
    });
  }
  return out;
}
