// One page per coin: /[locale]/kurs/<slug>. People search "bitcoin narxi
// so'mda", "1 usdt necha so'm", "ton narxi" far more often than "kripto
// kurslari", so every coin gets its own page with its own title, answer
// and FAQ. Texts here; numbers come live from lib/prices.
import type { Locale } from "@/lib/i18n";

type CoinText = { name: string; about: string };

export type CoinInfo = {
  slug: string;
  ruGen: string; // Russian genitive: "курс биткоина"
  symbol: string; // as in lib/prices-live coins
  // Amounts for the "how much is X coins" table.
  amounts: number[];
  // Search names people use in each language (first one goes into the title).
  names: Record<Locale, string>;
  about: Record<Locale, string>;
};

export const coinPages: CoinInfo[] = [
  {
    slug: "bitcoin",
    ruGen: "биткоина",
    symbol: "BTC",
    amounts: [0.0001, 0.001, 0.01, 0.1, 0.5, 1],
    names: { uz: "Bitcoin", ru: "Биткоин", en: "Bitcoin" },
    about: {
      uz: "Bitcoin (BTC) 2009-yilda Satoshi Nakamoto ishga tushirgan birinchi kriptovalyuta. Jami miqdori 21 million tanga bilan cheklangan, shuning uchun uni ko'pincha «raqamli oltin» deyishadi. Bitcoin'ni butun qismlarga bo'lmay, 0,001 yoki 0,0001 BTC ham sotib olish mumkin.",
      ru: "Биткоин (BTC) — первая криптовалюта, её запустил Сатоши Накамото в 2009 году. Всего может существовать 21 миллион монет, поэтому биткоин часто называют «цифровым золотом». Покупать целую монету не обязательно: можно взять 0,001 или даже 0,0001 BTC.",
      en: "Bitcoin (BTC) is the first cryptocurrency, launched by Satoshi Nakamoto in 2009. Its supply is capped at 21 million coins, which is why it is often called digital gold. You don't need to buy a whole coin: 0.001 or even 0.0001 BTC is fine.",
    },
  },
  {
    slug: "usdt",
    ruGen: "USDT",
    symbol: "USDT",
    amounts: [1, 10, 50, 100, 500, 1000],
    names: { uz: "USDT", ru: "USDT", en: "USDT" },
    about: {
      uz: "USDT (Tether) narxi AQSh dollariga bog'langan stablekoin: 1 USDT taxminan 1 dollar turadi. O'zbekistonda uni xorijdan to'lov olish, frilans ish haqi va jamg'arma uchun ishlatishadi. So'mdagi narxi Markaziy bank dollar kursiga yaqin, lekin litsenziyali provayderlarda sotib olish va sotish kursi biroz farq qiladi.",
      ru: "USDT (Tether) — стейблкоин, привязанный к доллару США: 1 USDT стоит около 1 доллара. В Узбекистане его используют для оплаты из-за границы, зарплат фрилансеров и сбережений. Цена в сумах близка к курсу доллара ЦБ, но у лицензированных провайдеров курс покупки и продажи немного отличается.",
      en: "USDT (Tether) is a stablecoin pegged to the US dollar: 1 USDT is worth about 1 dollar. In Uzbekistan people use it for payments from abroad, freelance income and savings. Its som price is close to the Central Bank dollar rate, but licensed providers buy and sell at slightly different rates.",
    },
  },
  {
    slug: "ethereum",
    ruGen: "эфириума",
    symbol: "ETH",
    amounts: [0.01, 0.05, 0.1, 0.5, 1, 2],
    names: { uz: "Ethereum", ru: "Эфириум", en: "Ethereum" },
    about: {
      uz: "Ethereum (ETH) aqlli shartnomalar (smart-kontrakt) uchun blokcheyn va uning tangasi. Ko'p stablekoinlar, NFT va DeFi ilovalari Ethereum'da ishlaydi, tarmoqdagi komissiyalar ETH'da to'lanadi. Kapitalizatsiya bo'yicha Bitcoin'dan keyin ikkinchi o'rinda.",
      ru: "Эфириум (ETH) — блокчейн для смарт-контрактов и его монета. На Ethereum работают многие стейблкоины, NFT и DeFi-приложения, а комиссии в сети платят в ETH. По капитализации второй после биткоина.",
      en: "Ethereum (ETH) is a smart-contract blockchain and its coin. Many stablecoins, NFTs and DeFi apps run on Ethereum, and network fees are paid in ETH. It is the second largest cryptocurrency by market value after bitcoin.",
    },
  },
  {
    slug: "ton",
    ruGen: "TON (Тонкоина)",
    symbol: "TON",
    amounts: [1, 5, 10, 50, 100, 500],
    names: { uz: "TON (Toncoin)", ru: "TON (Тонкоин)", en: "TON (Toncoin)" },
    about: {
      uz: "Toncoin (TON) Telegram bilan bog'liq The Open Network blokcheynining tangasi. Telegram ichidagi Wallet, mini-ilovalar va o'yinlarda (Notcoin, Hamster va boshqalar) aynan TON ishlatiladi, shuning uchun O'zbekistonda eng ko'p qidiriladigan tangalardan biri.",
      ru: "Toncoin (TON) — монета блокчейна The Open Network, связанного с Telegram. Её используют в кошельке Wallet внутри Telegram, мини-приложениях и играх (Notcoin, Hamster и других), поэтому в Узбекистане это одна из самых искомых монет.",
      en: "Toncoin (TON) is the coin of The Open Network, the blockchain linked to Telegram. It is used in Telegram's Wallet, mini apps and games such as Notcoin and Hamster, which makes it one of the most searched coins in Uzbekistan.",
    },
  },
  {
    slug: "bnb",
    ruGen: "BNB",
    symbol: "BNB",
    amounts: [0.01, 0.1, 0.5, 1, 2, 5],
    names: { uz: "BNB", ru: "BNB", en: "BNB" },
    about: {
      uz: "BNB Binance birjasi yaratgan BNB Chain blokcheynining tangasi. Tarmoqdagi komissiyalar BNB'da to'lanadi.",
      ru: "BNB — монета блокчейна BNB Chain, созданного биржей Binance. Комиссии в этой сети платят в BNB.",
      en: "BNB is the coin of BNB Chain, the blockchain created by the Binance exchange. Fees on that network are paid in BNB.",
    },
  },
  {
    slug: "solana",
    ruGen: "Соланы",
    symbol: "SOL",
    amounts: [0.1, 0.5, 1, 5, 10, 50],
    names: { uz: "Solana", ru: "Солана", en: "Solana" },
    about: {
      uz: "Solana (SOL) tez va arzon o'tkazmalar uchun yaratilgan blokcheyn. Memkoinlar, NFT va to'lov ilovalari ko'p, komissiya odatda bir tiyindan ham kam.",
      ru: "Солана (SOL) — блокчейн для быстрых и дешёвых переводов. На нём много мемкоинов, NFT и платёжных приложений, комиссия обычно меньше цента.",
      en: "Solana (SOL) is a blockchain built for fast, cheap transfers. It hosts many memecoins, NFTs and payment apps, and a fee is usually under a cent.",
    },
  },
  {
    slug: "xrp",
    ruGen: "XRP",
    symbol: "XRP",
    amounts: [1, 10, 50, 100, 500, 1000],
    names: { uz: "XRP", ru: "XRP (Рипл)", en: "XRP" },
    about: {
      uz: "XRP Ripple kompaniyasi bilan bog'liq XRP Ledger tarmog'ining tangasi. Asosan banklar va to'lov kompaniyalari o'rtasida xalqaro pul o'tkazmalari uchun ishlab chiqilgan.",
      ru: "XRP — монета сети XRP Ledger, связанной с компанией Ripple. Её создавали в первую очередь для международных переводов между банками и платёжными компаниями.",
      en: "XRP is the coin of the XRP Ledger, the network linked to Ripple. It was built mainly for cross-border payments between banks and payment companies.",
    },
  },
  {
    slug: "tron",
    ruGen: "TRON (TRX)",
    symbol: "TRX",
    amounts: [10, 100, 500, 1000, 5000, 10000],
    names: { uz: "TRON (TRX)", ru: "TRON (TRX)", en: "TRON (TRX)" },
    about: {
      uz: "TRX TRON blokcheynining tangasi. O'zbekistonda USDT ko'pincha aynan TRON tarmog'ida (TRC-20) yuboriladi va o'tkazma uchun hamyonda ozgina TRX bo'lishi kerak bo'ladi.",
      ru: "TRX — монета блокчейна TRON. В Узбекистане USDT чаще всего переводят именно в сети TRON (TRC-20), и для перевода на кошельке нужно немного TRX на комиссию.",
      en: "TRX is the coin of the TRON blockchain. In Uzbekistan USDT is most often sent on TRON (TRC-20), and a wallet needs a little TRX to pay the fee.",
    },
  },
  {
    slug: "dogecoin",
    ruGen: "Догикоина",
    symbol: "DOGE",
    amounts: [10, 100, 500, 1000, 5000, 10000],
    names: { uz: "Dogecoin", ru: "Догикоин", en: "Dogecoin" },
    about: {
      uz: "Dogecoin (DOGE) 2013-yilda hazil sifatida yaratilgan memkoin, logotipida Shiba Inu iti. Narxi ijtimoiy tarmoqlardagi shov-shuvga, ayniqsa Ilon Maskning postlariga qattiq bog'liq.",
      ru: "Догикоин (DOGE) — мемкоин, созданный в 2013 году как шутка, на логотипе собака породы сиба-ину. Цена сильно зависит от шума в соцсетях, особенно от постов Илона Маска.",
      en: "Dogecoin (DOGE) is a memecoin started as a joke in 2013, with a Shiba Inu dog as its logo. Its price swings with social media hype, notably Elon Musk's posts.",
    },
  },
  {
    slug: "usdc",
    ruGen: "USDC",
    symbol: "USDC",
    amounts: [1, 10, 50, 100, 500, 1000],
    names: { uz: "USDC", ru: "USDC", en: "USDC" },
    about: {
      uz: "USDC Circle kompaniyasi chiqargan, AQSh dollariga bog'langan stablekoin: 1 USDC taxminan 1 dollar. Zaxiralari bo'yicha hisobotlarni muntazam e'lon qiladi.",
      ru: "USDC — стейблкоин компании Circle, привязанный к доллару США: 1 USDC стоит около 1 доллара. Circle регулярно публикует отчёты о резервах.",
      en: "USDC is a US-dollar stablecoin issued by Circle: 1 USDC is worth about 1 dollar. Circle publishes regular reports on its reserves.",
    },
  },
];

export const coinBySlug = (slug: string) => coinPages.find((c) => c.slug === slug);
export const coinBySymbol = (symbol: string) => coinPages.find((c) => c.symbol === symbol);

// Page texts. {name} = coin name, {sym} = ticker, {price} = price in som.
export const coinText: Record<Locale, {
  metaTitle: (name: string, sym: string) => string;
  metaDescription: (name: string, sym: string, price: string) => string;
  h1: (name: string) => string;
  answer: (sym: string, price: string, usd: string) => string;
  kicker: string;
  currency: string;
  updated: string;
  cbu: string;
  change: string;
  table: (sym: string) => string;
  reverse: (sym: string) => string;
  colCoin: string;
  colUzs: string;
  colSom: string;
  aboutTitle: (name: string) => string;
  buyTitle: string;
  buyText: string;
  buyLink: string;
  allCoins: string;
  faqTitle: string;
  faq: (name: string, sym: string, price: string, usd: string, change: string) => { q: string; a: string }[];
  source: string;
  breadcrumb: string;
}> = {
  uz: {
    metaTitle: (name, sym) => `${name} narxi so'mda bugun: 1 ${sym} necha so'm`,
    metaDescription: (name, sym, price) => `1 ${sym} hozir ${price} so'm. ${name} kursi so'mda va dollarda har 10 daqiqada yangilanadi, kalkulyator va O'zbekistonda qonuniy sotib olish yo'li.`,
    h1: (name) => `${name} narxi so'mda`,
    answer: (sym, price, usd) => `1 ${sym} = ${price} so'm ($${usd})`,
    kicker: "Kripto kursi",
    currency: "so'm",
    updated: "Yangilangan",
    cbu: "Markaziy bank kursi: 1 $ =",
    change: "24 soatda",
    table: (sym) => `${sym} necha so'm`,
    reverse: (sym) => `So'mga qancha ${sym} beriladi`,
    colCoin: "Miqdor",
    colUzs: "So'mda",
    colSom: "So'm",
    aboutTitle: (name) => `${name} nima`,
    buyTitle: "O'zbekistonda qayerdan sotib olish mumkin",
    buyText: "Qonun bo'yicha kriptovalyutani faqat NAPP litsenziyasiga ega kripto-birjalar va kripto-do'konlar orqali sotib olish va sotish mumkin. Telegram'dagi «qo'ldan» savdo va xorijiy birjalarning P2P bo'limi jarimaga olib keladi.",
    buyLink: "Litsenziyali provayderlarning USDT kursi",
    allCoins: "Boshqa kriptovalyutalar narxi",
    faqTitle: "Ko'p beriladigan savollar",
    faq: (name, sym, price, usd, change) => [
      { q: `1 ${sym} necha so'm?`, a: `Hozir 1 ${sym} taxminan ${price} so'm yoki $${usd} turadi${change ? `, 24 soatda ${change}` : ""}. Narx dollar narxi va O'zbekiston Markaziy banki kursidan hisoblanadi.` },
      { q: `${name} narxi qanchalik tez-tez yangilanadi?`, a: "Bu sahifada narx har 10 daqiqada yangilanadi. Birjalarda narx har soniyada o'zgaradi, shuning uchun litsenziyali provayderdagi yakuniy summa biroz farq qilishi mumkin." },
      { q: `O'zbekistonda ${name} sotib olish qonuniymi?`, a: "Ha, agar NAPP litsenziyasiga ega provayder (kripto-birja yoki kripto-do'kon) orqali sotib olsangiz. Litsenziyasiz platformalar va qo'ldan savdo qonunga zid." },
    ],
    source: "Manba: CoinGecko va Binance (dollar narxi), O'zbekiston Markaziy banki (dollar kursi). Ma'lumot uchun, investitsiya tavsiyasi emas.",
    breadcrumb: "Kripto kursi",
  },
  ru: {
    metaTitle: (name, sym) => `Курс ${name} в сумах сегодня: 1 ${sym} в сумах`,
    metaDescription: (name, sym, price) => `1 ${sym} сейчас стоит ${price} сум. Курс в сумах и долларах обновляется каждые 10 минут, калькулятор и как законно купить в Узбекистане.`,
    h1: (name) => `Курс ${name} в сумах`,
    answer: (sym, price, usd) => `1 ${sym} = ${price} сум ($${usd})`,
    kicker: "Курс криптовалюты",
    currency: "сум",
    updated: "Обновлено",
    cbu: "Курс ЦБ: 1 $ =",
    change: "за 24 часа",
    table: (sym) => `Сколько стоит ${sym} в сумах`,
    reverse: (sym) => `Сколько ${sym} можно купить на сумы`,
    colCoin: "Количество",
    colUzs: "В сумах",
    colSom: "Сумы",
    aboutTitle: (name) => `Что такое ${name}`,
    buyTitle: "Где купить в Узбекистане",
    buyText: "По закону криптовалюту можно покупать и продавать только через криптобиржи и криптомагазины с лицензией НАПП. Сделки «с рук» в Telegram и P2P на иностранных биржах грозят штрафом.",
    buyLink: "Курс USDT у лицензированных провайдеров",
    allCoins: "Курсы других криптовалют",
    faqTitle: "Частые вопросы",
    faq: (name, sym, price, usd, change) => [
      { q: `Сколько стоит 1 ${sym} в сумах?`, a: `Сейчас 1 ${sym} стоит примерно ${price} сум или $${usd}${change ? `, за 24 часа ${change}` : ""}. Цена считается по долларовой цене и курсу ЦБ Узбекистана.` },
      { q: `Как часто обновляется курс ${name}?`, a: "На этой странице каждые 10 минут. На биржах цена меняется каждую секунду, поэтому итоговая сумма у лицензированного провайдера может немного отличаться." },
      { q: `Законно ли покупать ${sym} в Узбекистане?`, a: "Да, если покупать через провайдера с лицензией НАПП (криптобиржу или криптомагазин). Нелицензированные платформы и сделки «с рук» запрещены." },
    ],
    source: "Источник: CoinGecko и Binance (цена в долларах), ЦБ Узбекистана (курс доллара). Для информации, не инвестиционный совет.",
    breadcrumb: "Курс крипты",
  },
  en: {
    metaTitle: (name, sym) => `${name} price in UZS today: 1 ${sym} to som`,
    metaDescription: (name, sym, price) => `1 ${sym} is ${price} UZS right now. ${name} price in Uzbek som and dollars, updated every 10 minutes, with a calculator and how to buy legally in Uzbekistan.`,
    h1: (name) => `${name} price in Uzbek som`,
    answer: (sym, price, usd) => `1 ${sym} = ${price} UZS ($${usd})`,
    kicker: "Crypto rate",
    currency: "UZS",
    updated: "Updated",
    cbu: "Central Bank rate: $1 =",
    change: "in 24h",
    table: (sym) => `${sym} to UZS`,
    reverse: (sym) => `How much ${sym} you get for som`,
    colCoin: "Amount",
    colUzs: "In UZS",
    colSom: "UZS",
    aboutTitle: (name) => `What is ${name}`,
    buyTitle: "Where to buy in Uzbekistan",
    buyText: "By law, crypto can be bought and sold only through exchanges and crypto shops licensed by NAPP. Hand-to-hand deals on Telegram and P2P on foreign exchanges carry fines.",
    buyLink: "USDT rates at licensed providers",
    allCoins: "Other crypto prices",
    faqTitle: "FAQ",
    faq: (name, sym, price, usd, change) => [
      { q: `How much is 1 ${sym} in Uzbek som?`, a: `1 ${sym} is about ${price} UZS or $${usd} right now${change ? `, ${change} in 24 hours` : ""}. The price is the dollar price times the Central Bank of Uzbekistan rate.` },
      { q: `How often is the ${name} price updated?`, a: "Every 10 minutes on this page. Exchange prices move every second, so the final amount at a licensed provider can differ slightly." },
      { q: `Is it legal to buy ${name} in Uzbekistan?`, a: "Yes, through a provider licensed by NAPP (a crypto exchange or crypto shop). Unlicensed platforms and hand-to-hand deals are banned." },
    ],
    source: "Source: CoinGecko and Binance (dollar price), Central Bank of Uzbekistan (dollar rate). For information only, not investment advice.",
    breadcrumb: "Crypto prices",
  },
};
