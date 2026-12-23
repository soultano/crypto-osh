import Link from "next/link";
import { notFound } from "next/navigation";
import { ChannelCta } from "@/components/ChannelCta";
import { usdtAmounts, usdtAmountText } from "@/content/usdt-amounts";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { customPageMetadata } from "@/lib/meta";
import { fmtUzs, getPrices } from "@/lib/prices";
import { site } from "@/lib/site";
import { best, fmtSom, rateRows } from "@/lib/usdt";

// "100 usdt necha so'm": one page per common amount.
export const revalidate = 86400;
export const dynamicParams = false;

type Params = Promise<{ locale: string; amount: string }>;

export function generateStaticParams() {
  return locales.flatMap((locale) => usdtAmounts.map((a) => ({ locale, amount: String(a) })));
}

const fmtN = (n: number) => n.toLocaleString("ru-RU").replace(/ | /g, " ");

async function cbuSom(n: number) {
  const prices = await getPrices();
  const usdt = prices?.coins.find((c) => c.symbol === "USDT");
  return { prices, som: usdt ? usdt.uzs * n : prices ? prices.usdUzs * n : null };
}

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, amount } = await params;
  const n = Number(amount);
  if (!isLocale(locale) || !usdtAmounts.includes(n)) return {};
  const t = usdtAmountText[locale];
  const { som } = await cbuSom(n);
  return customPageMetadata({
    locale,
    path: `/kurs/usdt/${n}`,
    title: t.metaTitle(fmtN(n)),
    description: t.metaDescription(fmtN(n), som ? fmtUzs(som) : "…"),
  });
}

export default async function UsdtAmountPage({ params }: { params: Params }) {
  const { locale, amount } = (await params) as { locale: Locale; amount: string };
  const n = Number(amount);
  if (!usdtAmounts.includes(n)) notFound();
  const t = usdtAmountText[locale];
  const N = fmtN(n);
  const { prices, som } = await cbuSom(n);
  const rows = rateRows().filter((r) => r.fresh && r.quote && (r.quote.buy || r.quote.sell));
  const top = best(rows);
  const buyTotal = top.buy?.quote?.buy ? fmtSom(Math.round(top.buy.quote.buy * n)) : null;
  const sellTotal = top.sell?.quote?.sell ? fmtSom(Math.round(top.sell.quote.sell * n)) : null;
  const faq = t.faq(N, som ? fmtUzs(som) : "…", buyTotal, sellTotal);

  const url = `${site.url}/${locale}/kurs/usdt/${n}`;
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
        { "@type": "ListItem", position: 2, name: "USDT", item: `${site.url}/${locale}/kurs/usdt` },
        { "@type": "ListItem", position: 3, name: `${N} USDT`, item: url },
      ],
    },
  ];

  return (
    <>
      <section className="page-hero">
        <div className="hero-pattern" aria-hidden="true" />
        <div className="container">
          <p className="crumbs small">
            <Link href={`/${locale}/kurs`}>{locale === "uz" ? "Kurs" : locale === "ru" ? "Курс" : "Rates"}</Link> /{" "}
            <Link href={`/${locale}/kurs/usdt`}>USDT</Link> / {N}
          </p>
          <h1>{t.h1(N)}</h1>
          {som && (
            <p className="coin-answer">
              <strong>{t.answer(N, fmtUzs(som))}</strong>
            </p>
          )}
          {prices && <p className="muted small">{t.cbuNote(fmtUzs(prices.usdUzs))}</p>}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="h3">{t.tableTitle(N)}</h2>
          {rows.length ? (
            <>
              <div className="table-card prices usdt-amount">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t.provider}</th>
                      <th scope="col">{t.youPay}</th>
                      <th scope="col">{t.youGet}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <th scope="row">
                          <a className="usdt-provider" href={r.url} target="_blank" rel="sponsored noopener">
                            <strong>{r.name}</strong>
                          </a>
                        </th>
                        <td>{r.quote!.buy ? fmtSom(Math.round(r.quote!.buy * n)) : "—"}</td>
                        <td>{r.quote!.sell ? fmtSom(Math.round(r.quote!.sell * n)) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                {top.buy && buyTotal && t.bestBuy(top.buy.name, buyTotal)} {top.sell && sellTotal && t.bestSell(top.sell.name, sellTotal)}
              </p>
            </>
          ) : (
            <p>{t.noRates}</p>
          )}
          <p>
            <Link className="link-arrow" href={`/${locale}/kurs#usdt-title`}>
              {t.back} →
            </Link>
          </p>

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

          <h2 className="h3">{t.other}</h2>
          <ul className="coin-links">
            {usdtAmounts
              .filter((a) => a !== n)
              .map((a) => (
                <li key={a}>
                  <Link href={`/${locale}/kurs/usdt/${a}`}>
                    <b>{fmtN(a)} USDT</b>
                    {som && (
                      <span>
                        {fmtUzs((som / n) * a)} {t.currency}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
          </ul>
          <p className="legal news-legal">{t.legal}</p>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
