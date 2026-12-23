import Link from "next/link";
import { notFound } from "next/navigation";
import { ChannelCta } from "@/components/ChannelCta";
import { Converter } from "@/components/Converter";
import { Guides } from "@/components/Guides";
import { UsdtDisclaimer, UsdtRates } from "@/components/UsdtRates";
import { getNews } from "@/lib/news";
import { best, fmtSom, rateRows } from "@/lib/usdt";
import { coinBySlug, coinPages, coinText, type CoinInfo } from "@/content/coins";
import { usdtAmounts } from "@/content/usdt-amounts";
import { usdtIndexText } from "@/content/usdt-index";
import { pricesText } from "@/content/news";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { customPageMetadata } from "@/lib/meta";
import { fmtUsd, fmtUzs, getPrices, type CoinPrice } from "@/lib/prices";
import { site } from "@/lib/site";

// One page per coin: "bitcoin narxi so'mda", "1 usdt necha so'm", "курс TON в сумах".
export const revalidate = 86400;
export const dynamicParams = false;

type Params = Promise<{ locale: string; coin: string }>;

export function generateStaticParams() {
  return locales.flatMap((locale) => coinPages.map((c) => ({ locale, coin: c.slug })));
}

// The name used in titles: Russian needs the genitive ("курс биткоина").
const titleName = (c: CoinInfo, locale: Locale) => (locale === "ru" ? c.ruGen : c.names[locale]);

const fmtQty = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 8 }).replace(/,/g, ".");
// Dollar amounts in the table: cents only, no thousands separator mixups.
const fmtUsdAmount = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: n < 1 ? 3 : 2, maximumFractionDigits: n < 1 ? 3 : 2 });
const fmtChange = (c: CoinPrice) => (c.change24h === null ? "" : `${c.change24h >= 0 ? "+" : ""}${c.change24h.toFixed(2)}%`);

// USDT is the page people want for "usdt kursi" / "курс usdt": on top of
// the market price it shows the licensed providers' buy and sell table,
// FAQ on where and how to buy, and links to the guides about it.
const usdtGuides = [
  "2026-12-18-toshkentda-usdt-sotib-olish",
  "2026-12-18-litsenziyali-kripto-dokonlar-royxati",
  "2026-11-03-usdt-qanday-sotib-olinadi",
  "2026-12-08-usdt-qanday-sotiladi-kartaga",
];

const usdtExtra: Record<Locale, { guides: string; faq: (buy: string | null, sell: string | null, buyAt: string, sellAt: string) => { q: string; a: string }[] }> = {
  uz: {
    guides: "USDT bo'yicha qo'llanmalar",
    faq: (buy, sell, buyAt, sellAt) => [
      ...(buy && sell
        ? [{ q: "Bugun USDT qayerda arzonroq?", a: `Litsenziyali provayderlar orasida bugun USDT'ni eng arzon ${buyAt}da sotib olish mumkin: ${buy} so'm. Eng qimmat ${sellAt} sotib oladi: ${sell} so'm. Kurslar kuniga bir marta, ertalab yangilanadi.` }]
        : []),
      { q: "USDT kursi nega Markaziy bank dollar kursidan farq qiladi?", a: "Provayder USDT'ni bozor narxida oladi va o'z xarajatlari hamda foydasini qo'shadi. Shuning uchun sotib olish kursi dollar kursidan biroz yuqori, sotish kursi esa past bo'ladi. Ular orasidagi farq (spred) har bir provayderda har xil." },
      { q: "Toshkentda USDT'ni naqd pulga qayerda sotib olsa bo'ladi?", a: "Faqat NAPP litsenziyasiga ega kripto-do'konlarning ofislarida. Yuqoridagi jadvalda har bir provayderning Toshkentdagi ofislari xaritaga havola bilan ko'rsatilgan. Qo'ldan ayirboshlash MJtK 155-4-moddasi bo'yicha jarimaga olib keladi." },
    ],
  },
  ru: {
    guides: "Гайды про USDT",
    faq: (buy, sell, buyAt, sellAt) => [
      ...(buy && sell
        ? [{ q: "Где сегодня дешевле купить USDT?", a: `Среди лицензированных провайдеров сегодня дешевле всего купить USDT в ${buyAt}: ${buy} сум. Дороже всего покупает ${sellAt}: ${sell} сум. Курсы обновляются раз в день, утром.` }]
        : []),
      { q: "Почему курс USDT отличается от курса доллара ЦБ?", a: "Провайдер берёт USDT по рыночной цене и добавляет свои расходы и маржу. Поэтому курс покупки немного выше курса доллара, а курс продажи ниже. Разница между ними (спред) у каждого провайдера своя." },
      { q: "Где купить USDT за наличные в Ташкенте?", a: "Только в офисах криптомагазинов с лицензией НАПП. В таблице выше у каждого провайдера указаны офисы в Ташкенте со ссылкой на карту. Обмен «с рук» карается штрафом по статье 155-4 КоАО." },
    ],
  },
  en: {
    guides: "USDT guides",
    faq: (buy, sell, buyAt, sellAt) => [
      ...(buy && sell
        ? [{ q: "Where is USDT cheapest today?", a: `Among licensed providers, USDT is cheapest to buy at ${buyAt} today: ${buy} UZS. ${sellAt} pays the most when you sell: ${sell} UZS. Rates are checked once a day, in the morning.` }]
        : []),
      { q: "Why is the USDT rate different from the Central Bank dollar rate?", a: "A provider gets USDT at the market price and adds its costs and margin, so the buy rate is a little above the dollar rate and the sell rate a little below. The gap between them (the spread) differs from provider to provider." },
      { q: "Where can I buy USDT for cash in Tashkent?", a: "Only at the offices of crypto shops licensed by NAPP. The table above lists each provider's Tashkent offices with a map link. Hand-to-hand exchange is fined under Article 155-4 of the Administrative Code." },
    ],
  },
};

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, coin } = await params;
  const info = coinBySlug(coin);
  if (!info || !isLocale(locale)) return {};
  const t = coinText[locale];
  const prices = await getPrices();
  const c = prices?.coins.find((x) => x.symbol === info.symbol);
  const name = titleName(info, locale);
  return customPageMetadata({
    locale,
    path: `/kurs/${coin}`,
    title: t.metaTitle(name, info.symbol),
    description: t.metaDescription(info.names[locale], info.symbol, c ? fmtUzs(c.uzs) : "…"),
  });
}

export default async function CoinPage({ params }: { params: Params }) {
  const { locale, coin } = (await params) as { locale: Locale; coin: string };
  const info = coinBySlug(coin);
  if (!info) notFound();
  const t = coinText[locale];
  const p = pricesText[locale];
  const prices = await getPrices();
  const c = prices?.coins.find((x) => x.symbol === info.symbol);
  const name = titleName(info, locale);
  const price = c ? fmtUzs(c.uzs) : "…";
  const usd = c ? fmtUsd(c.usd) : "…";
  const change = c ? fmtChange(c) : "";
  const isUsdt = info.slug === "usdt";
  const top = isUsdt ? best(rateRows()) : null;
  const topBuy = top?.buy?.quote?.buy;
  const topSell = top?.sell?.quote?.sell;
  const faq = [
    ...t.faq(name, info.symbol, price, usd, change),
    ...(isUsdt
      ? usdtExtra[locale].faq(topBuy != null ? fmtSom(topBuy) : null, topSell != null ? fmtSom(topSell) : null, top?.buy?.name ?? "", top?.sell?.name ?? "")
      : []),
  ];
  const guideLinks = isUsdt ? usdtGuides.map(getNews).filter((g): g is NonNullable<typeof g> => !!g) : [];
  const updated = prices
    ? new Intl.DateTimeFormat(locale === "uz" ? "uz-Latn" : locale, {
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Tashkent",
      }).format(new Date(prices.fetchedAt))
    : "";
  // So'm amounts people think in, for the reverse table.
  const somAmounts = [100_000, 500_000, 1_000_000, 5_000_000, 10_000_000];
  const others = coinPages.filter((x) => x.slug !== info.slug);

  const url = `${site.url}/${locale}/kurs/${info.slug}`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Crypto Osh", item: `${site.url}/${locale}` },
        { "@type": "ListItem", position: 2, name: t.breadcrumb, item: `${site.url}/${locale}/kurs` },
        { "@type": "ListItem", position: 3, name: info.names[locale], item: url },
      ],
    },
  ];

  return (
    <>
      <section className="page-hero">
        <div className="hero-pattern" aria-hidden="true" />
        <div className="container">
          <p className="crumbs small">
            <Link href={`/${locale}/kurs`}>{t.breadcrumb}</Link> / {info.symbol}
          </p>
          <span className="eyebrow">{t.kicker}</span>
          <h1>{t.h1(name)}</h1>
          {c && (
            <p className="coin-answer">
              <strong>{t.answer(info.symbol, price, usd)}</strong>
              {change && (
                <small className={c.change24h! >= 0 ? "up" : "down"}>
                  {" "}
                  {change} {t.change}
                </small>
              )}
            </p>
          )}
          {prices && (
            <p className="muted small">
              {t.updated}: {updated} · {t.cbu} {fmtUzs(prices.usdUzs)} {t.currency}
            </p>
          )}
        </div>
      </section>

      {isUsdt && <UsdtRates locale={locale} />}

      <section className="section">
        <div className="container">
          {c && prices && (
            <>
              <div className="coin-tables">
                <div className="table-card prices">
                  <table>
                    <caption className="h3">{t.table(info.symbol)}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t.colCoin}</th>
                        <th scope="col">{t.colUzs}</th>
                        <th scope="col">$</th>
                      </tr>
                    </thead>
                    <tbody>
                      {info.amounts.map((a) => (
                        <tr key={a}>
                          <th scope="row">
                            {info.slug === "usdt" && usdtAmounts.includes(a) ? (
                              <Link href={`/${locale}/kurs/usdt/${a}`}>
                                {fmtQty(a)} {info.symbol}
                              </Link>
                            ) : (
                              <>
                                {fmtQty(a)} {info.symbol}
                              </>
                            )}
                          </th>
                          <td>{fmtUzs(a * c.uzs)}</td>
                          <td>{fmtUsdAmount(a * c.usd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="table-card prices">
                  <table>
                    <caption className="h3">{t.reverse(info.symbol)}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t.colSom}</th>
                        <th scope="col">{info.symbol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {somAmounts.map((s) => (
                        <tr key={s}>
                          <th scope="row">
                            {fmtUzs(s)} {t.currency}
                          </th>
                          <td>{fmtQty(Number((s / c.uzs).toPrecision(4)))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <Converter
                coins={[c, ...prices.coins.filter((x) => x.symbol !== c.symbol)].map((x) => ({ symbol: x.symbol, uzs: x.uzs, usd: x.usd }))}
                labels={{ calc: p.calc, amount: p.amount, result: p.result, coin: p.coin, currency: p.currency }}
              />
            </>
          )}

          <h2>{t.aboutTitle(info.names[locale])}</h2>
          <p>{info.about[locale]}</p>

          <h2>{t.buyTitle}</h2>
          <p>{t.buyText}</p>
          <p>
            <Link className="link-arrow" href={`/${locale}/kurs#usdt-title`}>
              {t.buyLink} →
            </Link>
          </p>
          {info.slug === "usdt" && (
            <p>
              <Link className="link-arrow" href={`/${locale}/kurs/usdt/indeks`}>
                {usdtIndexText[locale].h1} →
              </Link>
            </p>
          )}

          {guideLinks.length > 0 && (
            <>
              <h2 className="h3">{usdtExtra[locale].guides}</h2>
              <ul>
                {guideLinks.map((g) => (
                  <li key={g.slug}>
                    <Link href={`/${locale}/news/${g.slug}`}>{g[locale].title}</Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          <ChannelCta locale={locale} />

          <h2 className="faq-title">{t.faqTitle}</h2>
          <div className="faq">
            {faq.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>

          <h2 className="h3">{t.allCoins}</h2>
          <ul className="coin-links">
            {others.map((o) => {
              const op = prices?.coins.find((x) => x.symbol === o.symbol);
              return (
                <li key={o.slug}>
                  <Link href={`/${locale}/kurs/${o.slug}`}>
                    <b>{o.symbol}</b>
                    {op && (
                      <span>
                        {fmtUzs(op.uzs)} {t.currency}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          <Guides locale={locale} />
          <p className="legal news-legal">{t.source}</p>
        </div>
      </section>
      {isUsdt && <UsdtDisclaimer locale={locale} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}

