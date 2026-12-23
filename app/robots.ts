import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// Plain files, also in a static export (scripts/cloudflare/build.sh).
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/" }], sitemap: `${site.url}/sitemap.xml` };
}
