// Fact-checks a guide that is already written, the same way the SEO agent
// checks a new one (facts.mts), and prints the problems and a fixed version.
//
// Run: GEMINI_API_KEY=... node scripts/seo/check-guide.mts content/articles/<slug>.json [query]
// Writes nothing; the fixed guide goes to stdout.

import fs from "node:fs";
import path from "node:path";
import { factCheckedGuide, research, verify, type Guide } from "./facts.mts";

const file = process.argv[2];
if (!file) throw new Error("usage: node scripts/seo/check-guide.mts <article.json> [query]");
const a = JSON.parse(fs.readFileSync(file, "utf8")) as Guide & { tags: string[] };
const query = process.argv[3] || a.target_query || a.uz.title;
const guide: Guide = { ...a, target_query: query };

const pack = await research(query);
console.log(`\n== Problems in the guide as written ==`);
const problems = await verify(guide, pack);
console.log(problems.length ? problems.map((p) => `- ${p}`).join("\n") : "none");

const tone = fs.readFileSync(path.join(process.cwd(), "scripts", "news", "tone.md"), "utf8");
console.log(`\n== Rewritten from the fact pack and checked again ==`);
const r = await factCheckedGuide(guide, tone);
console.log(r.log.join("\n"));
if (r.guide) console.log(JSON.stringify({ sources: r.guide.sources, uz: r.guide.uz, ru: r.guide.ru, en: r.guide.en }, null, 2));
