import { NextResponse, type NextRequest } from "next/server";

// The bare domain opens in Uzbek. A saved language choice (set by the
// language switcher) wins; otherwise only a browser whose first language
// is Russian gets the Russian version.
const LANG_COOKIE = "lang";
const known = ["uz", "ru", "en"];

// Articles taken down on purpose. Only the SHA-256 of each slug is kept, so the
// old address is not written anywhere in the repo. Such an address answers an
// empty 410 Gone in every language, so search engines drop it instead of
// retrying. To add one: printf %s "<slug>" | sha256sum
const removedNews = new Set(["d2d06f672b09ddcd38df65715f23f1d0abbdee2e071210bbc7090b98790ec6c2"]);

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function pick(request: NextRequest): string {
  const saved = request.cookies.get(LANG_COOKIE)?.value;
  if (saved && known.includes(saved)) return saved;
  const first = (request.headers.get("accept-language") || "").split(",")[0].trim().toLowerCase();
  if (first.startsWith("ru")) return "ru";
  return "uz";
}

// No page at all: an empty 410, so the browser shows only its own
// "HTTP ERROR 410" and nothing from the site.
function gone(): NextResponse {
  return new NextResponse(null, {
    status: 410,
    headers: { "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=0, s-maxage=86400" },
  });
}

export async function proxy(request: NextRequest) {
  const parts = request.nextUrl.pathname.split("/").filter(Boolean);
  if (parts.length >= 3 && parts[1] === "news") {
    if (removedNews.has(await sha256(parts[2]))) return gone();
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${pick(request)}`;
  const res = NextResponse.redirect(url, 307);
  res.headers.set("Vary", "Accept-Language, Cookie");
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = {
  matcher: ["/", "/:locale(uz|ru|en)/news/:slug/:rest*"],
};
