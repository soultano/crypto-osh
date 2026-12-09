// Daily SEO agent for cryptoosh.uz.
//
// The loop, every day:
// 1. Data: Google Search Console (queries, pages, clicks, positions, this
//    28 days vs the 28 before), Google Analytics 4 (where visitors land,
//    from which channel, whether they stay and what they read), a check of
//    every page in the sitemap, and Google/Yandex autocomplete for our
//    topics (what people are typing now).
// 2. Claude looks at all of it, searches the web to see which pages rank
//    on top for our most promising queries and why (structure, length,
//    freshness, what they answer first), and decides:
//    - new titles and descriptions for pages that are shown but rarely
//      clicked, or that rank 5–20 for a query they don't name
//      (content/seo/overrides.json); and takes back its own earlier
//      changes that did not help;
//    - one new evergreen guide (uz, ru, en) for a query people search
//      and we have no page for (content/articles, tag "qollanma", so it
//      is linked from every article);
//    - a short report in Russian with what it saw and what it changed.
// 3. The workflow (.github/workflows/seo-agent.yml) opens a pull request
//    with the changes and the report. After the merge Vercel redeploys and
//    scripts/seo/indexnow.mts asks Yandex and Bing to recrawl the changed
//    pages.
// 4. content/seo/history.json keeps what was changed and the numbers on
//    that day, so the next runs can judge whether a change worked.
//
// Run: ANTHROPIC_API_KEY=... and/or GEMINI_API_KEY=... node scripts/seo/agent.mts
// Env: GOOGLE_SA_JSON, GSC_SITE, GA4_PROPERTY (see google.mts), SITE_URL
// (default https://www.cryptoosh.uz), SEO_EFFORT (low | medium | high,
// default high), SEO_NEW_ARTICLES (0–2, default 1), SEO_DRY_RUN=1 to only
// collect the data into seo-data.json.

import { askJson, lastAnswer } from "../llm.mts";
import fs from "node:fs";
import path from "node:path";
import { auditSite, suggestions } from "./audit.mts";
import { factCheckedGuide } from "./facts.mts";
import { analytics, searchConsole, type GscRow } from "./google.mts";

const root = process.cwd();
const site = (process.env.SITE_URL || "https://www.cryptoosh.uz").replace(/\/$/, "");
const articlesDir = path.join(root, "content", "articles");
const overridesPath = path.join(root, "content", "seo", "overrides.json");
const historyPath = path.join(root, "content", "seo", "history.json");
const reportPath = path.join(root, "seo-report.md");
const changedPath = path.join(root, "seo-changed.json");
const EFFORT = (["low", "medium", "high"] as const).find((e) => e === process.env.SEO_EFFORT) ?? "high";
const NEW_ARTICLES = Math.max(0, Math.min(2, Number(process.env.SEO_NEW_ARTICLES ?? 1) || 0));

type Text = { title: string; summary: string; body: string[]; take: string };
type Article = { slug: string; date: string; updated?: string; tags: string[]; sources: { name: string; url: string }[] } & Record<"uz" | "ru" | "en", Text>;
type Override = { title?: string; description?: string; reason?: string; since?: string };
type HistoryEntry = { date: string; changes: string[]; articles: string[]; totals?: { clicks: number; impressions: number }; pages?: Record<string, { clicks: number; impressions: number; position: number }> };

function readJson<T>(p: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function articles(): Article[] {
  if (!fs.existsSync(articlesDir)) return [];
  return fs
    .readdirSync(articlesDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => readJson<Article | null>(path.join(articlesDir, f), null))
    .filter((a): a is Article => !!a?.slug);
}

function tashkent(d = new Date()): { day: string; iso: string } {
  const t = new Date(d.getTime() + 5 * 3.6e6);
  return { day: t.toISOString().slice(0, 10), iso: `${t.toISOString().slice(0, 19)}+05:00` };
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").slice(0, 8).join("-");
}

// "/ru/kurs" or full URL -> "ru/kurs", the key used in overrides.json.
function keyOf(url: string): string {
  let p = url;
  try {
    p = new URL(url, site).pathname;
  } catch {
    // keep
  }
  return p.replace(/^\/+|\/+$/g, "");
}

function byPage(rows: GscRow[]): Map<string, { clicks: number; impressions: number; position: number; queries: string[] }> {
  const m = new Map<string, { clicks: number; impressions: number; posSum: number; queries: string[] }>();
  for (const r of rows) {
    const k = keyOf(r.page);
    const e = m.get(k) ?? { clicks: 0, impressions: 0, posSum: 0, queries: [] };
    e.clicks += r.clicks;
    e.impressions += r.impressions;
    e.posSum += r.position * r.impressions;
    e.queries.push(r.query);
    m.set(k, e);
  }
  return new Map([...m].map(([k, e]) => [k, { clicks: e.clicks, impressions: e.impressions, position: e.impressions ? e.posSum / e.impressions : 0, queries: e.queries }]));
}

// ---------- AI (Claude, or free Gemini as fallback: scripts/llm.mts) ----------

const textSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary", "body", "take"],
  properties: {
    title: { type: "string", description: "H1 and SEO title, up to ~60 characters, contains the target query naturally." },
    summary: { type: "string", description: "Meta description and lead, 120–160 characters, answers the query." },
    body: { type: "array", items: { type: "string" }, description: "6–12 paragraphs. A paragraph may start with a short question as its own heading, e.g. 'Qayerdan sotib olish mumkin?' followed by the answer." },
    take: { type: "string", description: "2–4 sentences: the practical bottom line for a reader in Uzbekistan." },
  },
} as const;

const outputSchema = {
  type: "object",
  additionalProperties: false,
  required: ["report_ru", "overrides", "remove_overrides", "new_articles", "next_ideas"],
  properties: {
    report_ru: { type: "string", description: "Markdown report in Russian for the site owner: what the data shows (numbers), what the top results for our key queries have in common, what you changed and why, what to watch. Up to ~400 words." },
    overrides: {
      type: "array",
      description: "New or changed title/description for existing pages. Key = path without leading slash, e.g. 'ru/kurs', 'uz', 'uz/news/<slug>'. Up to 6 per day.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["key", "title", "description", "reason"],
        properties: {
          key: { type: "string" },
          title: { type: "string", description: "Up to ~60 characters, without ' · Crypto Osh' (added by the site). Empty string keeps the current title." },
          description: { type: "string", description: "120–160 characters. Empty string keeps the current description." },
          reason: { type: "string", description: "One line: the query/metric this targets." },
        },
      },
    },
    remove_overrides: { type: "array", items: { type: "string" }, description: "Keys of earlier overrides to take back because the numbers got worse." },
    new_articles: {
      type: "array",
      description: `Up to ${NEW_ARTICLES} new evergreen guide(s) for queries we have no good page for. Empty if nothing is worth writing today.`,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["slug", "target_query", "tags", "sources", "uz", "ru", "en"],
        properties: {
          slug: { type: "string", description: "Latin lowercase words joined by hyphens, 3–7 words, ideally the Uzbek query, e.g. 'usdt-qanday-sotib-olinadi'." },
          target_query: { type: "string" },
          tags: { type: "array", items: { type: "string" }, description: "2–4 lowercase tags; 'qollanma' is added automatically." },
          sources: {
            type: "array",
            items: { type: "object", additionalProperties: false, required: ["name", "url"], properties: { name: { type: "string" }, url: { type: "string" } } },
            description: "2–5 https sources you actually used (official ones first).",
          },
          uz: textSchema,
          ru: textSchema,
          en: textSchema,
        },
      },
    },
    next_ideas: { type: "array", items: { type: "string" }, description: "Up to 5 bigger ideas (in Russian) that need a person: new sections, tools, pages." },
  },
} as const;

type Out = {
  report_ru: string;
  overrides: { key: string; title: string; description: string; reason: string }[];
  remove_overrides: string[];
  new_articles: ({ slug: string; target_query: string; tags: string[]; sources: { name: string; url: string }[] } & Record<"uz" | "ru" | "en", Text>)[];
  next_ideas: string[];
};

async function think(data: string, dataCompact: string, tone: string): Promise<Out> {
  const system = `You are the SEO agent of Crypto Osh (${site}), a site of the crypto community of Uzbekistan in Uzbek (main, /uz), Russian (/ru) and English (/en): daily crypto news about Uzbekistan, how-to guides, live crypto prices in sums (/kurs), USDT/UZS rates of licensed providers, people of the Uzbek blockchain scene, events.

Every day you get the site's search and visitor data. Your job is to bring more people from Google and Yandex, with changes a person reviews in a pull request:
1. Read the data. Find (a) pages shown in search but rarely clicked (low CTR for their position), (b) queries where we rank 5–20 and a better title or a better page could win, (c) queries people type (autocomplete) where we have no page, (d) landing pages where visitors leave at once (low engagement) and what they probably wanted, (e) technical problems from the audit.
2. For the 2–4 most promising queries, search the web (web_search; add 'Uzbekistan' / 'O'zbekiston' / 'Узбекистан' to the query when it helps) and look at what ranks on top for searchers in Uzbekistan: what those pages have in common (format, length, what they answer in the first lines, freshness, tables, FAQ). Use that pattern for your titles and your guide.
3. Decide changes. Be conservative and evidence-based: change a title only when the data points to it; never change a page that is doing well; never invent numbers, prices, licences or laws. Facts in a guide must come from sources you found today, official ones first (NAPP / napp.uz, CBU / cbu.uz, lex.uz). Prices change daily: link to /kurs instead of quoting a price.
4. Check history: if an earlier override of yours did not improve clicks or CTR after 14+ days, take it back (remove_overrides) or try a different angle.
5. Write the report for the owner in Russian, plain and short, with numbers.

Guides are written for real people in Uzbekistan, in this tone of voice (written in Russian by the founder; apply it to all three languages):

${tone}

Uzbek is Latin script. Titles are honest, without clickbait. Do not mention that you are an AI. If the data is too thin to justify a change, change nothing and say so in the report.`;

  return askJson<Out>({ label: "seo", system, user: data, userCompact: dataCompact, schema: outputSchema,
    accept: (o) => {
      const r = (o as Out)?.report_ru ?? "";
      return r.length < 400 ? `report is ${r.length} characters` : null;
    }, effort: EFFORT, webSearch: true, maxWebSearches: 10 });
}

// ---------- main ----------

function validText(t: Text | undefined): t is Text {
  return !!t && t.title?.length > 5 && t.summary?.length > 20 && Array.isArray(t.body) && t.body.length >= 3 && t.take?.length > 10;
}

function isHttps(u: string): boolean {
  try {
    return new URL(u).protocol === "https:";
  } catch {
    return false;
  }
}

async function main() {
  const { day, iso } = tashkent();
  const overrides = readJson<Record<string, Override>>(overridesPath, {});
  const history = readJson<HistoryEntry[]>(historyPath, []);
  const all = articles();

  console.log("Collecting data…");
  const [gsc, ga4, audit, suggest] = await Promise.all([
    searchConsole().catch((e) => (console.log("Search Console:", String(e)), null)),
    analytics().catch((e) => (console.log("GA4:", String(e)), null)),
    auditSite(site).catch((e) => (console.log("Audit:", String(e)), { pages: [], issues: [`audit failed: ${e}`] })),
    suggestions(readJson(path.join(root, "scripts", "seo", "seeds.json"), {})).catch(() => ({})),
  ]);
  console.log(`GSC rows: ${gsc?.rows.length ?? "n/a"} by query, ${gsc?.pages.length ?? "n/a"} by page, GA4 landings: ${ga4?.landings.length ?? "n/a"}, pages audited: ${audit.pages.length}, issues: ${audit.issues.length}`);

  // Per-page numbers and totals from the page-only report (it keeps the
  // impressions of hidden rare queries); the visible queries are added on.
  const pageReport = (pages: GscRow[], rows: GscRow[]) => {
    const m = byPage(pages.length ? pages : rows);
    if (pages.length) {
      for (const e of m.values()) e.queries = [];
      for (const r of rows) m.get(keyOf(r.page))?.queries.push(r.query);
    }
    return m;
  };
  const pagesNow = gsc ? pageReport(gsc.pages, gsc.rows) : new Map();
  const pagesBefore = gsc ? pageReport(gsc.previousPages, gsc.previous) : new Map();
  const totalRows = gsc ? (gsc.pages.length ? gsc.pages : gsc.rows) : [];
  const totals = gsc ? { clicks: totalRows.reduce((s, r) => s + r.clicks, 0), impressions: totalRows.reduce((s, r) => s + r.impressions, 0) } : undefined;

  const queriesNow = new Map<string, { clicks: number; impressions: number; position: number; pages: string[] }>();
  for (const r of gsc?.rows ?? []) {
    const e = queriesNow.get(r.query) ?? { clicks: 0, impressions: 0, position: 0, pages: [] };
    e.position = (e.position * e.impressions + r.position * r.impressions) / Math.max(1, e.impressions + r.impressions);
    e.clicks += r.clicks;
    e.impressions += r.impressions;
    e.pages.push(keyOf(r.page));
    queriesNow.set(r.query, e);
  }
  const prevQ = new Map<string, number>();
  for (const r of gsc?.previous ?? []) prevQ.set(r.query, (prevQ.get(r.query) ?? 0) + r.impressions);

  const fmt = (n: number, d = 1) => Number(n.toFixed(d));
  const data = {
    today: day,
    site,
    searchConsole: gsc
      ? {
          properties: gsc.sites,
          period: `${gsc.from}..${gsc.to}`,
          totals,
          queries: [...queriesNow]
            .sort((a, b) => b[1].impressions - a[1].impressions)
            .slice(0, 150)
            .map(([q, e]) => ({ q, clicks: e.clicks, impr: e.impressions, impr_prev28d: prevQ.get(q) ?? 0, pos: fmt(e.position), pages: [...new Set(e.pages)].slice(0, 3) })),
          pages: [...pagesNow]
            .sort((a, b) => b[1].impressions - a[1].impressions)
            .slice(0, 80)
            .map(([k, e]) => ({ page: k, clicks: e.clicks, impr: e.impressions, ctr: fmt((100 * e.clicks) / Math.max(1, e.impressions)), pos: fmt(e.position), prev28d: pagesBefore.get(k) ? { clicks: pagesBefore.get(k).clicks, impr: pagesBefore.get(k).impressions, pos: fmt(pagesBefore.get(k).position) } : null, topQueries: [...new Set(e.queries)].slice(0, 5) })),
        }
      : "not connected yet (no GOOGLE_SA_JSON or no access): work from the other data",
    analytics: ga4
      ? {
          landings: ga4.landings.slice(0, 60).map((l) => ({ ...l, engagementRate: fmt(l.engagementRate, 2), avgSeconds: Math.round(l.avgSeconds) })),
          mostRead: ga4.pages.slice(0, 40).map((p) => ({ page: p.page, views: p.views, secPerUser: Math.round(p.engagementSeconds / Math.max(1, p.users)) })),
        }
      : "not connected yet",
    audit: {
      issues: audit.issues.slice(0, 80),
      pages: audit.pages
        .filter((p) => p.url.includes("/ru") || p.url.includes("/uz") || p.url.includes("/en"))
        .slice(0, 300)
        .map((p) => ({ page: keyOf(p.url), title: p.title, description: p.description, words: p.words })),
    },
    autocomplete: suggest,
    ourGuides: all.filter((a) => a.tags.includes("qollanma")).map((a) => ({ slug: a.slug, uz: a.uz.title, ru: a.ru.title })),
    recentNewsTitles: all
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 30)
      .map((a) => a.ru.title),
    currentOverrides: overrides,
    history: history.slice(-30),
  };

  fs.writeFileSync(path.join(root, "seo-data.json"), JSON.stringify(data, null, 2));
  if (process.env.SEO_DRY_RUN === "1") return console.log("Dry run: data in seo-data.json");

  const tone = fs.readFileSync(path.join(root, "scripts", "news", "tone.md"), "utf8");
  // Gemini's free tier takes far fewer input tokens a minute than Claude:
  // the same data, cut to what matters most.
  const compact = {
    ...data,
    searchConsole:
      typeof data.searchConsole === "string"
        ? data.searchConsole
        : { ...data.searchConsole, queries: data.searchConsole.queries.slice(0, 60), pages: data.searchConsole.pages.slice(0, 30) },
    analytics: typeof data.analytics === "string" ? data.analytics : { landings: data.analytics.landings.slice(0, 20), mostRead: data.analytics.mostRead.slice(0, 15) },
    audit: {
      issues: data.audit.issues.slice(0, 25),
      pages: data.audit.pages.filter((p) => !/\/news\//.test(p.page)).slice(0, 60),
      note: "news article pages left out to save space",
    },
    recentNewsTitles: data.recentNewsTitles.slice(0, 10),
    history: data.history.slice(-10),
  };
  const out = await think(`Today's data (JSON):\n\n${JSON.stringify(data)}`, `Today's data (JSON, shortened):\n\n${JSON.stringify(compact)}`, tone);

  const changed: string[] = [];
  const changes: string[] = [];
  const known = new Set(audit.pages.map((p) => keyOf(p.url)));
  for (const k of out.remove_overrides ?? []) {
    if (overrides[k]) {
      delete overrides[k];
      changed.push(k);
      changes.push(`removed override ${k}`);
    }
  }
  for (const o of (out.overrides ?? []).slice(0, 6)) {
    const key = keyOf(o.key);
    if (!/^(uz|ru|en)(\/[a-z0-9/-]*)?$/.test(key) || (known.size && !known.has(key))) {
      console.log(`skip override for unknown page ${o.key}`);
      continue;
    }
    const title = o.title?.trim().replace(/\s*·\s*Crypto Osh$/i, "");
    const description = o.description?.trim();
    const next: Override = { ...(overrides[key] ?? {}), reason: o.reason, since: day };
    if (title && title.length <= 90) next.title = title;
    if (description && description.length <= 220) next.description = description;
    if (!next.title && !next.description) continue;
    overrides[key] = next;
    changed.push(key);
    changes.push(`override ${key}: ${next.title ?? "(title kept)"}`);
  }

  const taken = new Set(all.map((a) => a.slug));
  const created: string[] = [];
  // A guide states licences, laws and company names, and a model without a
  // web search that day writes them from memory (Gemini's free search quota
  // is small). Every guide is therefore rewritten from a fact pack (the NAPP
  // registry read live, free web search, our own notes) and checked claim by
  // claim against it; one that still fails is not published (facts.mts).
  if (lastAnswer.webSearch === false) console.log(`${lastAnswer.model} answered without a web search: guides depend on the fact pack.`);
  const checked: typeof out.new_articles = [];
  const factLog: string[] = [];
  for (const a of (out.new_articles ?? []).slice(0, NEW_ARTICLES)) {
    if (!validText(a.uz) || !validText(a.ru) || !validText(a.en)) continue;
    try {
      const r = await factCheckedGuide(a, tone);
      factLog.push(`- ${a.slug}: ${r.log.join("; ")}`);
      if (r.guide) checked.push(r.guide);
    } catch (e) {
      console.log(`fact check of ${a.slug} failed: ${String(e).slice(0, 300)}`);
      factLog.push(`- ${a.slug}: проверка фактов не выполнилась (${String((e as Error)?.message ?? e).slice(0, 150)}), гайд не опубликован`);
    }
  }
  if (factLog.length) out.report_ru = `${out.report_ru.trim()}\n\n**Проверка фактов в гайдах** (модель писала ${lastAnswer.webSearch ? "с поиском" : "без поиска"}):\n${factLog.join("\n")}`;
  out.new_articles = checked;
  for (const a of (out.new_articles ?? []).slice(0, NEW_ARTICLES)) {
    if (!validText(a.uz) || !validText(a.ru) || !validText(a.en)) {
      console.log(`skip malformed guide ${a.slug}`);
      continue;
    }
    const base = slugify(a.slug) || slugify(a.en.title);
    if ([...taken].some((s) => s.endsWith(base))) {
      console.log(`skip guide ${base}: we already have it`);
      continue;
    }
    let slug = `${day}-${base}`.slice(0, 110).replace(/-+$/, "");
    for (let i = 2; taken.has(slug); i++) slug = `${slug}-${i}`;
    taken.add(slug);
    const article: Article = {
      slug,
      date: iso,
      tags: ["qollanma", ...a.tags.map(slugify).filter((t) => t && t !== "qollanma")].slice(0, 5),
      sources: (a.sources ?? []).filter((s) => s?.name && isHttps(s.url)).slice(0, 5),
      uz: a.uz,
      ru: a.ru,
      en: a.en,
    };
    fs.writeFileSync(path.join(articlesDir, `${slug}.json`), `${JSON.stringify(article, null, 2)}\n`);
    created.push(slug);
    for (const l of ["uz", "ru", "en"]) changed.push(`${l}/news/${slug}`);
    changes.push(`new guide ${slug} for "${a.target_query}"`);
  }

  fs.writeFileSync(overridesPath, `${JSON.stringify(Object.fromEntries(Object.entries(overrides).sort()), null, 2)}\n`);
  const pageNumbers = Object.fromEntries(
    [...new Set(changed.map((k) => k))].filter((k) => pagesNow.has(k)).map((k) => [k, { clicks: pagesNow.get(k).clicks, impressions: pagesNow.get(k).impressions, position: fmt(pagesNow.get(k).position) }]),
  );
  history.push({ date: day, changes, articles: created, ...(totals ? { totals } : {}), ...(Object.keys(pageNumbers).length ? { pages: pageNumbers } : {}) });
  fs.writeFileSync(historyPath, `${JSON.stringify(history.slice(-120), null, 2)}\n`);
  fs.writeFileSync(changedPath, JSON.stringify([...new Set(changed)]));

  const gscLine = totals ? `Search Console за 28 дней: ${totals.clicks} кликов, ${totals.impressions} показов.` : "Search Console пока не подключён к агенту (см. scripts/seo/README.md).";
  const report = [
    `## SEO-агент, ${day}`,
    "",
    gscLine,
    "",
    out.report_ru.trim(),
    "",
    "### Что изменено",
    changes.length ? changes.map((c) => `- ${c}`).join("\n") : "- Ничего: сегодня данных для уверенных правок недостаточно.",
    "",
    out.next_ideas?.length ? `### Идеи, которым нужен человек\n${out.next_ideas.map((i) => `- ${i}`).join("\n")}\n` : "",
    audit.issues.length ? `<details><summary>Технический аудит: ${audit.issues.length} замечаний</summary>\n\n${audit.issues.slice(0, 60).map((i) => `- ${i}`).join("\n")}\n</details>\n` : "",
  ].join("\n");
  fs.writeFileSync(reportPath, report);
  // Kept in the repo too: with automerge there is no PR to read it in.
  const reportsDir = path.join(root, "content", "seo", "reports");
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, `${day}.md`), report);
  console.log(report);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
