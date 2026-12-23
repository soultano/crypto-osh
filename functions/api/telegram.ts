// Cloudflare Pages Function: the Crypto Osh community bot's webhook, the same
// as app/api/telegram/route.ts on Vercel. The community is paid (12 000 UZS a
// month through the taps.uz bot), so whoever writes to the bot privately gets
// the subscription link. Settings (Pages → Settings → Variables and secrets):
//   TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET (20+ letters and digits),
//   NEXT_PUBLIC_COMMUNITY_URL (optional, the subscription link).
// After the first deploy open /api/telegram?setup=<TELEGRAM_WEBHOOK_SECRET> once.

type Env = { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_WEBHOOK_SECRET?: string; NEXT_PUBLIC_COMMUNITY_URL?: string };
type Ctx = { request: Request; env: Env };
type Update = { message?: { chat: { id: number; type: string }; from?: { id: number; is_bot?: boolean } } };

const DEFAULT_COMMUNITY = "https://t.me/tapsuzbot/app?startapp=0a86a435";

function community(env: Env): string {
  try {
    const u = new URL(env.NEXT_PUBLIC_COMMUNITY_URL || DEFAULT_COMMUNITY);
    return u.protocol === "https:" && u.hostname === "t.me" ? u.toString() : "";
  } catch {
    return "";
  }
}

async function tg(env: Env, method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await res.json()) as { ok: boolean; description?: string };
}

function join(env: Env): string {
  const link = community(env);
  return (
    "Assalomu alaykum! Crypto Osh hamjamiyatiga obuna orqali qo'shilasiz: oyiga 12 000 so'm. Har kuni soat 20:00 da ekspert, savol-javob va networking" +
    (link ? `:\n${link}` : ".") +
    "\n\nЗдравствуйте! В комьюнити Crypto Osh вступают по подписке: 12 000 сум в месяц. Каждый день в 20:00 эксперт, вопросы и нетворкинг" +
    (link ? `:\n${link}` : ".")
  );
}

export const onRequestPost = async ({ request, env }: Ctx): Promise<Response> => {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) return new Response("not configured", { status: 503 });
  if (request.headers.get("x-telegram-bot-api-secret-token") !== env.TELEGRAM_WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
  try {
    const m = ((await request.json()) as Update).message;
    if (m && m.chat.type === "private" && m.from && !m.from.is_bot) {
      await tg(env, "sendMessage", { chat_id: m.chat.id, text: join(env), disable_web_page_preview: true });
    }
  } catch (e) {
    console.error("telegram update failed", e);
  }
  // Always 200, otherwise Telegram keeps retrying the same update.
  return Response.json({ ok: true });
};

// One-time setup: /api/telegram?setup=<TELEGRAM_WEBHOOK_SECRET>
export const onRequestGet = async ({ request, env }: Ctx): Promise<Response> => {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response("Не заданы TELEGRAM_BOT_TOKEN или TELEGRAM_WEBHOOK_SECRET", { status: 503 });
  }
  const url = new URL(request.url);
  if (url.searchParams.get("setup") !== env.TELEGRAM_WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
  const res = await tg(env, "setWebhook", {
    url: `${url.origin}/api/telegram`,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
  return new Response(res.ok ? "Готово: бот подключён." : `Ошибка: ${res.description}`, {
    status: res.ok ? 200 : 502,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
};
