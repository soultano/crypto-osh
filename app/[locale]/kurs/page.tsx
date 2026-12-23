import { Art } from "@/components/Illustrations";
import Link from "next/link";
import { ChannelCta } from "@/components/ChannelCta";
import { CoinPrices } from "@/components/CoinPrices";
import { Converter } from "@/components/Converter";
import { Guides } from "@/components/Guides";
import { UsdtDisclaimer, UsdtRates } from "@/components/UsdtRates";
import { pricesText } from "@/content/news";
import type { Locale } from "@/lib/i18n";
import { customPageMetadata } from "@/lib/meta";
import { fmtUzs, getPrices } from "@/lib/prices";

// Prices change once a day, with the morning deploy. The daily re-render only
// retires old rates if that morning run fails.
export const revalidate = 86400;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const p = pricesText[locale as Locale] ?? pricesText.uz;
  return customPageMetadata({ locale, path: "/kurs", title: p.metaTitle, description: p.metaDescription });
}

export default async function Kurs({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  const p = pricesText[locale];
  const prices = await getPrices();
  const btc = prices?.coins.find((c) => c.symbol === "BTC");
  const usdt = prices?.coins.find((c) => c.symbol === "USDT");
  const faq = prices && btc && usdt ? p.faq(fmtUzs(btc.uzs), fmtUzs(usdt.uzs)) : p.faq("…", "…").slice(2);
  const updated = prices
    ? new Intl.DateTimeFormat(locale === "uz" ? "uz-Latn" : locale, {
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Tashkent",
      }).format(new Date(prices.fetchedAt))
    : "";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <>
      <section className="page-hero">
        <div className="hero-pattern" aria-hidden="true" />
        <div className="container">
          <span className="eyebrow">{p.kicker}</span>
          <h1>{p.title}</h1>
          {/* The answer first: on a phone the hero fills the whole screen, so
              the three prices people come for sit right under the title. */}
          {prices && (
            <ul className="quick-prices" aria-label={p.priceUzs}>
              {["BTC", "USDT", "ETH"].map((s) => {
                const c = prices.coins.find((x) => x.symbol === s);
                if (!c) return null;
                return (
                  <li key={s}>
                    <b>{c.symbol}</b>
                    <span>
                      {fmtUzs(c.uzs)} {p.currency}
                    </span>
                    {c.change24h !== null && (
                      <small className={c.change24h >= 0 ? "up" : "down"}>
                        {`${c.change24h >= 0 ? "+" : ""}${c.change24h.toFixed(1)}%`}
                      </small>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="lead">{p.lead}</p>
          {prices && (
            <p className="quick-links">
              <a href="#coins">{p.allPrices} ↓</a>
            </p>
          )}
        </div>
        <Art name="non" className="page-hero-art" />
      </section>

      <UsdtRates locale={locale} />

      <section className="section">
        <div className="container">
          {/* With no data at all the table is left out quietly, without an error. */}
          {prices && (
            <>
              <p className="muted small" id="coins">
                {p.updated}: {updated} · {p.usdRate} {fmtUzs(prices.usdUzs)} {p.currency}
              </p>
              <CoinPrices prices={prices} locale={locale} />
              <Converter
                coins={prices.coins.map((c) => ({ symbol: c.symbol, uzs: c.uzs, usd: c.usd }))}
                labels={{ calc: p.calc, amount: p.amount, result: p.result, coin: p.coin, currency: p.currency }}
              />
            </>
          )}

          <ChannelCta locale={locale} />
          <Guides locale={locale} />

          <h2 className="faq-title">{p.faqTitle}</h2>
          <div className="faq">
            {faq.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
          <p className="legal news-legal">{p.source}</p>
          <p>
            <Link className="link-arrow" href={`/${locale}/news`}>
              {p.newsLink} →
            </Link>
          </p>
        </div>
      </section>
      <UsdtDisclaimer locale={locale} />
      <script
        type="application/ld+json"
        // Built from our own texts and numbers.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
