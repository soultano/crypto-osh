// After an SEO pull request is merged: asks Yandex and Bing (IndexNow) to
// recrawl the pages whose title, description or text changed, so the new
// versions show up in search in days, not weeks. Google has no such API
// for ordinary pages; it rereads them from the sitemap (lastModified).
//
// Finds the pages from the files the merge changed: content/seo/overrides.json
// (changed keys) and content/articles/*.json (all three languages).
// Env: SITE_URL (default https://www.cryptoosh.uz), BASE (git ref to compare
// with, default HEAD~1).

import { execSync } from "node:child_process";
import fs from "node:fs";

const key = "2dcd79c072e4e0e810f4e56ab40b04b2";
const site = (process.env.SITE_URL || "https://www.cryptoosh.uz").replace(/\/$/, "");
const base = process.env.BASE || "HEAD~1";

function git(cmd: string): string {
  try {
    return execSync(`git ${cmd}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}

function changedPaths(): string[] {
  const files = git(`diff --name-only ${base} HEAD -- content/articles content/seo/overrides.json`).split("\n").filter(Boolean);
  const out = new Set<string>();
  for (const f of files) {
    const m = f.match(/^content\/articles\/([a-z0-9-]+)\.json$/);
    if (m && fs.existsSync(f)) for (const l of ["uz", "ru", "en"]) out.add(`/${l}/news/${m[1]}`);
    if (f === "content/seo/overrides.json") {
      const before = JSON.parse(git(`show ${base}:content/seo/overrides.json`) || "{}") as Record<string, unknown>;
      const now = JSON.parse(fs.readFileSync(f, "utf8")) as Record<string, unknown>;
      for (const k of new Set([...Object.keys(before), ...Object.keys(now)])) {
        if (JSON.stringify(before[k]) !== JSON.stringify(now[k])) out.add(`/${k}`);
      }
    }
  }
  return [...out];
}

async function live(url: string, minutes = 15): Promise<boolean> {
  const until = Date.now() + minutes * 60_000;
  while (Date.now() < until) {
    try {
      if ((await fetch(url)).ok) return true;
    } catch {
      // not yet
    }
    await new Promise((r) => setTimeout(r, 30_000));
  }
  return false;
}

async function main() {
  const paths = changedPaths();
  if (!paths.length) return console.log("IndexNow: nothing changed.");
  // Give Vercel time to deploy: wait until the first page answers, plus a minute.
  if (!(await live(`${site}${paths[0]}`))) return console.log("IndexNow: site not live yet, skipping.");
  await new Promise((r) => setTimeout(r, 60_000));
  const urlList = paths.map((p) => `${site}${p}`).slice(0, 1000);
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${key}.txt`, urlList }),
  });
  console.log(`IndexNow: ${res.status} for ${urlList.length} URLs\n${urlList.join("\n")}`);
}

main().catch((e) => console.log("IndexNow error:", e));
