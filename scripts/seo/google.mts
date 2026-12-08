// Google Search Console and Google Analytics 4 for the SEO agent, read
// with a Google Cloud service account (no npm dependency: the JWT is
// signed with node:crypto).
//
// In GitHub Actions there is no key at all: the workflow signs in to Google
// with Workload Identity Federation (GitHub's own OIDC token, allowed only
// for soultano/crypto-osh) as seo-agent@crypto-osh-seo.iam.gserviceaccount.com
// and passes a short-lived GOOGLE_ACCESS_TOKEN. That account reads Search
// Console (https://www.cryptoosh.uz/ and https://cryptoosh.uz/, merged) and
// GA4 (property 561607695).
// For a local run, a key file still works:
//   GOOGLE_SA_JSON  the service account's JSON key
//   GSC_SITE        optional variable, e.g. sc-domain:cryptoosh.uz;
//                   by default every property of cryptoosh.uz the service
//                   account can read is used
//   GA4_PROPERTY    optional variable, default 561607695
// Without either both functions return null and the agent works from the
// site audit and search suggestions only.

import crypto from "node:crypto";

type ServiceAccount = { client_email: string; private_key: string };

function account(): ServiceAccount | null {
  const raw = process.env.GOOGLE_SA_JSON;
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw) as ServiceAccount;
    return sa.client_email && sa.private_key ? sa : null;
  } catch {
    console.log("GOOGLE_SA_JSON is not valid JSON; skipping Google data.");
    return null;
  }
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

type Auth = ServiceAccount | { accessToken: string };

function auth(): Auth | null {
  const t = process.env.GOOGLE_ACCESS_TOKEN;
  return t ? { accessToken: t } : account();
}

async function token(sa: Auth, scope: string): Promise<string> {
  if ("accessToken" in sa) return sa.accessToken;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: sa.client_email, scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const sig = crypto.createSign("RSA-SHA256").update(`${head}.${claims}`).sign(sa.private_key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claims}.${b64url(sig)}` }),
  });
  if (!res.ok) throw new Error(`Google token: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

async function api<T>(url: string, tok: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw new Error(`${url}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

// The site's canonical origin (www since 7 Dec 2026): pages Google still
// reports under the bare domain are rewritten to it, so the agent sees one
// URL per page, the one the sitemap and the site audit use.
const siteOrigin = new URL(process.env.SITE_URL || "https://www.cryptoosh.uz").origin;
function canonicalPage(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname.replace(/^www\./, "") !== new URL(siteOrigin).hostname.replace(/^www\./, "")) return url;
    return siteOrigin + u.pathname + u.search;
  } catch {
    return url;
  }
}

const day = (offset: number) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);

export type GscRow = { query: string; page: string; clicks: number; impressions: number; ctr: number; position: number };
// rows/previous: by query and page. pages/previousPages: by page only
// (query ""). Google hides rare queries from the first kind, which on a
// young site is most of them, so totals and per-page numbers come from the
// second.
export type GscData = { sites: string[]; from: string; to: string; rows: GscRow[]; previous: GscRow[]; pages: GscRow[]; previousPages: GscRow[] };

// Last 28 days (Search Console data lags 2–3 days) and the 28 days before,
// by query and page, so the agent can see what is rising.
export async function searchConsole(): Promise<GscData | null> {
  const sa = auth();
  if (!sa) return null;
  const tok = await token(sa, "https://www.googleapis.com/auth/webmasters.readonly");
  const listed = await api<{ siteEntry?: { siteUrl: string; permissionLevel: string }[] }>("https://www.googleapis.com/webmasters/v3/sites", tok);
  const wanted = process.env.GSC_SITE?.split(",").map((s) => s.trim()).filter(Boolean);
  const sites = (listed.siteEntry ?? [])
    .map((s) => s.siteUrl)
    .filter((s) => (wanted?.length ? wanted.includes(s) : s.includes("cryptoosh.uz")) && s !== "");
  if (!sites.length) {
    console.log("Search Console: the service account has no access to a cryptoosh.uz property yet.");
    return null;
  }
  // A domain property already covers the URL-prefix ones; don't count twice.
  // Without one, every URL-prefix property is read: until 7 Dec 2026 the
  // site's canonical host was https://cryptoosh.uz/, so Google's history sits
  // in that property, and new data goes to https://www.cryptoosh.uz/.
  const use = sites.some((s) => s.startsWith("sc-domain:")) ? sites.filter((s) => s.startsWith("sc-domain:")) : sites;
  console.log(`Search Console properties: ${use.join(", ")}`);
  const query = async (startDate: string, endDate: string, dimensions: ("query" | "page")[] = ["query", "page"]) => {
    const merged = new Map<string, GscRow & { weighted: number }>();
    for (const site of use) {
      const r = await api<{ rows?: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[] }>(
        `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`,
        tok,
        { startDate, endDate, dimensions, rowLimit: 5000, dataState: "all" },
      );
      for (const x of r.rows ?? []) {
        const q = dimensions.length === 2 ? x.keys[0] : "";
        // One page under both hosts is one page: count it under the current one.
        const page = canonicalPage(x.keys[dimensions.length - 1]);
        const key = `${q}\n${page}`;
        const m = merged.get(key) ?? { query: q, page, clicks: 0, impressions: 0, ctr: 0, position: 0, weighted: 0 };
        m.clicks += x.clicks;
        m.impressions += x.impressions;
        m.weighted += x.position * x.impressions;
        merged.set(key, m);
      }
    }
    return [...merged.values()].map(({ weighted, ...m }) => ({
      ...m,
      ctr: m.impressions ? m.clicks / m.impressions : 0,
      position: m.impressions ? weighted / m.impressions : 0,
    }));
  };
  const [rows, previous, pages, previousPages] = [
    await query(day(30), day(1)),
    await query(day(58), day(31)),
    await query(day(30), day(1), ["page"]),
    await query(day(58), day(31), ["page"]),
  ];
  return { sites: use, from: day(30), to: day(1), rows, previous, pages, previousPages };
}

export type LandingRow = { landing: string; channel: string; sessions: number; engagementRate: number; avgSeconds: number; views: number };
export type PageRow = { page: string; views: number; engagementSeconds: number; users: number };
export type Ga4Data = { property: string; landings: LandingRow[]; pages: PageRow[] };

// Where visitors land, from which channel, and whether they stay; and which
// pages they read overall (last 28 days).
export async function analytics(): Promise<Ga4Data | null> {
  const sa = auth();
  if (!sa) return null;
  const property = process.env.GA4_PROPERTY || "561607695";
  const tok = await token(sa, "https://www.googleapis.com/auth/analytics.readonly");
  type Report = { rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] };
  const run = (body: unknown) => api<Report>(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`, tok, body);
  const range = [{ startDate: "28daysAgo", endDate: "yesterday" }];
  const [l, p] = await Promise.all([
    run({
      dateRanges: range,
      dimensions: [{ name: "landingPage" }, { name: "sessionDefaultChannelGroup" }],
      metrics: [{ name: "sessions" }, { name: "engagementRate" }, { name: "averageSessionDuration" }, { name: "screenPageViews" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 300,
    }),
    run({
      dateRanges: range,
      dimensions: [{ name: "pagePath" }],
      metrics: [{ name: "screenPageViews" }, { name: "userEngagementDuration" }, { name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 300,
    }),
  ]);
  const n = (v: string) => Number(v) || 0;
  return {
    property,
    landings: (l.rows ?? []).map((r) => ({
      landing: r.dimensionValues[0].value,
      channel: r.dimensionValues[1].value,
      sessions: n(r.metricValues[0].value),
      engagementRate: n(r.metricValues[1].value),
      avgSeconds: n(r.metricValues[2].value),
      views: n(r.metricValues[3].value),
    })),
    pages: (p.rows ?? []).map((r) => ({
      page: r.dimensionValues[0].value,
      views: n(r.metricValues[0].value),
      engagementSeconds: n(r.metricValues[1].value),
      users: n(r.metricValues[2].value),
    })),
  };
}
