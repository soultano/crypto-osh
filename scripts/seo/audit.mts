// Technical check of the live site for the SEO agent: reads the sitemap,
// opens every page and notes what search engines will see: status,
// redirects, title, description, canonical, h1, length of the text.

export type PageAudit = {
  url: string;
  status: number;
  finalUrl: string;
  title: string;
  description: string;
  canonical: string;
  h1: number;
  words: number;
  internalLinks: number;
};

const ua = "Mozilla/5.0 (compatible; CryptoOshSeoAgent/1.0; +https://www.cryptoosh.uz)";

function pick(html: string, re: RegExp): string {
  const m = html.match(re);
  return m ? decode(m[1]).trim() : "";
}

function decode(s: string): string {
  return s
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function page(url: string, host: string, origin: string): Promise<PageAudit> {
  try {
    // Fetch through our own origin, so a sitemap with the wrong host is
    // reported once instead of breaking every page check.
    const res = await fetch(origin + new URL(url).pathname, { headers: { "user-agent": ua }, redirect: "follow" });
    const html = await res.text();
    const main = html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? html;
    const text = main.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
    const links = [...main.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => h.startsWith("/") || h.includes(host));
    return {
      url,
      status: res.status,
      finalUrl: res.redirected ? res.url : url,
      title: pick(html, /<title>([^<]*)<\/title>/),
      description: pick(html, /<meta name="description" content="([^"]*)"/),
      canonical: pick(html, /<link rel="canonical" href="([^"]*)"/),
      h1: (html.match(/<h1[\s>]/g) || []).length,
      words: text.split(/\s+/).filter(Boolean).length,
      internalLinks: new Set(links).size,
    };
  } catch (e) {
    return { url, status: 0, finalUrl: "", title: "", description: "", canonical: "", h1: 0, words: 0, internalLinks: 0 };
  }
}

export async function auditSite(site: string): Promise<{ pages: PageAudit[]; issues: string[] }> {
  const host = new URL(site).host;
  const issues: string[] = [];
  const sm = await fetch(`${site}/sitemap.xml`, { headers: { "user-agent": ua } });
  if (sm.url && new URL(sm.url).host !== host) issues.push(`sitemap.xml redirects to ${sm.url}: the site address (SITE_URL / NEXT_PUBLIC_SITE_URL) does not match the main domain`);
  const xml = await sm.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const foreign = urls.filter((u) => new URL(u).host !== host);
  if (foreign.length) issues.push(`${foreign.length} sitemap URLs use another host (${new URL(foreign[0]).host}); search engines see a redirect for each of them`);
  const pages: PageAudit[] = [];
  for (let i = 0; i < urls.length; i += 8) pages.push(...(await Promise.all(urls.slice(i, i + 8).map((u) => page(u, host, new URL(site).origin)))));

  const byTitle = new Map<string, string[]>();
  for (const p of pages) {
    const where = new URL(p.url).pathname;
    if (p.status !== 200) issues.push(`${where}: HTTP ${p.status}`);
    if (p.finalUrl && p.finalUrl !== p.url) issues.push(`${where}: sitemap URL redirects to ${p.finalUrl}`);
    if (p.canonical && p.canonical !== p.url) issues.push(`${where}: canonical points to ${p.canonical}`);
    if (p.title.length > 70) issues.push(`${where}: title is ${p.title.length} characters (Google cuts at ~60)`);
    if (!p.description) issues.push(`${where}: no meta description`);
    else if (p.description.length > 170) issues.push(`${where}: description is ${p.description.length} characters`);
    if (p.h1 !== 1) issues.push(`${where}: ${p.h1} h1 headings`);
    if (p.status === 200 && p.words < 150) issues.push(`${where}: thin page, ~${p.words} words`);
    byTitle.set(p.title, [...(byTitle.get(p.title) ?? []), where]);
  }
  for (const [t, list] of byTitle) if (t && list.length > 1) issues.push(`same title on ${list.length} pages: "${t}" (${list.slice(0, 4).join(", ")})`);
  return { pages, issues };
}

// What people type: Google and Yandex autocomplete for our seed topics.
// Free, no key; a rough but daily signal of demand and of rising queries.
export async function suggestions(seeds: Record<string, string[]>): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const [lang, list] of Object.entries(seeds)) {
    for (const q of list) {
      const got = new Set<string>();
      try {
        const g = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&hl=${lang}&gl=uz&q=${encodeURIComponent(q)}`, { headers: { "user-agent": ua } });
        const j = JSON.parse(new TextDecoder("utf-8").decode(await g.arrayBuffer())) as [string, string[]];
        j[1]?.forEach((s) => got.add(s));
      } catch {
        // ignore
      }
      if (lang === "ru" || lang === "uz") {
        try {
          const y = await fetch(`https://suggest.yandex.ru/suggest-ff.cgi?part=${encodeURIComponent(q)}&uil=${lang}&lr=10335`, { headers: { "user-agent": ua } });
          const j = (await y.json()) as [string, string[]];
          j[1]?.forEach((s) => got.add(s));
        } catch {
          // ignore
        }
      }
      out[`${lang}: ${q}`] = [...got].slice(0, 15);
    }
  }
  return out;
}
