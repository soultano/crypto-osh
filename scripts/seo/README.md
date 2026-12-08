# SEO-агент

Каждый день в 08:23 по Ташкенту GitHub Actions (`.github/workflows/seo-agent.yml`) запускает `scripts/seo/agent.mts`:

1. **Данные.** Search Console (запросы, страницы, клики, позиции: последние 28 дней и 28 до них), Google Analytics 4 (на какие страницы приходят люди, из какого канала, остаются ли и что читают дальше), проверка каждой страницы из sitemap (статус, редиректы, title, description, canonical, h1, объём текста), подсказки Google и Яндекса по нашим темам (`seeds.json`: что люди вводят прямо сейчас).
2. **Анализ.** Claude смотрит на всё это, через веб-поиск открывает топ выдачи по 2–4 самым перспективным запросам и ищет, чем похожи страницы в топе.
3. **Правки.** Новые title/description для страниц, которые показываются, но в них не кликают (`content/seo/overrides.json`, перекрывают тексты страниц, удалить запись = вернуть как было), и обычно одна новая статья-гайд на трёх языках под запрос, на который у нас нет страницы (`content/articles`, тег `qollanma`, ссылка на неё появляется под каждой новостью). Свои старые правки, которые за 14+ дней не дали кликов, агент откатывает.
4. **Коммит прямо в `main`** (по просьбе владельца; переменная `SEO_AUTOMERGE=false` вернёт режим pull request). Vercel пересобирает сайт, агент сразу просит Яндекс и Bing через IndexNow переобойти изменённые страницы. Отчёт за день: в логе запуска и в `content/seo/reports/`.
5. `content/seo/history.json`: что и когда менялось и какие были цифры, чтобы на следующих запусках видеть, сработало ли.

Запустить руками: **Actions → SEO agent → Run workflow**. Стоимость: примерно 0,5–1,5 $ за запуск (Claude Opus 5.5 с веб-поиском), меньше с `SEO_EFFORT=medium`.

## Доступ к Search Console и GA4 (уже настроен)

Ключей нет. Запуск в GitHub Actions входит в Google через Workload Identity Federation: проект Google Cloud `crypto-osh-seo`, пул `github`, провайдер `github`, пускает только репозиторий `soultano/crypto-osh`. Агент работает как сервисный аккаунт `seo-agent@crypto-osh-seo.iam.gserviceaccount.com`. У него доступ к двум ресурсам Search Console: `https://cryptoosh.uz/` (там история до 7 декабря 2026, когда канонический адрес сайта был без www) и `https://www.cryptoosh.uz/` (новые данные). Агент читает оба и складывает строки по одной странице, приводя адреса к www и роль «Читатель» в GA4 (ресурс 561607695). Чтобы отключить агенту Google, удали этот аккаунт в Search Console и GA4.

## Режим PR

- Для режима PR (`SEO_AUTOMERGE=false`) нужно включить **Settings → Actions → General → Workflow permissions → Allow GitHub Actions to create and approve pull requests**.
- Если захочешь снова проверять правки перед публикацией: переменная `SEO_AUTOMERGE` = `false` (вкладка Variables там же), тогда агент будет открывать PR.

## Настройки (Variables)

| Переменная | Что |
| --- | --- |
| `GSC_SITE` | какой ресурс Search Console читать, например `sc-domain:cryptoosh.uz`; по умолчанию все ресурсы cryptoosh.uz, к которым есть доступ |
| `GA4_PROPERTY` | ID ресурса GA4, по умолчанию `561607695` |
| `SEO_EFFORT` | `low` / `medium` / `high` (по умолчанию `high`) |
| `SEO_NEW_ARTICLES` | сколько новых гайдов в день, 0–2 (по умолчанию 1) |
| `SEO_AUTOMERGE` | по умолчанию коммит сразу в `main`; `false` = открывать PR |
