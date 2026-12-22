import Link from "next/link";
import type { ReactElement } from "react";
import { coinPages } from "@/content/coins";
import { usdtAmounts } from "@/content/usdt-amounts";
import type { Locale } from "@/lib/i18n";
import { best, fmtSom, rateRows } from "@/lib/usdt";

// A card under every guide and news story that talks about USDT: today's
// best buy and sell rate at licensed providers and a link to /kurs/usdt.
// The page people want for "usdt kursi" is /kurs/usdt; these links (with the
// query in the anchor text) tell Google so, from 30+ pages at once.

const text: Record<Locale, { title: string; buy: string; sell: string; link: string; none: string }> = {
  uz: {
    title: "USDT kursi bugun",
    buy: "Eng arzon sotib olish",
    sell: "Eng qimmat sotish",
    link: "USDT kursi so'mda: barcha litsenziyali provayderlar",
    none: "Litsenziyali provayderlarning bugungi sotib olish va sotish kursi bir jadvalda.",
  },
  ru: {
    title: "Курс USDT сегодня",
    buy: "Дешевле всего купить",
    sell: "Дороже всего продать",
    link: "Курс USDT в сумах у всех лицензированных провайдеров",
    none: "Сегодняшний курс покупки и продажи у лицензированных провайдеров в одной таблице.",
  },
  en: {
    title: "USDT rate today",
    buy: "Cheapest to buy",
    sell: "Best to sell",
    link: "USDT to UZS rate at every licensed provider",
    none: "Today's buy and sell rates at licensed providers in one table.",
  },
};

export function UsdtRateBox({ locale }: { locale: Locale }) {
  const t = text[locale];
  const top = best(rateRows());
  const buy = top.buy?.quote?.buy;
  const sell = top.sell?.quote?.sell;
  return (
    <aside className="usdt-box">
      <h2>{t.title}</h2>
      {buy != null && sell != null ? (
        <p>
          {t.buy}: <b>{fmtSom(buy)}</b> ({top.buy!.name}) · {t.sell}: <b>{fmtSom(sell)}</b> ({top.sell!.name})
        </p>
      ) : (
        <p>{t.none}</p>
      )}
      <p>
        <Link className="link-arrow" href={`/${locale}/kurs/usdt`}>
          {t.link} →
        </Link>
      </p>
    </aside>
  );
}

// Plain-text mentions of our own rate pages in article text ("/kurs",
// "cryptoosh.uz/uz/kurs/usdt") become links. Writers and the SEO agent
// mention them as text; until now they were not clickable.
const pageRef = /((?:https?:\/\/)?(?:www\.)?cryptoosh\.uz)?(\/(?:uz|ru|en))?(\/kurs(?:\/[a-z0-9-]+){0,2})(?![\w/-])/g;

function exists(path: string): boolean {
  const [, , coin, sub] = path.split("/");
  if (!coin) return true;
  if (!coinPages.some((c) => c.slug === coin)) return false;
  if (!sub) return true;
  return coin === "usdt" && (sub === "indeks" || usdtAmounts.includes(Number(sub)));
}

export function linkPages(p: string, locale: Locale): (string | ReactElement)[] {
  const out: (string | ReactElement)[] = [];
  let last = 0;
  for (const m of p.matchAll(pageRef)) {
    // Only bare paths or our own domain, not "/kurs" inside another URL.
    const before = p.slice(0, m.index);
    if ((!m[1] && /[\w.]$/.test(before)) || !exists(m[3])) continue;
    out.push(p.slice(last, m.index));
    const lang = m[2] ? m[2].slice(1) : locale;
    out.push(
      <Link key={m.index} href={`/${lang}${m[3]}`}>
        {m[0]}
      </Link>,
    );
    last = m.index! + m[0].length;
  }
  out.push(p.slice(last));
  return out;
}
