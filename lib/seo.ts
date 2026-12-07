import overridesFile from "@/content/seo/overrides.json";

// Title and description overrides written by the SEO agent
// (scripts/seo/agent.mts), one entry per page and language, keyed like
// "ru/kurs" or "uz/news/2026-11-03-usdt-qanday-sotib-olinadi" (no leading
// slash; the home page is just "ru"). An override wins over the text in
// content/*.ts and the article files, so the agent can tune what Google
// and Yandex show without touching the page itself. Delete an entry to go
// back to the original. Hand edits are fine too.
export type SeoOverride = { title?: string; description?: string; reason?: string; since?: string };

const overrides = overridesFile as Record<string, SeoOverride>;

function clean(text: string | undefined, max: number): string | undefined {
  const t = text?.replace(/\s+/g, " ").trim();
  return t && t.length <= max ? t : undefined;
}

export function seoOverride(locale: string, path: string): { title?: string; description?: string } {
  const o = overrides[`${locale}${path}`];
  if (!o) return {};
  return { title: clean(o.title, 90), description: clean(o.description, 220) };
}
