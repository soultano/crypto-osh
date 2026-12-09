// Facts for guides, without a paid search API.
//
// A guide names licences, laws and companies. When the day's answer came
// without a web search (Gemini's free Google Search quota is small), the
// model writes those from memory and gets them wrong. So before a guide is
// published:
//
// 1. research(): a fact pack from free sources, no key needed:
//    - the NAPP licence registry, read live from napp.uz (the snapshot in
//      content/seo/licensed-providers.json when the site does not answer);
//    - DuckDuckGo's HTML results for the guide's query (Bing's when DuckDuckGo
//      does not answer), and the text of the top pages (official and news
//      sites first);
//    - Tavily search, if TAVILY_API_KEY is set (free plan: 1000 searches a
//      month, https://app.tavily.com, no card);
//    - notes a person (or a bot) put in content/seo/research/*.md.
// 2. rewrite(): the guide is rewritten from that pack only: anything the
//    pack does not support is dropped.
// 3. verify(): a second pass lists every company / platform named and every
//    factual claim, and checks each against the pack. Code then checks the
//    names itself: a provider that is not in the registry, not one of ours
//    and not in a source text fails the guide. One more rewrite with the
//    problems, then the guide is published or skipped.

import { askJson } from "../llm.mts";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const REGISTRY_URL = "https://napp.uz/ru/pages/erlsp";

export type Source = { name: string; url: string; text: string; official?: boolean };
export type FactPack = { registry: string; registryLive: boolean; sources: Source[]; notes: string; ourProviders: string[] };

type Text = { title: string; summary: string; body: string[]; take: string };
export type Guide = { slug: string; target_query: string; tags: string[]; sources: { name: string; url: string }[] } & Record<"uz" | "ru" | "en", Text>;

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&laquo;|&raquo;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

async function get(url: string, ms = 20_000): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, "accept-language": "ru,uz;q=0.9,en;q=0.8" }, signal: AbortSignal.timeout(ms), redirect: "follow" });
    if (!res.ok) {
      console.log(`facts: ${url} -> ${res.status}`);
      return null;
    }
    return await res.text();
  } catch (e) {
    console.log(`facts: ${url} -> ${String((e as Error)?.message ?? e).slice(0, 120)}`);
    return null;
  }
}

// ---------- the NAPP registry ----------

async function registry(): Promise<{ text: string; live: boolean }> {
  const snap = fs.readFileSync(path.join(root, "content", "seo", "licensed-providers.json"), "utf8");
  const html = await get(REGISTRY_URL, 30_000);
  const text = html ? htmlToText(html) : "";
  // The page is long (all licences since 2018); keep from the active
  // registry on. A page without the word "КРИПТО-МАГАЗИН" is not the registry.
  if (text && /КРИПТО-МАГАЗИН/i.test(text)) {
    const at = text.search(/Электронный реестр лицензий/i);
    console.log(`facts: NAPP registry read live (${text.length} chars)`);
    return { text: `Live text of ${REGISTRY_URL} (today):\n${text.slice(Math.max(0, at)).slice(0, 14000)}\n\nOur structured copy (may be a few days old):\n${snap}`, live: true };
  }
  console.log("facts: NAPP registry not reachable, using the snapshot");
  return { text: `Copy of ${REGISTRY_URL}:\n${snap}`, live: false };
}

// ---------- free web search ----------

const OFFICIAL = /(^|\.)(napp\.uz|lex\.uz|cbu\.uz|gov\.uz|soliq\.uz|mf\.uz|president\.uz)$/i;
const TRUSTED = /(^|\.)(spot\.uz|kun\.uz|gazeta\.uz|daryo\.uz|uzdaily\.uz|podrobno\.uz|kursiv\.media|forklog\.com|norma\.uz|buxgalter\.uz|xabar\.uz|uza\.uz|review\.uz)$/i;

function host(u: string): string {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

type Hit = { title: string; url: string; snippet: string };

// DuckDuckGo sometimes drops the connection from a GitHub runner: one retry,
// then Bing's plain results page.
async function webSearch(q: string): Promise<Hit[]> {
  for (let i = 0; i < 2; i++) {
    const r = await duckduckgo(q);
    if (r.length) return r;
    await new Promise((res) => setTimeout(res, 3000));
  }
  return bing(q);
}

async function bing(q: string): Promise<Hit[]> {
  const html = await get(`https://www.bing.com/search?q=${encodeURIComponent(q)}&setlang=ru&cc=UZ`);
  if (!html) return [];
  const out: Hit[] = [];
  for (const block of html.split(/<li class="b_algo"/).slice(1)) {
    const a = block.match(/<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!a) continue;
    let url = a[1].replace(/&amp;/g, "&");
    // Bing wraps links as bing.com/ck/a?...&u=a1<base64url of the target>
    const wrapped = url.match(/[?&]u=a1([^&]+)/);
    if (wrapped) {
      try {
        url = Buffer.from(wrapped[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
      } catch {
        continue;
      }
    }
    if (!/^https?:\/\//.test(url) || /bing\.com|microsoft\.com/.test(host(url))) continue;
    const p = block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    out.push({ url, title: htmlToText(a[2]), snippet: p ? htmlToText(p[1]) : "" });
  }
  console.log(`facts: Bing "${q}": ${out.length} results`);
  return out;
}

async function duckduckgo(q: string): Promise<Hit[]> {
  const html = await get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&kl=ru-ru`);
  if (!html) return [];
  const out: { title: string; url: string; snippet: string }[] = [];
  const re = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:class="result__snippet"[^>]*>([\s\S]*?)<\/a>)?/g;
  for (const m of html.matchAll(re)) {
    let url = m[1].replace(/&amp;/g, "&");
    const redirect = url.match(/[?&]uddg=([^&]+)/);
    if (redirect) url = decodeURIComponent(redirect[1]);
    if (url.startsWith("//")) url = `https:${url}`;
    if (!/^https?:/.test(url) || /duckduckgo\.com\/y\.js/.test(url)) continue;
    out.push({ url, title: htmlToText(m[2]), snippet: htmlToText(m[3] ?? "") });
  }
  console.log(`facts: DuckDuckGo "${q}": ${out.length} results`);
  return out;
}

async function tavily(q: string): Promise<Source[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ query: q, max_results: 6, search_depth: "basic", include_raw_content: true }),
      signal: AbortSignal.timeout(40_000),
    });
    if (!res.ok) {
      console.log(`facts: Tavily ${res.status}`);
      return [];
    }
    const data = (await res.json()) as { results?: { title: string; url: string; content?: string; raw_content?: string }[] };
    const out = (data.results ?? []).map((r) => ({ name: r.title, url: r.url, text: (r.raw_content || r.content || "").slice(0, 5000), official: OFFICIAL.test(host(r.url)) }));
    console.log(`facts: Tavily "${q}": ${out.length} results`);
    return out;
  } catch (e) {
    console.log(`facts: Tavily ${String(e).slice(0, 120)}`);
    return [];
  }
}

function notes(): string {
  const dir = path.join(root, "content", "seo", "research");
  if (!fs.existsSync(dir)) return "";
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .map((f) => `--- ${f} ---\n${fs.readFileSync(path.join(dir, f), "utf8").slice(0, 6000)}`)
    .join("\n\n");
}

function ourProviders(): string[] {
  try {
    const list = JSON.parse(fs.readFileSync(path.join(root, "content", "usdt-providers.json"), "utf8")) as { name: string; note?: string }[];
    return list.flatMap((p) => [p.name, ...(p.note ? [p.note.replace(/^ex\.\s*/i, "")] : [])]);
  } catch {
    return [];
  }
}

export async function research(query: string, extra: string[] = []): Promise<FactPack> {
  const reg = await registry();
  const queries = [...new Set([query, `${query} Uzbekistan`, ...extra])].slice(0, 3);
  const found = new Map<string, { title: string; url: string; snippet: string }>();
  const tav: Source[] = [];
  for (const q of queries) {
    for (const r of await webSearch(q)) if (!found.has(r.url)) found.set(r.url, r);
    tav.push(...(await tavily(q)));
    if (found.size >= 12) break;
  }
  // Official and known news sites first, then the rest; at most 6 pages read.
  const rank = (u: string) => (OFFICIAL.test(host(u)) ? 0 : TRUSTED.test(host(u)) ? 1 : 2);
  const pick = [...found.values()].filter((r) => !/youtube\.com|facebook\.com|instagram\.com|tiktok\.com|t\.me/.test(r.url)).sort((a, b) => rank(a.url) - rank(b.url)).slice(0, 6);
  const pages = await Promise.all(
    pick.map(async (r): Promise<Source | null> => {
      const html = await get(r.url);
      const text = html ? htmlToText(html) : "";
      if (text.length < 300) return r.snippet ? { name: r.title, url: r.url, text: r.snippet, official: rank(r.url) === 0 } : null;
      return { name: r.title, url: r.url, text: text.slice(0, 5000), official: rank(r.url) === 0 };
    }),
  );
  const seen = new Set<string>();
  const sources = [...tav, ...pages.filter((s): s is Source => !!s)].filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true))).slice(0, 8);
  console.log(`facts: pack for "${query}": registry ${reg.live ? "live" : "snapshot"}, ${sources.length} web pages${notes() ? ", notes" : ""}`);
  return { registry: reg.text, registryLive: reg.live, sources, notes: notes(), ourProviders: ourProviders() };
}

function packText(p: FactPack): string {
  return [
    `## NAPP licence registry (official)\n${p.registry}`,
    p.notes ? `## Notes checked by the Crypto Osh team\n${p.notes}` : "",
    `## Services listed on our /kurs page\n${p.ourProviders.join(", ")}`,
    ...p.sources.map((s, i) => `## Source ${i + 1}${s.official ? " (official)" : ""}: ${s.name}\n${s.url}\n${s.text}`),
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ---------- rewrite and verify ----------

const textSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary", "body", "take"],
  properties: { title: { type: "string" }, summary: { type: "string" }, body: { type: "array", items: { type: "string" } }, take: { type: "string" } },
} as const;

const guideSchema = {
  type: "object",
  additionalProperties: false,
  required: ["sources", "uz", "ru", "en"],
  properties: {
    sources: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["name", "url"], properties: { name: { type: "string" }, url: { type: "string" } } },
      description: "2–5 sources from the fact pack that the guide relies on, official first. Only URLs that appear in the pack.",
    },
    uz: textSchema,
    ru: textSchema,
    en: textSchema,
  },
} as const;

const RULES = `Rules for facts:
- Every company, exchange, shop, app, licence, number, date, fine and law in the guide must be stated in the fact pack. If the pack does not say it, leave it out; a shorter true guide is better than a long one.
- Licences: only the NAPP registry in the pack decides who is licensed and as what (crypto exchange / crypto shop / crypto depository). Say the licence type correctly. A licence marked suspended, annulled or inactive is not a working licence. Name services the way readers know them when the pack gives a brand (e.g. PAYNET CRYPTO is Voluto, UNEX PAYMENTS is Unexpay, COINPAY is Binance's local partner CoinPay); mention our partner Asterium where it fits.
- Do not quote prices or rates: link to /kurs instead.
- Laws and penalties: only with an article / document named in the pack; otherwise say "check lex.uz" without inventing details.`;

type Draft = Pick<Guide, "sources" | "uz" | "ru" | "en">;

export async function rewrite(guide: Guide, pack: FactPack, problems: string[], tone: string): Promise<Draft> {
  const system = `You edit how-to guides of Crypto Osh (cryptoosh.uz), the crypto community of Uzbekistan, in Uzbek (Latin script), Russian and English. You get a draft and a fact pack. Return the guide rewritten so that every fact in it is supported by the fact pack. Keep the target query, the question-headed paragraphs (6–12), the practical tone and the three languages saying the same thing.

${RULES}

Tone of voice (by the founder, apply to all three languages):
${tone.slice(0, 4000)}`;
  const user = `Target query: ${guide.target_query}

${problems.length ? `A fact-checker found these problems in the previous version. Fix every one (remove the claim if the pack does not support it):\n${problems.map((p) => `- ${p}`).join("\n")}\n\n` : ""}Draft (JSON):
${JSON.stringify({ sources: guide.sources, uz: guide.uz, ru: guide.ru, en: guide.en })}

Fact pack:
${packText(pack)}`;
  return askJson<Draft>({ label: "guide-rewrite", system, user, schema: guideSchema, effort: "medium" });
}

const verdictSchema = {
  type: "object",
  additionalProperties: false,
  required: ["names", "claims"],
  properties: {
    names: {
      type: "array",
      description: "Every company, exchange, crypto shop, wallet, app, bank or payment brand named in the guide (any language), once each.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "kind", "in_pack"],
        properties: {
          name: { type: "string" },
          kind: { type: "string", enum: ["crypto_provider", "regulator", "bank_or_card", "foreign_exchange", "other"] },
          in_pack: { type: "boolean", description: "true only if this name (or its legal entity / brand) appears in the fact pack" },
        },
      },
    },
    claims: {
      type: "array",
      description: "Every factual claim about licences, laws, penalties, taxes, dates, numbers or what a named company does.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["claim", "verdict", "why"],
        properties: {
          claim: { type: "string" },
          verdict: { type: "string", enum: ["supported", "unsupported", "contradicted"] },
          why: { type: "string", description: "Which pack source supports or contradicts it, or what is missing." },
        },
      },
    },
  },
} as const;

type Verdict = { names: { name: string; kind: string; in_pack: boolean }[]; claims: { claim: string; verdict: string; why: string }[] };

const norm = (s: string) => s.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, "");

export async function verify(draft: Draft, pack: FactPack): Promise<string[]> {
  const system = `You are a strict fact-checker for crypto guides about Uzbekistan. You compare a guide with a fact pack and report, without fixing anything. A claim is "supported" only if the pack states it; general explanations (what KYC is, how an order book works) count as supported when they are common knowledge and name no company, number or law. Treat the NAPP registry in the pack as the only authority on who holds which licence. A claim that presents something as current when the pack shows it changed (a licence annulled or suspended, a law replaced, an older article overtaken by a newer one) is "contradicted".`;
  const user = `Guide (JSON):\n${JSON.stringify({ uz: draft.uz, ru: draft.ru, en: draft.en })}\n\nFact pack:\n${packText(pack)}`;
  const v = await askJson<Verdict>({ label: "guide-check", system, user, schema: verdictSchema, effort: "medium" });

  const problems: string[] = [];
  for (const c of v.claims ?? []) if (c.verdict !== "supported") problems.push(`${c.verdict}: "${c.claim}" (${c.why})`);

  // Names are checked by code too: the model may say "in pack" for a name it
  // only remembers. A provider must be in the pack's text, word for word.
  const hay = norm(packText(pack));
  for (const n of v.names ?? []) {
    if (n.kind === "regulator" || n.kind === "bank_or_card" || n.kind === "other") continue;
    const k = norm(n.name);
    if (k.length < 3) continue;
    if (!hay.includes(k)) problems.push(`name not found in any source: "${n.name}" (${n.kind}); remove it or use the name the registry gives`);
  }
  const bad = draft.sources.filter((s) => !packText(pack).includes(s.url));
  for (const s of bad) problems.push(`source URL not in the fact pack: ${s.url}`);
  return problems;
}

// The whole loop: research, rewrite from the pack, check, one more fix.
export async function factCheckedGuide(guide: Guide, tone: string): Promise<{ guide: Guide | null; log: string[] }> {
  const log: string[] = [];
  const pack = await research(guide.target_query);
  log.push(`реестр НАПП: ${pack.registryLive ? "прочитан с napp.uz сегодня" : "копия из репозитория (napp.uz не ответил)"}, веб-страниц: ${pack.sources.length}`);
  let draft: Draft = guide;
  let problems: string[] = [];
  for (let round = 0; round < 3; round++) {
    draft = await rewrite({ ...guide, ...draft }, pack, problems, tone);
    draft.sources = (draft.sources ?? []).filter((s) => /^https:\/\//.test(s.url));
    problems = await verify(draft, pack);
    console.log(`guide ${guide.slug}, round ${round + 1}: ${problems.length} problem(s)${problems.length ? `\n  ${problems.join("\n  ")}` : ""}`);
    if (!problems.length) {
      log.push(`проверка фактов пройдена с ${round + 1}-й попытки`);
      if (!draft.sources.length) draft.sources = [{ name: "NAPP: реестр лицензий провайдеров крипто-активов", url: REGISTRY_URL }];
      return { guide: { ...guide, ...draft }, log };
    }
  }
  log.push(`не прошёл проверку фактов: ${problems.slice(0, 5).join("; ")}`);
  return { guide: null, log };
}
