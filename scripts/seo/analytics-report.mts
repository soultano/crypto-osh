// Weekly traffic report from Google Analytics 4 and Search Console, written
// to content/seo/analytics/YYYY-MM-DD.md (and .json with the raw numbers),
// so the team can read how the site grows without opening GA4.
//
// Same Google sign-in as the SEO agent (see google.mts): in GitHub Actions
// a short-lived GOOGLE_ACCESS_TOKEN from Workload Identity Federation.
// Env: GOOGLE_ACCESS_TOKEN or GOOGLE_SA_JSON, GA4_PROPERTY (default
// 561607695), REPORT_DAYS (default 7: this week against the week before).

import fs from "node:fs";
import path from "node:path";
import { searchConsole } from "./google.mts";

const property = process.env.GA4_PROPERTY || "561607695";
const days = Math.max(1, Number(process.env.REPORT_DAYS) || 7);
const token = process.env.GOOGLE_ACCESS_TOKEN;
if (!token) {
  console.log("No GOOGLE_ACCESS_TOKEN: nothing to report.");
  process.exit(1);
}

type Report = { rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] };
async function run(body: unknown): Promise<Report> {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`GA4: ${res.status} ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as Report;
}

const n = (v: string) => Number(v) || 0;
const iso = (offset: number) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);
const cur = { startDate: iso(days), endDate: iso(1) };
const prev = { startDate: iso(days * 2), endDate: iso(days + 1) };
const metrics = [{ name: "sessions" }, { name: "activeUsers" }, { name: "newUsers" }, { name: "screenPageViews" }, { name: "engagementRate" }, { name: "averageSessionDuration" }];

type Row = { key: string; sessions: number; users: number; newUsers: number; views: number; engagement: number; seconds: number };
const rows = (r: Report): Row[] =>
  (r.rows ?? []).map((x) => ({
    key: (x.dimensionValues ?? []).map((d) => d.value).join(" | "),
    sessions: n(x.metricValues[0].value),
    users: n(x.metricValues[1].value),
    newUsers: n(x.metricValues[2].value),
    views: n(x.metricValues[3].value),
    engagement: n(x.metricValues[4].value),
    seconds: n(x.metricValues[5].value),
  }));

async function by(dimension: string | null, range = cur, limit = 15): Promise<Row[]> {
  const r = await run({
    dateRanges: [range],
    ...(dimension ? { dimensions: [{ name: dimension }] } : {}),
    metrics,
    ...(dimension ? { orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit } : {}),
  });
  return rows(r).map((x) => (dimension ? x : { ...x, key: "total" }));
}

const [total, totalPrev, daily, channels, channelsPrev, sources, landings, countries, cities, languages, devices] = await Promise.all([
  by(null),
  by(null, prev),
  run({ dateRanges: [{ startDate: iso(42), endDate: iso(1) }], dimensions: [{ name: "date" }], metrics, orderBys: [{ dimension: { dimensionName: "date" } }], limit: 60 }).then(rows),
  by("sessionDefaultChannelGroup"),
  by("sessionDefaultChannelGroup", prev),
  by("sessionSourceMedium", cur, 20),
  by("landingPage", cur, 20),
  by("country", cur, 10),
  by("city", cur, 10),
  by("language", cur, 8),
  by("deviceCategory", cur, 5),
]);

let gsc: Awaited<ReturnType<typeof searchConsole>> = null;
try {
  gsc = await searchConsole();
} catch (e) {
  console.log(`Search Console skipped: ${(e as Error).message}`);
}

const t = total[0] ?? { sessions: 0, users: 0, newUsers: 0, views: 0, engagement: 0, seconds: 0 };
const p = totalPrev[0] ?? { sessions: 0, users: 0, newUsers: 0, views: 0, engagement: 0, seconds: 0 };
const pct = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)}%` : "—");
const pc = (x: number) => `${Math.round(x * 100)}%`;
const sec = (x: number) => `${Math.round(x)} с`;
const table = (title: string, list: Row[], label: string) =>
  list.length
    ? [`### ${title}`, "", `| ${label} | Сессии | Пользователи | Вовлечённость | Время |`, "|---|---:|---:|---:|---:|", ...list.map((r) => `| ${r.key || "(не задано)"} | ${r.sessions} | ${r.users} | ${pc(r.engagement)} | ${sec(r.seconds)} |`), ""]
    : [];

// Weeks from the daily rows, newest last, for the trend line.
const weeks = new Map<string, number>();
for (const d of daily) {
  const date = new Date(`${d.key.slice(0, 4)}-${d.key.slice(4, 6)}-${d.key.slice(6, 8)}T00:00:00Z`);
  const ago = Math.floor((Date.now() - 864e5 - date.getTime()) / (7 * 864e5));
  const label = `${ago === 0 ? "эта неделя" : `${ago} нед. назад`}`;
  weeks.set(label, (weeks.get(label) ?? 0) + d.sessions);
}

const prevChannel = new Map(channelsPrev.map((c) => [c.key, c.sessions]));
const gscTotals = gsc
  ? {
      clicks: gsc.pages.reduce((s, r) => s + r.clicks, 0),
      impressions: gsc.pages.reduce((s, r) => s + r.impressions, 0),
      prevClicks: gsc.previousPages.reduce((s, r) => s + r.clicks, 0),
      prevImpressions: gsc.previousPages.reduce((s, r) => s + r.impressions, 0),
    }
  : null;

const today = new Date().toISOString().slice(0, 10);
const md = [
  `## Отчёт посещаемости, ${today}`,
  "",
  `Период: ${cur.startDate} — ${cur.endDate} (${days} дн.), сравнение с ${prev.startDate} — ${prev.endDate}. Боты и визиты команды в GA4 не считаются с 17 декабря.`,
  "",
  "### Итого",
  "",
  "| | Сейчас | Было | Изменение |",
  "|---|---:|---:|---:|",
  `| Сессии | ${t.sessions} | ${p.sessions} | ${pct(t.sessions, p.sessions)} |`,
  `| Пользователи | ${t.users} | ${p.users} | ${pct(t.users, p.users)} |`,
  `| Новые пользователи | ${t.newUsers} | ${p.newUsers} | ${pct(t.newUsers, p.newUsers)} |`,
  `| Просмотры страниц | ${t.views} | ${p.views} | ${pct(t.views, p.views)} |`,
  `| Вовлечённость | ${pc(t.engagement)} | ${pc(p.engagement)} | |`,
  `| Среднее время | ${sec(t.seconds)} | ${sec(p.seconds)} | |`,
  "",
  "### Сессии по неделям (6 недель)",
  "",
  ...[...weeks.entries()].reverse().map(([k, v]) => `- ${k}: ${v}`),
  "",
  "### Каналы",
  "",
  "| Канал | Сессии | Было | Вовлечённость |",
  "|---|---:|---:|---:|",
  ...channels.map((c) => `| ${c.key} | ${c.sessions} | ${prevChannel.get(c.key) ?? 0} | ${pc(c.engagement)} |`),
  "",
  ...table("Источники", sources, "Источник / канал"),
  ...table("Страницы входа", landings, "Страница"),
  ...table("Страны", countries, "Страна"),
  ...table("Города", cities, "Город"),
  ...table("Язык браузера", languages, "Язык"),
  ...table("Устройства", devices, "Устройство"),
  ...(gsc && gscTotals
    ? [
        "### Google Поиск (28 дней)",
        "",
        `Клики: ${gscTotals.clicks} (было ${gscTotals.prevClicks}), показы: ${gscTotals.impressions} (было ${gscTotals.prevImpressions}).`,
        "",
        "| Страница | Клики | Показы | Позиция |",
        "|---|---:|---:|---:|",
        ...[...gsc.pages]
          .sort((a, b) => b.impressions - a.impressions)
          .slice(0, 20)
          .map((r) => `| ${r.page.replace(/^https?:\/\/[^/]+/, "")} | ${r.clicks} | ${r.impressions} | ${r.position.toFixed(1)} |`),
        "",
        "Запросы:",
        "",
        ...[...gsc.rows]
          .sort((a, b) => b.impressions - a.impressions)
          .slice(0, 20)
          .map((r) => `- «${r.query}»: ${r.impressions} показов, ${r.clicks} кликов, позиция ${r.position.toFixed(1)}`),
        "",
      ]
    : []),
].join("\n");

const dir = "content/seo/analytics";
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `${today}.md`), md + "\n");
fs.writeFileSync(
  path.join(dir, `${today}.json`),
  JSON.stringify({ property, current: cur, previous: prev, total: t, totalPrev: p, daily, channels, channelsPrev, sources, landings, countries, cities, languages, devices, gsc: gscTotals }, null, 1) + "\n",
);
console.log(md);
