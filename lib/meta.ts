import type { Metadata } from "next";
import { defaultLocale, getDictionary, htmlLang, isLocale, locales, ogLocale } from "./i18n";
import { seoOverride } from "./seo";
import { photos } from "./site";

type Page = "" | "about" | "videos";

function alternates(locale: string, suffix: string): Metadata["alternates"] {
  return {
    canonical: `/${locale}${suffix}`,
    languages: {
      ...Object.fromEntries(locales.map((l) => [htmlLang[l], `/${l}${suffix}`])),
      "x-default": `/${defaultLocale}${suffix}`,
    },
  };
}

export async function pageMetadata(params: Promise<{ locale: string }>, page: Page): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale);
  const suffix = page ? `/${page}` : "";
  const titles: Record<Page, string | undefined> = {
    "": undefined,
    about: t.nav.about,
    videos: t.videos.title,
  };
  const o = seoOverride(locale, suffix);
  const title = o.title ?? titles[page];
  return {
    ...(title ? { title } : {}),
    ...(o.description ? { description: o.description } : {}),
    ...(o.title || o.description
      ? {
          openGraph: {
            type: "website",
            siteName: "Crypto Osh",
            ...(o.title ? { title: `${o.title} · Crypto Osh` } : {}),
            ...(o.description ? { description: o.description } : {}),
            url: `/${locale}${suffix}`,
            locale: ogLocale[locale],
            images: [{ url: photos.poster, width: 1024, height: 1024 }],
          },
        }
      : {}),
    alternates: alternates(locale, suffix),
  };
}

// Full metadata for a page with its own title, description and share image
// (Open Graph replaces the layout's object, so every field is set here).
export function customPageMetadata({
  locale,
  path,
  title,
  description,
  image = { url: photos.poster, width: 1024, height: 1024 },
  type = "website",
  publishedTime,
}: {
  locale: string;
  path: string;
  title: string;
  description: string;
  image?: { url: string; width: number; height: number; alt?: string };
  type?: "website" | "profile" | "article";
  publishedTime?: string;
}): Metadata {
  if (!isLocale(locale)) return {};
  const o = seoOverride(locale, path);
  title = o.title ?? title;
  description = o.description ?? description;
  return {
    title,
    description,
    alternates: alternates(locale, path),
    openGraph: {
      type,
      siteName: "Crypto Osh",
      title: `${title} · Crypto Osh`,
      description,
      url: `/${locale}${path}`,
      locale: ogLocale[locale],
      images: [image],
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
    },
    twitter: { card: "summary_large_image", title: `${title} · Crypto Osh`, description, images: [image.url] },
  };
}
