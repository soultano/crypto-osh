import { llmsTxt } from "@/lib/llms";

// Rebuilt at every deploy, like the sitemap: guides, news and rates are
// read from the content files at build time.
export const dynamic = "force-static";

export function GET() {
  return new Response(llmsTxt(), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
