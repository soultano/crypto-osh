import Link from "next/link";
import { notFound } from "next/navigation";
import { ChannelCta } from "@/components/ChannelCta";
import { usdtIndexText } from "@/content/usdt-index";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { customPageMetadata } from "@/lib/meta";
import { site } from "@/lib/site";
import { daily, weeks, type Week } from "@/lib/usdt-index";
import { fmtSom } from "@/lib/usdt";

// Weekly USDT/UZS index: a citable number for the press (kun.uz, gazeta.uz),
// built from the rates the site already checks twice a day.
export const dynamicParams = false;

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

const intl: Record<Locale, string> = { uz: "uz-Latn-UZ", ru: "ru-RU", en: "en-GB" };
function range(w: Week, locale: Locale, end = w.end) {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl[locale], { ...o, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  return `${f(w.start, { day: "numeric", month: "short" })} – ${f(end, { day: "numeric", month: "short", year: "numeric" })}`;
}
// Short form for the table: "7–13 dek", "30 noy – 6 dek".
function short(w: Week, locale: Locale) {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl[locale], { ...o, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const sameMonth = w.start.slice(0, 7) === w.end.slice(0, 7);
  return sameMonth ? `${f(w.start, { day: "numeric" })}–${f(w.end, { day: "numeric", month: "short" })}` : `${f(w.start, { day: "numeric", month: "short" })} – ${f(w.end, { day: "numeric", month: "short" })}`;
}
const signed = (n: number | null) => (n == null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toFixed(2).replace(".", ",")}%`);

// The headline is the last finished week; the running one is shown apart.
function split(locale: Locale) {
  const all = weeks();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
  const current = all.length && all[all.length - 1].end >= today ? all[all.length - 1] : null;
  const done = current ? all.slice(0, -1) : all;
  const last = done[done.length - 1] ?? null;
  return { all, current, done, last, label: last ? range(last, locale) : "" };
}

export async function generateMetadata({ params }: { params: Params }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = usdtIndexText[locale];
  const { last, label } = split(locale);
  return customPageMetadata({
    locale,
    path: "/kurs/usdt/indeks",
    title: t.metaTitle,
    description: last ? t.metaDescription(fmtSom(last.buy), fmtSom(last.sell), label) : t.metaTitle,
  });
}

function Chart({ locale }: { locale: Locale }) {
  const t = usdtIndexText[locale];
  const pts = daily;
  if (pts.length < 2) return null;
  const W = 720, H = 240, L = 64, R = 12, T = 12, B = 28;
  const lo = Math.min(...pts.map((p) => p.sell)), hi = Math.max(...pts.map((p) => p.buy));
  const pad = (hi - lo) * 0.08;
  const y0 = lo - pad, y1 = hi + pad;
  const x = (i: number) => L + (i / (pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const line = (k: "buy" | "sell") => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
  const ticks = [0, 0.5, 1].map((f) => Math.round((y0 + (y1 - y0) * f) / 10) * 10);
  const months = pts.map((p, i) => ({ p, i })).filter(({ p }, i) => i === 0 || p.day.slice(8) === "01");
  const mfmt = new Intl.DateTimeFormat(intl[locale], { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <figure className="usdt-index-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.chartTitle}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity="0.12" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="14" fill="currentColor" fillOpacity="0.6">
              {fmtSom(v)}
            </text>
          </g>
        ))}
        {months.map(({ p, i }) => (
          <text key={p.day} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : "middle"} fontSize="14" fill="currentColor" fillOpacity="0.6">
            {mfmt.format(new Date(`${p.day}T00:00:00Z`))}
          </text>
        ))}
        <path d={line("buy")} fill="none" stroke="var(--gold)" strokeWidth="2" />
        <path d={line("sell")} fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
      </svg>
      <figcaption className="small muted">
        <span className="usdt-index-key buy" /> {t.buy} · <span className="usdt-index-key sell" /> {t.sell} · {t.chartTitle}
      </figcaption>
    </figure>
  );
}

export default async function UsdtIndexPage({ params }: { params: Params }) {
  const { locale } = (await params) as { locale: Locale };
  if (!isLocale(locale)) notFound();
  const t = usdtIndexText[locale];
  const { current, done, last, label } = split(locale);
  if (!last) notFound();
  const url = `${site.url}/${locale}/kurs/usdt/indeks`;
  const quote = t.quote(label, fmtSom(last.buy), signed(last.buyChange), fmtSom(last.sell), url);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: t.h1,
      description: t.method.join(" "),
      url,
      creator: { "@type": "Organization", name: "Crypto Osh", url: site.url },
      license: "https://creativecommons.org/licenses/by/4.0/",
      isAccessibleForFree: true,
      temporalCoverage: `${daily[0].day}/${daily[daily.length - 1].day}`,
      spatialCoverage: "Uzbekistan",
      variableMeasured: ["USDT/UZS buy rate", "USDT/UZS sell rate"],
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Crypto Osh", item: `${site.url}/${locale}` },
        { "@type": "ListItem", position: 2, name: "USDT", item: `${site.url}/${locale}/kurs/usdt` },
        { "@type": "ListItem", position: 3, name: t.crumb, item: url },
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
            <Link href={`/${locale}/kurs/usdt`}>USDT</Link> / {t.crumb}
          </p>
          <h1>{t.h1}</h1>
          <p className="coin-answer">
            <strong>{t.answer(label, fmtSom(last.buy), fmtSom(last.sell))}</strong>
          </p>
          {last.buyChange != null && <p className="muted">{t.change(signed(last.buyChange), signed(last.sellChange))}</p>}
          {current && <p className="muted small">{t.partial(range(current, locale, daily[daily.length - 1].day), current.days, fmtSom(current.buy), fmtSom(current.sell))}</p>}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <Chart locale={locale} />

          <h2 className="h3">{t.providersTitle(label)}</h2>
          <div className="table-card prices usdt-amount">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.provider}</th>
                  <th scope="col">{t.buy}</th>
                  <th scope="col">{t.sell}</th>
                </tr>
              </thead>
              <tbody>
                {last.providers.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.name}</th>
                    <td>{p.buy != null ? <>{fmtSom(p.buy)}{last.bestBuy?.id === p.id && " 🏆"}</> : "—"}</td>
                    <td>{p.sell != null ? <>{fmtSom(p.sell)}{last.bestSell?.id === p.id && " 🏆"}</> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {last.bestBuy?.buy != null && t.bestBuy(last.bestBuy.name, fmtSom(last.bestBuy.buy))}{" "}
            {last.bestSell?.sell != null && t.bestSell(last.bestSell.name, fmtSom(last.bestSell.sell))}
          </p>

          <h2 className="h3">{t.weeksTitle}</h2>
          <div className="table-card prices">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.week}</th>
                  <th scope="col">{t.buy}</th>
                  <th scope="col">{t.vsPrev}</th>
                  <th scope="col">{t.sell}</th>
                  <th scope="col">{t.spread}</th>
                </tr>
              </thead>
              <tbody>
                {[...done].reverse().map((w) => (
                  <tr key={w.start}>
                    <th scope="row">{short(w, locale)}</th>
                    <td>{fmtSom(w.buy)}</td>
                    <td>{signed(w.buyChange)}</td>
                    <td>{fmtSom(w.sell)}</td>
                    <td>{fmtSom(w.spread)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="h3">{t.methodTitle}</h2>
          {t.method.map((m) => (
            <p key={m}>{m}</p>
          ))}

          <h2 className="h3">{t.pressTitle}</h2>
          <p>{t.press}</p>
          <blockquote className="usdt-index-quote">{quote}</blockquote>

          <p>
            <Link className="link-arrow" href={`/${locale}/kurs#usdt-title`}>
              {t.back} →
            </Link>
          </p>
          <ChannelCta locale={locale} />
          <p className="legal news-legal">{t.legal}</p>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
