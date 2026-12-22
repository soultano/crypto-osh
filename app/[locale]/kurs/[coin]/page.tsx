import Link from "next/link";
import { notFound } from "next/navigation";
import { ChannelCta } from "@/components/ChannelCta";
import { Converter } from "@/components/Converter";
import { Guides } from "@/components/Guides";
import { coinBySlug, coinPages, coinText, type CoinInfo } from "@/content/coins";
import { usdtAmounts } from "@/content/usdt-amounts";
import { usdtIndexText } from "@/content/usdt-index";
import { pricesText } from "@/content/news";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { customPageMetadata } from "@/lib/meta";
import { fmtUsd, fmtUzs, getPrices, type CoinPrice } from "@/lib/prices";
import { site } from "@/lib/site";

// One page per coin: "bitcoin narxi so'mda", "1 usdt necha so'm", "курс TON в сумах".
export const revalidate = 3600;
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
  const faq = t.faq(name, info.symbol, price, usd, change);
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}

