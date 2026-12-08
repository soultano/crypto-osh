import fs from "node:fs";
import path from "node:path";
import type { Locale } from "./i18n";

// One news story, written by scripts/news/generate.mts into
// content/articles/<slug>.json. Every language has the same shape.
export type NewsText = {
  title: string;
  summary: string;
  body: string[];
  take: string; // what the story means for Uzbekistan
  // Optional short questions and answers for guides. Shown as a FAQ block
  // under the article and marked up as schema.org FAQPage, so search
  // engines and AI assistants (ChatGPT, Perplexity) can quote one answer.
  faq?: Faq[];
};

export type Faq = { q: string; a: string };

export type NewsItem = {
  slug: string;
  date: string; // ISO with +05:00 offset
  updated?: string; // ISO, set when the SEO agent or a person reworks the article
  tags: string[];
  sources: { name: string; url: string }[];
} & Record<Locale, NewsText>;

const dir = path.join(process.cwd(), "content", "articles");
const slugRe = /^[a-z0-9-]{3,120}$/;

function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

let cache: NewsItem[] | undefined;

// Newest first. Read once per build; a malformed file is skipped rather
// than breaking the whole site.
export function allNews(): NewsItem[] {
  if (cache) return cache;
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")) : [];
  const items: NewsItem[] = [];
  for (const f of files) {
    try {
      const item = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as NewsItem;
      if (!slugRe.test(item.slug) || Number.isNaN(Date.parse(item.date))) continue;
      if (!item.uz?.title || !item.ru?.title || !item.en?.title) continue;
      item.sources = (item.sources || []).filter((s) => s?.name && isHttps(s.url));
      for (const l of ["uz", "ru", "en"] as const) {
        const faq = item[l].faq;
        if (faq !== undefined) item[l].faq = Array.isArray(faq) ? faq.filter((f) => f?.q && f?.a) : undefined;
      }
      items.push(item);
    } catch {
      // skip
    }
  }
  cache = items.sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || a.slug.localeCompare(b.slug));
  return cache;
}

// Evergreen how-to articles, tagged "qollanma" (Uzbek for "guide").
export function guides(): NewsItem[] {
  return allNews().filter((n) => n.tags.includes("qollanma"));
}

// A body paragraph written as "Question? Answer." (how most guides are
// built) counts as one FAQ entry too.
const questionRe = /^([^.!?]{8,160}\?)\s+(\S[\s\S]*)$/;

// Questions and answers for the FAQPage markup of a guide: the explicit
// faq list first, then the question-led paragraphs of the body.
export function articleFaq(t: NewsText): Faq[] {
  const out: Faq[] = [...(t.faq ?? [])];
  const seen = new Set(out.map((f) => f.q));
  for (const p of t.body) {
    const m = questionRe.exec(p);
    if (m && !seen.has(m[1])) {
      seen.add(m[1]);
      out.push({ q: m[1], a: m[2] });
    }
  }
  return out;
}

export function getNews(slug: string): NewsItem | undefined {
  return allNews().find((n) => n.slug === slug);
}

export function newsDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "uz" ? "uz-Latn" : locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Tashkent",
  }).format(new Date(iso));
}
