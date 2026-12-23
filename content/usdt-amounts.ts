// "100 usdt necha so'm", "1000 usdt в сумах": one page per common amount,
// with what each licensed provider would charge or pay for it today.
import type { Locale } from "@/lib/i18n";

export const usdtAmounts = [10, 20, 50, 100, 200, 300, 500, 1000, 2000, 5000, 10000];

export const usdtAmountText: Record<
  Locale,
  {
    metaTitle: (n: string) => string;
    metaDescription: (n: string, som: string) => string;
    h1: (n: string) => string;
    answer: (n: string, som: string) => string;
    cbuNote: (rate: string) => string;
    tableTitle: (n: string) => string;
    provider: string;
    youPay: string;
    youGet: string;
    noRates: string;
    bestBuy: (name: string, som: string) => string;
    bestSell: (name: string, som: string) => string;
    other: string;
    back: string;
    currency: string;
    faq: (n: string, som: string, buy: string | null, sell: string | null) => { q: string; a: string }[];
    faqTitle: string;
    legal: string;
  }
> = {
  uz: {
    metaTitle: (n) => `${n} USDT necha so'm bugun`,
    metaDescription: (n, som) => `${n} USDT hozir taxminan ${som} so'm. Litsenziyali provayderlarda ${n} USDT sotib olish va sotish narxi bir jadvalda, har kuni yangilanadi.`,
    h1: (n) => `${n} USDT necha so'm`,
    answer: (n, som) => `${n} USDT ≈ ${som} so'm`,
    cbuNote: (rate) => `Markaziy bank dollar kursi bo'yicha (1 $ = ${rate} so'm). Provayderlarda narx biroz farq qiladi, pastdagi jadvalga qarang.`,
    tableTitle: (n) => `Litsenziyali provayderlarda ${n} USDT`,
    provider: "Provayder",
    youPay: "Sotib olish: to'laysiz",
    youGet: "Sotish: olasiz",
    noRates: "Bugungi kurslar hali tekshirilmagan, kurs sahifasiga qarang.",
    bestBuy: (name, som) => `Eng arzon sotib olish: ${name}, ${som} so'm.`,
    bestSell: (name, som) => `Sotishda eng ko'p: ${name}, ${som} so'm.`,
    other: "Boshqa summalar",
    back: "USDT kursi va barcha provayderlar",
    currency: "so'm",
    faqTitle: "Ko'p beriladigan savollar",
    faq: (n, som, buy, sell) => [
      { q: `${n} USDT necha so'm?`, a: `Markaziy bank kursi bo'yicha taxminan ${som} so'm.${buy ? ` Litsenziyali provayderda sotib olish eng arzon ${buy} so'm.` : ""}${sell ? ` Sotganda eng ko'pi bilan ${sell} so'm olasiz.` : ""}` },
      { q: `${n} USDT'ni qayerda sotib olish mumkin?`, a: "Faqat NAPP litsenziyasiga ega kripto-birja yoki kripto-do'konda. Telegram'dagi qo'ldan savdo va xorijiy birjalar P2P bo'limi jarimaga olib keladi." },
      { q: "Nega sotib olish va sotish narxi har xil?", a: "Provayder sotib olish va sotish kursi o'rtasidagi farqdan daromad oladi, ayrimlari komissiya ham oladi. Shuning uchun summani hisoblashda ikkala kursga ham qarang." },
    ],
    legal: "Kurslar har bir provayderning saytidan kuniga bir marta, ertalab tekshiriladi. Ma'lumot uchun, investitsiya tavsiyasi emas.",
  },
  ru: {
    metaTitle: (n) => `${n} USDT в сумах сегодня: сколько стоит`,
    metaDescription: (n, som) => `${n} USDT сейчас стоят около ${som} сум. Цена покупки и продажи ${n} USDT у лицензированных провайдеров в одной таблице, обновляется каждый день.`,
    h1: (n) => `Сколько стоит ${n} USDT в сумах`,
    answer: (n, som) => `${n} USDT ≈ ${som} сум`,
    cbuNote: (rate) => `По курсу доллара ЦБ (1 $ = ${rate} сум). У провайдеров цена немного отличается, смотрите таблицу ниже.`,
    tableTitle: (n) => `${n} USDT у лицензированных провайдеров`,
    provider: "Провайдер",
    youPay: "Купить: заплатите",
    youGet: "Продать: получите",
    noRates: "Сегодняшние курсы ещё не проверены, смотрите страницу курса.",
    bestBuy: (name, som) => `Дешевле всего купить: ${name}, ${som} сум.`,
    bestSell: (name, som) => `Больше всего при продаже: ${name}, ${som} сум.`,
    other: "Другие суммы",
    back: "Курс USDT и все провайдеры",
    currency: "сум",
    faqTitle: "Частые вопросы",
    faq: (n, som, buy, sell) => [
      { q: `Сколько стоит ${n} USDT в сумах?`, a: `По курсу ЦБ около ${som} сум.${buy ? ` Купить у лицензированного провайдера можно от ${buy} сум.` : ""}${sell ? ` При продаже получите до ${sell} сум.` : ""}` },
      { q: `Где купить ${n} USDT в Узбекистане?`, a: "Только на криптобирже или в криптомагазине с лицензией НАПП. Сделки «с рук» в Telegram и P2P на иностранных биржах грозят штрафом." },
      { q: "Почему цена покупки и продажи разная?", a: "Провайдер зарабатывает на разнице между курсом покупки и продажи, некоторые берут ещё и комиссию. Поэтому смотрите оба курса." },
    ],
    legal: "Курсы проверяются на сайте каждого провайдера раз в день, утром. Для информации, не инвестиционный совет.",
  },
  en: {
    metaTitle: (n) => `${n} USDT to UZS today: price in som`,
    metaDescription: (n, som) => `${n} USDT is about ${som} UZS right now. What licensed providers in Uzbekistan charge and pay for ${n} USDT, in one table updated daily.`,
    h1: (n) => `${n} USDT in Uzbek som`,
    answer: (n, som) => `${n} USDT ≈ ${som} UZS`,
    cbuNote: (rate) => `At the Central Bank dollar rate ($1 = ${rate} UZS). Providers differ slightly, see the table below.`,
    tableTitle: (n) => `${n} USDT at licensed providers`,
    provider: "Provider",
    youPay: "Buy: you pay",
    youGet: "Sell: you get",
    noRates: "Today's rates are not checked yet, see the rates page.",
    bestBuy: (name, som) => `Cheapest to buy: ${name}, ${som} UZS.`,
    bestSell: (name, som) => `Most when selling: ${name}, ${som} UZS.`,
    other: "Other amounts",
    back: "USDT rates and all providers",
    currency: "UZS",
    faqTitle: "FAQ",
    faq: (n, som, buy, sell) => [
      { q: `How much is ${n} USDT in Uzbek som?`, a: `About ${som} UZS at the Central Bank rate.${buy ? ` Licensed providers sell it from ${buy} UZS.` : ""}${sell ? ` Selling gets you up to ${sell} UZS.` : ""}` },
      { q: `Where can I buy ${n} USDT in Uzbekistan?`, a: "Only at a crypto exchange or crypto shop licensed by NAPP. Hand-to-hand deals on Telegram and P2P on foreign exchanges carry fines." },
      { q: "Why are buy and sell prices different?", a: "Providers earn on the spread between their buy and sell rates, and some add a fee. Check both." },
    ],
    legal: "Rates are checked on each provider's own site once a day, in the morning. For information only, not investment advice.",
  },
};
