// Public site settings. Env vars override the defaults; an empty phone
// hides the call button.
// Accept only https links to known hosts, so a mistyped or malicious env
// value can never become a javascript: or phishing link.
function safeUrl(value: string | undefined, hosts: string[]): string {
  if (!value) return "";
  try {
    const u = new URL(value);
    return u.protocol === "https:" && hosts.includes(u.hostname) ? u.toString() : "";
  } catch {
    return "";
  }
}

// Google Analytics 4 measurement id of cryptoosh.uz. NEXT_PUBLIC_GA_ID
// overrides it; "off" turns analytics off.
export function gaId(value = process.env.NEXT_PUBLIC_GA_ID || "G-4RPNR7LZ6P"): string {
  return /^G-[A-Z0-9]{4,20}$/.test(value) ? value : "";
}

// Search console verification codes are short tokens; anything else is dropped.
function token(value: string | undefined): string {
  return value && /^[A-Za-z0-9_-]{1,100}$/.test(value) ? value : "";
}

export const site = {
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.cryptoosh.uz").replace(/\/$/, ""),
  name: "Crypto Osh",
  contacts: {
    telegram: safeUrl(process.env.NEXT_PUBLIC_TELEGRAM_URL || "https://t.me/Soultanov", ["t.me"]),
    // News channel (free): the daily news are posted here automatically.
    channel: safeUrl(process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL || "https://t.me/soulweb", ["t.me"]),
    // Community group (paid, 12 000 UZS a month): the only way in is the
    // subscription in the taps.uz bot. There is no free invite link on the
    // site any more. Empty hides the community block and buttons.
    community: safeUrl(process.env.NEXT_PUBLIC_COMMUNITY_URL || "https://t.me/tapsuzbot/app?startapp=0a86a435", ["t.me"]),
    instagram: safeUrl(process.env.NEXT_PUBLIC_INSTAGRAM_URL || "https://www.instagram.com/uzsoul/", ["instagram.com", "www.instagram.com"]),
    phone: process.env.NEXT_PUBLIC_PHONE || "", // e.g. +998901234567
  },
  analytics: gaId(),
  // Google Search Console / Yandex Webmaster "meta tag" verification codes.
  verification: {
    google: token(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION),
    yandex: token(process.env.NEXT_PUBLIC_YANDEX_VERIFICATION),
  },
};

export type Video = { id: string; title: string; city: Record<"ru" | "uz" | "en", string> };

// Titles are the original YouTube titles.
export const videos: Video[] = [
  {
    id: "m2ewyvtGetE",
    title: "Crypto Osh Xorazm — 120 odamlik eng katta kripto uchrashuv! Urganchda tarix yozildi!",
    city: { ru: "Хорезм, Ургенч", uz: "Xorazm, Urganch", en: "Khorezm, Urgench" },
  },
  {
    id: "w9Ms1TNDTEk",
    title: "Crypto Osh Farg'ona 2025 — osh, blockchain va networking",
    city: { ru: "Фергана", uz: "Farg'ona", en: "Fergana" },
  },
  {
    id: "dxaznL8ueF0",
    title: "Crypto-Ош Vol.5 | Samarqandda plov, kripto va kelajak trendlari",
    city: { ru: "Самарканд", uz: "Samarqand", en: "Samarkand" },
  },
  {
    id: "Y-AuLPLpM8k",
    title: "Crypto-Ош Vol.4 | BEK restoranida kripto trendlar, plov va netvork!",
    city: { ru: "Ресторан BEK", uz: "BEK restorani", en: "BEK restaurant" },
  },
];

export const photos = {
  poster: "/photos/photo-8055.webp",
  plov: "/photos/photo-2517.webp",
  plov2: "/photos/photo-6033.webp",
  group1: "/photos/photo-3844.webp",
  group2: "/photos/photo-3847.webp",
  groupOutdoor: "/photos/photo-4305.webp",
  founder: "/photos/photo-4281.webp",
};
