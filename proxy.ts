import { NextResponse, type NextRequest } from "next/server";

// The bare domain opens in Uzbek. A saved language choice (set by the
// language switcher) wins; otherwise only a browser whose first language
// is Russian gets the Russian version.
const LANG_COOKIE = "lang";
const known = ["uz", "ru", "en"];

// Articles taken down on purpose. Their source is kept in
// content/archive/articles; the old address answers 410 Gone in every
// language, so search engines drop it instead of retrying. Add a slug here
// and a matching path to config.matcher below.
const removedNews = new Set(["2026-12-10-asterium-tokens-uzbek-equities-mirasmanda"]);

function pick(request: NextRequest): string {
  const saved = request.cookies.get(LANG_COOKIE)?.value;
  if (saved && known.includes(saved)) return saved;
  const first = (request.headers.get("accept-language") || "").split(",")[0].trim().toLowerCase();
  if (first.startsWith("ru")) return "ru";
  return "uz";
}

function gone(): NextResponse {
  return new NextResponse(
    '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>410</title></head>' +
      '<body style="font-family:system-ui,sans-serif;text-align:center;padding:4rem 1rem">' +
      '<h1>410</h1><p>Bu maqola olib tashlangan. · Эта статья удалена. · This article has been removed.</p>' +
      '<p><a href="/">cryptoosh.uz</a></p></body></html>',
    {
      status: 410,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex",
        "Cache-Control": "public, max-age=0, s-maxage=86400",
      },
    },
  );
}

export function proxy(request: NextRequest) {
  const parts = request.nextUrl.pathname.split("/").filter(Boolean);
  if (parts.length >= 3 && parts[1] === "news" && removedNews.has(parts[2])) return gone();

  const url = request.nextUrl.clone();
  url.pathname = `/${pick(request)}`;
  const res = NextResponse.redirect(url, 307);
  res.headers.set("Vary", "Accept-Language, Cookie");
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = {
  matcher: ["/", "/:locale(uz|ru|en)/news/2026-12-10-asterium-tokens-uzbek-equities-mirasmanda/:rest*"],
};
