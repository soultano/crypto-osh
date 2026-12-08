"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";

// Links from the Telegram channel and from search point at /uz, so a reader
// whose phone is set to Russian lands on the Uzbek page and often leaves in
// seconds. When the browser's own language order puts Russian before Uzbek
// (or the other way round on a /ru page), a slim bar offers the same page in
// that language. Shown only if no language was ever picked on the site, and
// closed for good with ×. English is never suggested: many Uzbek phones are
// simply set to English.

type Pair = "uz" | "ru";
const text: Record<Pair, { q: string; go: string; close: string }> = {
  ru: { q: "Эта страница есть на русском", go: "Открыть на русском", close: "Закрыть" },
  uz: { q: "Bu sahifa o'zbek tilida ham bor", go: "O'zbekcha ochish", close: "Yopish" },
};

const DISMISS = "lang-hint-off";

function preferred(): Pair | null {
  for (const raw of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const l = (raw || "").toLowerCase();
    if (l.startsWith("ru")) return "ru";
    if (l.startsWith("uz")) return "uz";
  }
  return null;
}

function track(action: string, to: string) {
  try {
    window.gtag?.("event", "lang_hint", { action, to, page_path: location.pathname });
  } catch {}
}

export function LangHint({ locale }: { locale: Locale }) {
  const pathname = usePathname() || `/${locale}`;
  const [to, setTo] = useState<Pair | null>(null);

  useEffect(() => {
    if (locale === "en") return;
    if (/(?:^|;\s*)lang=/.test(document.cookie)) return;
    try {
      if (localStorage.getItem(DISMISS)) return;
    } catch {}
    const want = preferred();
    if (want && want !== locale) {
      setTo(want);
      track("shown", want);
    }
  }, [locale]);

  if (!to) return null;
  const t = text[to];
  const rest = pathname.split("/").slice(2).join("/");
  const href = `/${to}${rest ? `/${rest}` : ""}`;

  const close = () => {
    try {
      localStorage.setItem(DISMISS, "1");
    } catch {}
    track("dismiss", to);
    setTo(null);
  };

  return (
    <div className="lang-hint" lang={to === "uz" ? "uz-Latn" : "ru"} role="region" aria-label={t.q}>
      <div className="container lang-hint-inner">
        <span className="lang-hint-text">{t.q}</span>
        <Link
          className="lang-hint-go"
          href={href}
          hrefLang={to}
          onClick={() => {
            document.cookie = `lang=${to}; path=/; max-age=31536000; samesite=lax`;
            track("accept", to);
            setTo(null);
          }}
        >
          {t.go} →
        </Link>
        <button type="button" className="lang-hint-x" aria-label={t.close} onClick={close}>
          ×
        </button>
      </div>
    </div>
  );
}
