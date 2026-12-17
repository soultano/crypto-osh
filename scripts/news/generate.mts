// Daily crypto news for the «Yangiliklar» tab.
//
// Editorial policy (Dec 2026): one story a day. Uzbekistan first, then
// Central Asia (Kazakhstan, Kyrgyzstan, Tajikistan, Turkmenistan). On a day
// with nothing from the region, the biggest world crypto story of the day,
// told for readers in Uzbekistan, so the site and channel get a post daily.
//
// 1. Reads RSS of Uzbek and Central Asian news sites and keeps only crypto
//    stories. International crypto outlets are read too, but only items
//    that mention Uzbekistan or Central Asia are kept.
// 2. Groups stories that several outlets covered: the more outlets wrote
//    about it in the last day and a half, the more popular we consider it
//    (feeds don't publish view counts, so coverage is the proxy).
// 3. Asks Claude to pick the day's story (Uzbekistan, else Central Asia,
//    else the world's most covered crypto story) and write it in Uzbek,
//    Russian and English in our tone of voice (scripts/news/tone.md).
//    If a story dated today (Tashkent) already exists, does nothing, so a
//    second, backup schedule never doubles the post. NEWS_FORCE=1 skips
//    that check.
// 4. Writes content/articles/<slug>.json and lists the new slugs in
//    news-new.json for the Telegram step.
//
// Run: ANTHROPIC_API_KEY=... and/or GEMINI_API_KEY=... node scripts/news/generate.mts
// Env: NEWS_MIN (default 1), NEWS_MAX (default 1), NEWS_FORCE=1, NEWS_DRY_RUN=1 to only
// print the ranked candidates without calling Claude.

import { askJson } from "../llm.mts";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const articlesDir = path.join(root, "content", "articles");
const tonePath = path.join(root, "scripts", "news", "tone.md");
const outList = path.join(root, "news-new.json");

const MIN = clampInt(process.env.NEWS_MIN, 1, 1, 10);
const MAX = clampInt(process.env.NEWS_MAX, 1, MIN, 10);
const WINDOW_HOURS = 36;
// Thinking depth: low | medium (default) | high. Lower is cheaper; set the
// NEWS_EFFORT repo variable to change it without a code change.
const EFFORTS = ["low", "medium", "high"] as const;
const EFFORT = EFFORTS.find((e) => e === process.env.NEWS_EFFORT) ?? "medium";

// International crypto media: only items about Uzbekistan / Central Asia.
const feeds: { name: string; url: string }[] = [
  { name: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/" },
  { name: "Cointelegraph", url: "https://cointelegraph.com/rss" },
  { name: "The Block", url: "https://www.theblock.co/rss.xml" },
  { name: "Decrypt", url: "https://decrypt.co/feed" },
  { name: "Bitcoin Magazine", url: "https://bitcoinmagazine.com/.rss/full/" },
  { name: "CryptoSlate", url: "https://cryptoslate.com/feed/" },
  { name: "Blockworks", url: "https://blockworks.co/feed" },
  { name: "The Defiant", url: "https://thedefiant.io/api/feed" },
  { name: "CryptoNews", url: "https://cryptonews.com/news/feed/" },
  { name: "BeInCrypto", url: "https://beincrypto.com/feed/" },
  { name: "Bitcoin.com News", url: "https://news.bitcoin.com/feed/" },
  { name: "U.Today", url: "https://u.today/rss" },
];

// Uzbek news sites: everything they publish, so only crypto stories are kept.
const localFeeds: { name: string; url: string }[] = [
  { name: "Kun.uz", url: "https://kun.uz/news/rss" },
  { name: "Kun.uz (RU)", url: "https://kun.uz/ru/news/rss" },
  { name: "Gazeta.uz", url: "https://www.gazeta.uz/ru/rss/" },
  { name: "Daryo", url: "https://daryo.uz/feed/" },
  { name: "Spot.uz", url: "https://www.spot.uz/ru/rss/" },
  { name: "Podrobno.uz", url: "https://podrobno.uz/rss/" },
  { name: "UzDaily", url: "https://www.uzdaily.uz/ru/rss/" },
];

// Central Asian sites: everything they publish, so only crypto stories are
// kept. A feed that fails is skipped and named in the log.
const regionFeeds: { name: string; url: string }[] = [
  { name: "The Times of Central Asia", url: "https://timesca.com/feed/" },
  { name: "Tengrinews", url: "https://tengrinews.kz/news.rss" },
  { name: "Kursiv", url: "https://kz.kursiv.media/feed/" },
  { name: "24.kg", url: "https://24.kg/rss/" },
  { name: "Kaktus.media", url: "https://kaktus.media/rss.xml" },
  { name: "Asia-Plus", url: "https://asiaplustj.info/ru/rss" },
];

const uzWords = /uzbek|o'zbek|o‘zbek|узбек|tashkent|toshkent|ташкент|samarkand|samarqand|самарканд|bukhara|buxoro|бухар|fergana|farg'ona|ферган|namangan|наманган|andijan|andijon|андижан|napp|напп|perspektiv loyihalar|перспективных проектов/i;
const regionWords = /kazakh|qazaq|казах|astana|астан|almaty|алмат|kyrgyz|кыргыз|киргиз|bishkek|бишкек|tajik|тадж|dushanbe|душанбе|turkmen|туркмен|central asia|центральн[а-я]* ази|aifc|мфца/i;

const cryptoWords =
  /kripto|крипт|crypto|bitcoin|биткоин|bitkoin|blokche[iy]n|блокчейн|blockchain|napp|напп|perspektiv loyihalar|перспективных проектов|майнинг|mayning|mining|stablecoin|стейблкоин|usdt|tether|web3|токен|token|nft|цифров[а-я]* актив|raqamli aktiv/i;

type FeedItem = { source: string; title: string; link: string; date: number; text: string };
type Cluster = { id: number; items: FeedItem[]; sources: Set<string>; latest: number; score: number };

function clampInt(v: string | undefined, def: number, min: number, max: number): number {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}

// ---------- RSS ----------

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(xml: string, name: string): string {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1] : "";
}

function cleanLink(raw: string): string {
  try {
    const u = new URL(decode(raw));
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    u.protocol = "https:";
    for (const k of [...u.searchParams.keys()]) if (k.startsWith("utm_")) u.searchParams.delete(k);
    u.hash = "";
    return u.toString();
  } catch {
    return "";
  }
}

async function readFeed(feed: { name: string; url: string }): Promise<FeedItem[]> {
  try {
    const res = await fetch(feed.url, {
      headers: { "user-agent": "CryptoOshNewsBot/1.0 (+https://cryptoosh.uz)", accept: "application/rss+xml, application/xml, text/xml" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(String(res.status));
    const xml = await res.text();
    const items: FeedItem[] = [];
    for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
      const it = m[0];
      const title = decode(tag(it, "title"));
      const link = cleanLink(tag(it, "link") || tag(it, "guid"));
      const date = Date.parse(decode(tag(it, "pubDate") || tag(it, "dc:date")));
      const body = decode(tag(it, "content:encoded")) || decode(tag(it, "description"));
      if (!title || !link || Number.isNaN(date)) continue;
      items.push({ source: feed.name, title, link, date, text: body.slice(0, 1200) });
    }
    console.log(`${feed.name}: ${items.length}`);
    return items;
  } catch (e) {
    console.warn(`${feed.name}: skipped (${(e as Error).message})`);
    return [];
  }
}

// ---------- popularity: how many outlets covered the same story ----------

const stop = new Set(
  "the a an and or but of to in on for with as at by from is are was were be been its it this that these those after over into amid about says say said new will could would may might can than more most first just now up down out off how why what who when where which via vs per has have had not no yes report reports week today daily price prices market markets crypto cryptocurrency".split(
    " ",
  ),
);

const same: Record<string, string> = { btc: "bitcoin", eth: "ethereum", ether: "ethereum", etfs: "etf", stablecoins: "stablecoin" };

function words(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[’']/g, "")
      .split(/[^a-z0-9$.%]+/)
      .map((w) => w.replace(/^\.+|\.+$/g, ""))
      .map((w) => same[w] ?? w)
      .filter((w) => w.length >= 3 && !stop.has(w)),
  );
}

function similar(a: Set<string>, b: Set<string>): boolean {
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  const union = a.size + b.size - shared;
  return shared >= 3 || (shared >= 2 && union > 0 && shared / union >= 0.2);
}

function cluster(items: FeedItem[]): Cluster[] {
  const clusters: (Cluster & { words: Set<string>[] })[] = [];
  for (const it of items.sort((a, b) => b.date - a.date)) {
    const w = words(it.title);
    const hit = clusters.find((c) => c.words.some((cw) => similar(cw, w)));
    if (hit) {
      hit.items.push(it);
      hit.words.push(w);
      hit.sources.add(it.source);
      hit.latest = Math.max(hit.latest, it.date);
    } else {
      clusters.push({ id: clusters.length + 1, items: [it], words: [w], sources: new Set([it.source]), latest: it.date, score: 0 });
    }
  }
  const now = Date.now();
  for (const c of clusters) {
    const ageH = (now - c.latest) / 3.6e6;
    c.score = c.sources.size * 10 + c.items.length * 2 - ageH / 3;
  }
  return clusters.sort((a, b) => b.score - a.score);
}

function isCrypto(it: FeedItem): boolean {
  return cryptoWords.test(`${it.title} ${it.text.slice(0, 400)}`);
}

function aboutUz(it: FeedItem): boolean {
  return uzWords.test(`${it.title} ${it.text.slice(0, 600)}`);
}

function aboutRegion(it: FeedItem): boolean {
  return aboutUz(it) || regionWords.test(`${it.title} ${it.text.slice(0, 600)}`);
}

// ---------- existing articles ----------

type Article = {
  slug: string;
  date: string;
  tags: string[];
  sources: { name: string; url: string }[];
  uz: Text;
  ru: Text;
  en: Text;
};
type Text = { title: string; summary: string; body: string[]; take: string };

// Source links of taken-down stories, as SHA-256, so they are never written
// up again without the link itself being kept in the repo.
const blockedLinks = new Set(["689f045da35e044225ef73322bb08138a3ec0638799b8b39cef7af3602b64149"]);
const blocked = (link: string) => blockedLinks.has(createHash("sha256").update(link).digest("hex"));

function existing(): Article[] {
  return [articlesDir]
    .filter((d) => fs.existsSync(d))
    .flatMap((d) =>
      fs
        .readdirSync(d)
        .filter((f) => f.endsWith(".json"))
        .map((f) => {
          try {
            return JSON.parse(fs.readFileSync(path.join(d, f), "utf8")) as Article;
          } catch {
            return null;
          }
        }),
    )
    .filter((a): a is Article => !!a);
}

// ---------- AI (Claude, or free Gemini as fallback: scripts/llm.mts) ----------

const textSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary", "body", "take"],
  properties: {
    title: { type: "string", description: "Headline of at most 60 characters (Google cuts longer ones). Leads with the most concrete fact: a number, a place, who did what. Specific and curious, never clickbait or a question." },
    summary: { type: "string", description: "One or two sentences: what happened. Used as the meta description." },
    body: { type: "array", items: { type: "string" }, description: "3–5 short paragraphs. The first one is the hook: the single most striking fact, with a number in som where there is money involved. Then the facts and numbers, then context (what happened before, how it compares)." },
    take: { type: "string", description: "2–4 sentences: what this means for people in Uzbekistan, with one concrete thing the reader can check or do." },
  },
} as const;

const outputSchema = {
  type: "object",
  additionalProperties: false,
  required: ["articles"],
  properties: {
    articles: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["cluster_id", "slug", "tags", "uz", "ru", "en"],
        properties: {
          cluster_id: { type: "integer" },
          slug: { type: "string", description: "Latin lowercase words joined by hyphens, 3–8 words, from the English title." },
          tags: { type: "array", items: { type: "string" }, description: "2–4 lowercase tags, e.g. bitcoin, etf, regulation." },
          uz: textSchema,
          ru: textSchema,
          en: textSchema,
        },
      },
    },
  },
} as const;

type Out = { articles: ({ cluster_id: number; slug: string; tags: string[] } & Record<"uz" | "ru" | "en", Text>)[] };

function validText(t: Text | undefined): t is Text {
  return !!t && typeof t.title === "string" && t.title.length > 5 && typeof t.summary === "string" && Array.isArray(t.body) && t.body.length > 0 && typeof t.take === "string" && t.take.length > 10;
}

function describe(candidates: Cluster[]): string {
  return candidates
    .map((c) => {
      const lines = c.items
        .slice(0, 4)
        .map((it) => `  - [${it.source}] ${it.title} (${new Date(it.date).toISOString()})\n    ${it.link}\n    ${it.text.slice(0, 700)}`)
        .join("\n");
      return `#${c.id} · outlets: ${c.sources.size} (${[...c.sources].join(", ")})\n${lines}`;
    })
    .join("\n\n");
}

// Today's dollar rate and a few coin prices, so a story can say what a sum
// means in som ("$2 million, about 24 billion so'm") without guessing.
function somFacts(): string {
  try {
    const snap = JSON.parse(fs.readFileSync(path.join(root, "content", "prices-snapshot.json"), "utf8")) as {
      usdUzs: number | null;
      coins: Record<string, { usd: number }>;
    };
    if (!snap.usdUzs) return "";
    const r = Math.round(snap.usdUzs);
    const coin = (s: string) => (snap.coins[s] ? `1 ${s} = $${Math.round(snap.coins[s].usd).toLocaleString("en-US")} ≈ ${Math.round(snap.coins[s].usd * r).toLocaleString("en-US")} som` : "");
    const list = ["BTC", "ETH", "TON"].map(coin).filter(Boolean).join("; ");
    return ` Numbers for som conversions (use them when a story mentions dollar sums; round sensibly): Central Bank rate 1 USD = ${r.toLocaleString("en-US")} som${list ? `; ${list}` : ""}.`;
  } catch {
    return "";
  }
}

async function write(local: Cluster[], region: Cluster[], world: Cluster[], recentTitles: string[], tone: string): Promise<Out> {
  const system = `You write the daily crypto news for Crypto Osh (cryptoosh.uz), a community of crypto people in Uzbekistan. Our readers want news about Uzbekistan first, then about our Central Asian neighbours. World crypto news is written only on a day without a regional story, and always explains what it means for people in Uzbekistan. Follow this tone of voice guide exactly; it is written in Russian by the founder:\n\n${tone}`;

  const user = `Today is ${new Date().toISOString().slice(0, 10)}.${somFacts()} Below are today's candidate stories, grouped by story, in three lists: Uzbekistan; Central Asia (Kazakhstan, Kyrgyzstan, Tajikistan, Turkmenistan); and world crypto media. "outlets" is how many different outlets covered it: that is our measure of popularity.

We publish ${MAX === 1 ? "exactly one story a day" : `${MIN}–${MAX} stories today`}. Choose in this order:
1. A real Uzbekistan crypto, blockchain or web3 story: regulation, NAPP, licences, exchanges, P2P, mining, scams and arrests, taxes, banks and cards, big local deals.
2. If there is none, a Central Asia story that is newsworthy or useful for people in Uzbekistan (what neighbours allow, ban or build).
3. If there is none, the most important world crypto story of the day, preferring the one most outlets covered (big price moves, major exchanges, ETFs, hacks, regulation in the US or EU, stablecoins). Its "take" explains plainly what it means for people in Uzbekistan who hold or buy crypto.
Skip items that only mention crypto in passing, ads, paid press releases and repeats. Write ${MAX === 1 ? "exactly one article" : `at least ${MIN} articles`} whenever any list has a real crypto story; return an empty list only if none of the candidates is about crypto at all.
Write each one in Uzbek (Latin script), Russian and English, using only facts from the candidate texts.

Do not repeat these stories we already published recently:
${recentTitles.map((t) => `- ${t}`).join("\n") || "- (none)"}

Uzbekistan candidates:

${describe(local) || "(none today)"}

Central Asia candidates:

${describe(region) || "(none today)"}

World candidates:

${describe(world) || "(none today)"}`;

  return askJson<Out>({ label: "news", system, user, schema: outputSchema, effort: EFFORT });
}

// ---------- main ----------

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .slice(0, 8)
    .join("-");
}

function tashkentDate(d = new Date()): { day: string; iso: string } {
  const t = new Date(d.getTime() + 5 * 3.6e6);
  const day = t.toISOString().slice(0, 10);
  return { day, iso: `${t.toISOString().slice(0, 19)}+05:00` };
}

async function main() {
  const old = existing();
  const today = tashkentDate().day;
  // SEO guides (tag "qollanma") are published by scripts/seo/agent.mts, often
  // before the morning news run. They are not news, so they must not count as
  // "today's story", or the news is skipped for the day (missed 12, 15, 16 Dec).
  const isNews = (a: Article) => !(a.tags ?? []).includes("qollanma");
  if (process.env.NEWS_FORCE !== "1" && old.some((a) => isNews(a) && a.slug.startsWith(`${today}-`))) {
    console.log(`A story for ${today} is already published; nothing to do.`);
    fs.writeFileSync(outList, "[]");
    return;
  }
  const usedLinks = new Set(old.flatMap((a) => a.sources.map((s) => s.url)));
  const recentTitles = old
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 40)
    .map((a) => a.en.title);

  const since = Date.now() - WINDOW_HOURS * 3.6e6;
  const fresh = (it: FeedItem) => it.date >= since && it.date <= Date.now() + 3.6e6 && !usedLinks.has(it.link) && !blocked(it.link);
  // World crypto media: only what they write about Uzbekistan / Central Asia.
  const worldFeed = (await Promise.all(feeds.map(readFeed))).flat().filter(fresh);
  const worldItems = worldFeed.filter(aboutRegion);
  const uzSites = (await Promise.all(localFeeds.map(readFeed))).flat().filter((it) => fresh(it) && isCrypto(it));
  const caSites = (await Promise.all(regionFeeds.map(readFeed))).flat().filter((it) => fresh(it) && isCrypto(it));
  const all = [...uzSites, ...caSites, ...worldItems];
  // Uzbek sites write about Uzbekistan by default; others count only if the story names it.
  const localItems = all.filter((it) => uzSites.includes(it) || aboutUz(it));
  const regionItems = all.filter((it) => !localItems.includes(it));
  const local = cluster(localItems).slice(0, 12);
  // Region stories get their own ids so they never collide with local ones.
  const region = cluster(regionItems)
    .slice(0, 8)
    .map((c) => ({ ...c, id: c.id + 1000 }));
  // Fallback for a day without regional news: the world's most covered stories.
  const world = cluster(worldFeed.filter((it) => !aboutRegion(it)))
    .slice(0, 8)
    .map((c) => ({ ...c, id: c.id + 2000 }));
  console.log(`\nUzbekistan: ${localItems.length} crypto items`);
  for (const c of local) console.log(`  #${c.id} [${c.sources.size} outlets] ${c.items[0].title}`);
  console.log(`\nCentral Asia: ${regionItems.length} crypto items`);
  for (const c of region) console.log(`  #${c.id} [${c.sources.size} outlets] ${c.items[0].title}`);
  console.log(`\nWorld: ${world.length} stories`);
  for (const c of world) console.log(`  #${c.id} [${c.sources.size} outlets] ${c.items[0].title}`);
  if (local.length + region.length + world.length === 0) {
    console.log("No crypto stories at all today; nothing published.");
    fs.writeFileSync(outList, "[]");
    return;
  }
  if (process.env.NEWS_DRY_RUN === "1") return;

  const tone = fs.readFileSync(tonePath, "utf8");
  const out = await write(local, region, world, recentTitles, tone);
  const { day, iso } = tashkentDate();
  fs.mkdirSync(articlesDir, { recursive: true });
  const taken = new Set(old.map((a) => a.slug));
  const created: string[] = [];

  for (const a of out.articles.slice(0, MAX)) {
    const c = [...local, ...region, ...world].find((x) => x.id === a.cluster_id);
    if (!c || !validText(a.uz) || !validText(a.ru) || !validText(a.en)) {
      console.warn(`skipped malformed article for #${a.cluster_id}`);
      continue;
    }
    let slug = `${day}-${slugify(a.slug) || slugify(a.en.title)}`.slice(0, 110).replace(/-+$/, "");
    for (let i = 2; taken.has(slug); i++) slug = `${slug}-${i}`;
    taken.add(slug);

    const seen = new Set<string>();
    const sources = c.items
      .filter((it) => !seen.has(it.source) && seen.add(it.source))
      .slice(0, 4)
      .map((it) => ({ name: it.source, url: it.link }));
    const article: Article = {
      slug,
      date: iso,
      tags: a.tags.map((t) => slugify(t)).filter(Boolean).slice(0, 4),
      sources,
      uz: a.uz,
      ru: a.ru,
      en: a.en,
    };
    fs.writeFileSync(path.join(articlesDir, `${slug}.json`), `${JSON.stringify(article, null, 2)}\n`);
    created.push(slug);
    console.log(`+ ${slug}`);
  }

  if (created.length < MIN) console.log(`${created.length} articles written today (quiet day).`);
  fs.writeFileSync(outList, JSON.stringify(created));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
