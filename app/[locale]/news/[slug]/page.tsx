import { Art } from "@/components/Illustrations";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleShare } from "@/components/ArticleShare";
import { ChannelCta } from "@/components/ChannelCta";
import { Guides } from "@/components/Guides";
import { UsdtRateBox, linkPages } from "@/components/UsdtRateBox";
import { storyText } from "@/content/story";
import { NewsList } from "@/components/News";
import { newsText, pricesText } from "@/content/news";
import { locales, type Locale } from "@/lib/i18n";
import { customPageMetadata } from "@/lib/meta";
import { allNews, articleFaq, getNews, newsDate } from "@/lib/news";
import { photos, site } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap((locale) => allNews().map((n) => ({ locale, slug: n.slug })));
}

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, slug } = await params;
  const item = getNews(slug);
  if (!item) return {};
  const t = item[locale as Locale] ?? item.uz;
  return customPageMetadata({
    locale,
    path: `/news/${slug}`,
    title: t.title,
    description: t.summary,
    type: "article",
    publishedTime: item.date,
  });
}

export default async function Article({ params }: { params: Params }) {
  const { locale, slug } = (await params) as { locale: Locale; slug: string };
  const item = getNews(slug);
  if (!item) notFound();
  const t = item[locale];
  const n = newsText[locale];
  // Related stories first (shared tags), then the newest: more internal
  // links between articles help search engines find and index older ones.
  const others = allNews().filter((x) => x.slug !== slug);
  const shared = (x: (typeof others)[number]) => x.tags.filter((tag) => item.tags.includes(tag) && tag !== "uzbekistan").length;
  const related = others
    .map((x) => ({ x, score: shared(x) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || Date.parse(b.x.date) - Date.parse(a.x.date))
    .slice(0, 4)
    .map((r) => r.x);
  const more = [...related, ...others.filter((x) => !related.includes(x))].slice(0, 6);

  const isGuide = item.tags.includes("qollanma");
  const url = `${site.url}/${locale}/news/${slug}`;
  // Guides answer one evergreen question, so they are marked up as an
  // Article with a FAQPage: that is the shape search engines and AI
  // assistants quote from. Daily stories stay NewsArticle.
  const faq = isGuide ? articleFaq(t) : [];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": isGuide ? "Article" : "NewsArticle",
        "@id": `${url}#article`,
        headline: t.title,
        description: t.summary,
        datePublished: item.date,
        dateModified: item.updated ?? item.date,
        inLanguage: locale === "uz" ? "uz-Latn" : locale,
        mainEntityOfPage: url,
        image: [`${site.url}${photos.poster}`],
        author: { "@type": "Organization", name: "Crypto Osh", url: site.url },
        publisher: { "@type": "Organization", name: "Crypto Osh", logo: { "@type": "ImageObject", url: `${site.url}${photos.poster}` } },
        isBasedOn: item.sources.map((s) => s.url),
        keywords: item.tags.join(", "),
        ...(isGuide ? { about: { "@type": "Place", name: "Uzbekistan" } } : {}),
      },
      ...(faq.length
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}#faq`,
              inLanguage: locale === "uz" ? "uz-Latn" : locale,
              mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ]
        : []),
    ],
  };

  return (
    <>
      <article className="section article">
        <div className="container narrow">
          <p className="crumbs">
            <Link href={`/${locale}/news`}>← {n.back}</Link>
          </p>
          <p className="news-meta">
            <time dateTime={item.date}>{newsDate(item.date, locale)}</time>
            {item.updated && newsDate(item.updated, locale) !== newsDate(item.date, locale) && (
              <>
                {" · "}
                {pricesText[locale].updated}{" "}
                <time dateTime={item.updated}>{newsDate(item.updated, locale)}</time>
              </>
            )}
          </p>
          <h1 className="article-title">{t.title}</h1>
          <p className="lead">{t.summary}</p>
          {t.body.map((p, i) =>
            // A paragraph starting with "## " is a subheading, for long explainers.
            p.startsWith("## ") ? (
              <h2 key={i} className="article-h2">
                {p.slice(3)}
              </h2>
            ) : (
              <p key={i}>{linkPages(p, locale)}</p>
            ),
          )}
          {t.faq && t.faq.length > 0 && (
            <>
              <h2 className="faq-title">{pricesText[locale].faqTitle}</h2>
              <div className="faq">
                {t.faq.map((f) => (
                  <details key={f.q}>
                    <summary>{f.q}</summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            </>
          )}
          {/usdt/i.test([t.title, t.summary, ...t.body].join(" ")) && <UsdtRateBox locale={locale} />}
          <aside className="take">
            <Art name="choynak" className="take-art" />
            <h2>{n.take}</h2>
            <p>{t.take}</p>
          </aside>
          <ArticleShare
            url={`${site.url}/${locale}/news/${slug}`}
            title={t.title}
            summary={t.summary}
            date={newsDate(item.date, locale)}
            labels={{
              share: n.share,
              telegram: n.shareTelegram,
              stories: n.shareStories,
              copy: n.shareCopy,
              copied: n.shareCopied,
              storyKicker: n.storyKicker,
              storyCta: n.storyCta,
            }}
            story={storyText[locale]}
          />
          {item.sources.length > 0 && (
            <p className="news-sources">
              {n.sources}:{" "}
              {item.sources.map((s, i) => (
                <span key={s.url}>
                  {i > 0 && ", "}
                  <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">
                    {s.name}
                  </a>
                </span>
              ))}
            </p>
          )}
          {item.tags.length > 0 && (
            <ul className="tag-list">
              {item.tags.map((tag) => (
                <li key={tag} className="chip">
                  #{tag}
                </li>
              ))}
            </ul>
          )}
          <ChannelCta locale={locale} />
          <Guides locale={locale} skip={slug} />
          <div className="btn-row">
            <Link className="btn btn-ghost" href={`/${locale}/kurs`}>
              {n.pricesNav} BTC / USDT
            </Link>
          </div>
          <p className="legal news-legal">{n.disclaimer}</p>
        </div>
      </article>
      {more.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <h2>{n.latest}</h2>
            <NewsList items={more} locale={locale} />
          </div>
        </section>
      )}
      <script
        type="application/ld+json"
        // Built from our own reviewed article files.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
