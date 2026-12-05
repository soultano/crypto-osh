// Starts the "Daily news" GitHub workflow on time.
//
// GitHub's own schedule for this repo runs hours late or not at all (in
// December 2026 the 06:17 Tashkent run started at 14:05 and 18:33), so the
// daily story reached the site and channel in the afternoon. Vercel Cron
// calls this route every morning (vercel.json) and it asks GitHub to start
// the workflow right away. The workflow does nothing if today's story is
// already out, so the GitHub schedule stays as a backup and never doubles it.
//
// Settings (Vercel → Settings → Environment Variables):
//   CRON_SECRET            any random string, 16+ characters; Vercel sends it
//                          as "Authorization: Bearer …" on cron calls
//   GITHUB_DISPATCH_TOKEN  fine-grained GitHub token for soultano/crypto-osh
//                          with "Actions: Read and write" permission only

export const dynamic = "force-dynamic";

const REPO = "soultano/crypto-osh";
const WORKFLOW = "daily-news.yml";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET || "";
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }
  const token = process.env.GITHUB_DISPATCH_TOKEN || "";
  if (!token) return new Response("GITHUB_DISPATCH_TOKEN is not set", { status: 500 });

  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "crypto-osh-cron",
    },
    body: JSON.stringify({ ref: "main" }),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error(`dispatch failed: ${res.status} ${text.slice(0, 300)}`);
    return new Response(`GitHub answered ${res.status}`, { status: 502 });
  }
  return Response.json({ ok: true, started: WORKFLOW });
}
