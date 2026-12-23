// Cloudflare Pages Function for "/" only (see scripts/cloudflare/_routes.json):
// the same choice proxy.ts makes on Vercel. A saved language (the language
// switcher's "lang" cookie) wins; otherwise a browser whose first language is
// Russian gets /ru and everyone else /uz.
const known = ["uz", "ru", "en"];

export const onRequest = ({ request }: { request: Request }): Response => {
  const cookie = request.headers.get("cookie") || "";
  const saved = cookie.match(/(?:^|;\s*)lang=([a-z]+)/)?.[1];
  const first = (request.headers.get("accept-language") || "").split(",")[0].trim().toLowerCase();
  const lang = saved && known.includes(saved) ? saved : first.startsWith("ru") ? "ru" : "uz";
  const url = new URL(request.url);
  url.pathname = `/${lang}`;
  return new Response(null, {
    status: 307,
    headers: { location: url.toString(), vary: "Accept-Language, Cookie", "cache-control": "private, no-store" },
  });
};
