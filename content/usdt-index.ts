// Texts of the weekly USDT/UZS index page (/kurs/usdt/indeks), numbers in lib/usdt-index.ts.
import type { Locale } from "@/lib/i18n";

type T = {
  metaTitle: string;
  metaDescription: (buy: string, sell: string, week: string) => string;
  crumb: string;
  h1: string;
  answer: (week: string, buy: string, sell: string) => string;
  change: (buy: string, sell: string) => string;
  partial: (week: string, n: number, buy: string, sell: string) => string;
  chartTitle: string;
  buy: string;
  sell: string;
  weeksTitle: string;
  week: string;
  vsPrev: string;
  spread: string;
  providersTitle: (week: string) => string;
  provider: string;
  bestBuy: (name: string, som: string) => string;
  bestSell: (name: string, som: string) => string;
  methodTitle: string;
  method: string[];
  pressTitle: string;
  press: string;
  quote: (week: string, buy: string, change: string, sell: string, url: string) => string;
  currency: string;
  back: string;
  legal: string;
};

export const usdtIndexText: Record<Locale, T> = {
  uz: {
    metaTitle: "USDT kursi indeksi: haftalik o'rtacha narx so'mda",
    metaDescription: (buy, sell, week) => `${week}: litsenziyali provayderlarda 1 USDT o'rtacha ${buy} so'mga sotildi va ${sell} so'mga sotib olindi. Har hafta yangilanadigan USDT/UZS indeksi.`,
    crumb: "Indeks",
    h1: "USDT/UZS haftalik indeksi",
    answer: (week, buy, sell) => `${week}: 1 USDT o'rtacha ${buy} so'm (sotib olish) va ${sell} so'm (sotish)`,
    change: (buy, sell) => `Oldingi haftaga nisbatan: sotib olish ${buy}, sotish ${sell}.`,
    partial: (week, n, buy, sell) => `Joriy hafta (${week}, ${n} kun): sotib olish ${buy}, sotish ${sell} so'm.`,
    chartTitle: "Kunlik kurs, so'm",
    buy: "Sotib olish",
    sell: "Sotish",
    weeksTitle: "Haftalar bo'yicha",
    week: "Hafta",
    vsPrev: "o'zgarish",
    spread: "Farq",
    providersTitle: (week) => `Provayderlar: ${week} o'rtachasi`,
    provider: "Provayder",
    bestBuy: (name, som) => `Eng arzon sotib olish: ${name}, o'rtacha ${som} so'm.`,
    bestSell: (name, som) => `Sotishda eng ko'p to'lagan: ${name}, o'rtacha ${som} so'm.`,
    methodTitle: "Indeks qanday hisoblanadi",
    method: [
      "Har kuni ertalab NAPP litsenziyasiga ega provayderlarning (Voluto, Asterium, tcrypto, Unexpay va boshqalar) rasmiy sayti yoki ilovasidan 1 USDT sotib olish va sotish kursi olinadi.",
      "Kunlik kurs: provayderlar kurslarining medianasi, shuning uchun bitta g'alati kurs indeksni siljitmaydi. Haftalik kurs: hafta kunlarining o'rtachasi (dushanbadan yakshanbagacha, Toshkent vaqti).",
      "Kurs tekshirilmagan kun hisobga olinmaydi, taxmin qilinmaydi. Ma'lumotlar 2026-yil 14-oktabrdan beri yig'ilmoqda.",
    ],
    pressTitle: "OAV va blogerlar uchun",
    press: "Indeksni manbaga havola bilan erkin iqtibos keltirishingiz mumkin. Tayyor matn:",
    quote: (week, buy, change, sell, url) => `Crypto Osh USDT/UZS indeksiga ko'ra, ${week} haftasida O'zbekistondagi litsenziyali provayderlarda 1 USDT o'rtacha ${buy} so'mga sotilgan (${change} oldingi haftaga nisbatan), sotish kursi ${sell} so'm. Manba: ${url}`,
    currency: "so'm",
    back: "Bugungi USDT kursi va barcha provayderlar",
    legal: "Ma'lumot uchun, investitsiya tavsiyasi emas.",
  },
  ru: {
    metaTitle: "Индекс курса USDT в сумах: средняя цена за неделю",
    metaDescription: (buy, sell, week) => `${week}: у лицензированных провайдеров 1 USDT в среднем продавали за ${buy} сум и покупали за ${sell} сум. Еженедельный индекс USDT/UZS.`,
    crumb: "Индекс",
    h1: "Еженедельный индекс USDT/UZS",
    answer: (week, buy, sell) => `${week}: 1 USDT в среднем ${buy} сум (покупка) и ${sell} сум (продажа)`,
    change: (buy, sell) => `К прошлой неделе: покупка ${buy}, продажа ${sell}.`,
    partial: (week, n, buy, sell) => `Текущая неделя (${week}, ${n} дн.): покупка ${buy}, продажа ${sell} сум.`,
    chartTitle: "Курс по дням, сум",
    buy: "Покупка",
    sell: "Продажа",
    weeksTitle: "По неделям",
    week: "Неделя",
    vsPrev: "изм.",
    spread: "Разница",
    providersTitle: (week) => `Провайдеры: среднее за ${week}`,
    provider: "Провайдер",
    bestBuy: (name, som) => `Дешевле всего купить: ${name}, в среднем ${som} сум.`,
    bestSell: (name, som) => `Больше всего платил при продаже: ${name}, в среднем ${som} сум.`,
    methodTitle: "Как считается индекс",
    method: [
      "Раз в день, утром, мы берём курс покупки и продажи 1 USDT с официального сайта или приложения каждого провайдера с лицензией НАПП (Voluto, Asterium, tcrypto, Unexpay и другие).",
      "Курс дня: медиана по провайдерам, поэтому один странный курс не сдвигает индекс. Курс недели: среднее по дням недели (с понедельника по воскресенье, по Ташкенту).",
      "День без проверенного курса не учитывается и не додумывается. Данные собираются с 14 октября 2026 года.",
    ],
    pressTitle: "Для СМИ и блогеров",
    press: "Индекс можно свободно цитировать со ссылкой на источник. Готовый текст:",
    quote: (week, buy, change, sell, url) => `По индексу USDT/UZS Crypto Osh, за неделю ${week} у лицензированных провайдеров Узбекистана 1 USDT в среднем стоил ${buy} сум (${change} к прошлой неделе), курс продажи ${sell} сум. Источник: ${url}`,
    currency: "сум",
    back: "Курс USDT сегодня и все провайдеры",
    legal: "Информация для справки, не инвестиционная рекомендация.",
  },
  en: {
    metaTitle: "USDT to UZS index: weekly average price in som",
    metaDescription: (buy, sell, week) => `${week}: licensed providers in Uzbekistan sold 1 USDT for ${buy} som on average and bought it for ${sell} som. A weekly USDT/UZS index.`,
    crumb: "Index",
    h1: "Weekly USDT/UZS index",
    answer: (week, buy, sell) => `${week}: 1 USDT averaged ${buy} som (buy) and ${sell} som (sell)`,
    change: (buy, sell) => `Versus the week before: buy ${buy}, sell ${sell}.`,
    partial: (week, n, buy, sell) => `This week so far (${week}, ${n} days): buy ${buy}, sell ${sell} som.`,
    chartTitle: "Daily rate, som",
    buy: "Buy",
    sell: "Sell",
    weeksTitle: "Week by week",
    week: "Week",
    vsPrev: "change",
    spread: "Spread",
    providersTitle: (week) => `Providers: average for ${week}`,
    provider: "Provider",
    bestBuy: (name, som) => `Cheapest to buy: ${name}, ${som} som on average.`,
    bestSell: (name, som) => `Paid the most when selling: ${name}, ${som} som on average.`,
    methodTitle: "How the index is calculated",
    method: [
      "Once a day, in the morning, we take the buy and sell rate for 1 USDT from the official site or app of each provider licensed by NAPP (Voluto, Asterium, tcrypto, Unexpay and others).",
      "The day's rate is the median across providers, so one odd quote does not move the index. The week's rate is the average of its days (Monday to Sunday, Tashkent time).",
      "A day without a verified rate is left out, never guessed. Data has been collected since 14 October 2026.",
    ],
    pressTitle: "For media and bloggers",
    press: "You may quote the index freely with a link to the source. Ready-made text:",
    quote: (week, buy, change, sell, url) => `According to the Crypto Osh USDT/UZS index, in the week of ${week} 1 USDT cost ${buy} som on average at licensed providers in Uzbekistan (${change} on the week before), with a sell rate of ${sell} som. Source: ${url}`,
    currency: "som",
    back: "Today's USDT rate and all providers",
    legal: "For information only, not investment advice.",
  },
};
