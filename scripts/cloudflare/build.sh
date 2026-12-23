#!/usr/bin/env bash
# Static build of cryptoosh.uz for Cloudflare Pages (free plan).
#
# Cloudflare Pages project settings:
#   Build command:          bash scripts/cloudflare/build.sh
#   Build output directory: out
#   Root directory:         (empty)
#   Environment variables:  NODE_VERSION=24, plus the NEXT_PUBLIC_* values
#                           from Vercel; for the bot TELEGRAM_BOT_TOKEN and
#                           TELEGRAM_WEBHOOK_SECRET (as secrets)
#
# Every page is rendered at build time. The prices on / and /kurs are the ones
# fetched during the build; every rates/news/SEO commit rebuilds the site.
# What the Vercel version did on the server is done here instead by:
#   functions/index.ts         "/" picks the language (cookie, then browser)
#   functions/api/telegram.ts  the community bot's webhook
#   _redirects, _headers       copies of redirects() / headers() in next.config.ts
set -euo pipefail
cd "$(dirname "$0")/../.."

# proxy.ts and the API route need a server; on Pages they are functions/.
# The build machine is thrown away afterwards, so moving them is harmless.
mkdir -p .cf-aside
[ -f proxy.ts ] && mv proxy.ts .cf-aside/
[ -d app/api ] && mv app/api .cf-aside/api

STATIC_EXPORT=1 npx next build

cp scripts/cloudflare/_redirects scripts/cloudflare/_headers scripts/cloudflare/_routes.json out/
# Pages serves out/404.html for any unknown address.
[ -f out/404.html ] || cp out/uz/404.html out/404.html 2>/dev/null || true
echo "Static site in out/: $(find out -type f | wc -l) files"
