# SEO-агент

Каждый день в 08:23 по Ташкенту GitHub Actions (`.github/workflows/seo-agent.yml`) запускает `scripts/seo/agent.mts`:

1. **Данные.** Search Console (запросы, страницы, клики, позиции: последние 28 дней и 28 до них), Google Analytics 4 (на какие страницы приходят люди, из какого канала, остаются ли и что читают дальше), проверка каждой страницы из sitemap (статус, редиректы, title, description, canonical, h1, объём текста), подсказки Google и Яндекса по нашим темам (`seeds.json`: что люди вводят прямо сейчас).
2. **Анализ.** Claude смотрит на всё это, через веб-поиск открывает топ выдачи по 2–4 самым перспективным запросам и ищет, чем похожи страницы в топе.
3. **Правки.** Новые title/description для страниц, которые показываются, но в них не кликают (`content/seo/overrides.json`, перекрывают тексты страниц, удалить запись = вернуть как было), и обычно одна новая статья-гайд на трёх языках под запрос, на который у нас нет страницы (`content/articles`, тег `qollanma`, ссылка на неё появляется под каждой новостью). Свои старые правки, которые за 14+ дней не дали кликов, агент откатывает.
4. **Pull request** с правками и отчётом на русском. Ты мержишь, Vercel пересобирает сайт, `seo-indexnow.yml` сразу просит Яндекс и Bing переобойти изменённые страницы.
5. `content/seo/history.json`: что и когда менялось и какие были цифры, чтобы на следующих запусках видеть, сработало ли.

Запустить руками: **Actions → SEO agent → Run workflow**. Стоимость: примерно 0,5–1,5 $ за запуск (Claude Opus 5.5 с веб-поиском), меньше с `SEO_EFFORT=medium`.

## Подключить Search Console и GA4 (один раз, ~10 минут)

Без этого агент работает только по аудиту сайта и подсказкам поиска.

1. [console.cloud.google.com](https://console.cloud.google.com) → создать проект (например `cryptoosh-seo`).
2. **APIs & Services → Library**: включить **Google Search Console API** и **Google Analytics Data API**.
3. **IAM & Admin → Service accounts → Create service account** (роли не нужны) → открыть его → **Keys → Add key → JSON**. Скачается файл.
4. **Search Console** → ресурс сайта → **Настройки → Пользователи и разрешения → Добавить пользователя**: email сервисного аккаунта (`…@…iam.gserviceaccount.com`), доступ «Ограниченный».
5. **Google Analytics** → Администратор → **Управление доступом к ресурсу** → «+» → тот же email, роль «Читатель».
6. GitHub → репозиторий → **Settings → Secrets and variables → Actions → New repository secret**: имя `GOOGLE_SA_JSON`, значение: всё содержимое скачанного JSON-файла.

## Ещё два разовых шага

- **Settings → Actions → General → Workflow permissions**: включить «Allow GitHub Actions to create and approve pull requests». Иначе агент запушит ветку, но PR откроешь сам по ссылке из лога.
- Если хочешь, чтобы правки шли на сайт без твоего мержа: переменная `SEO_AUTOMERGE` = `true` (вкладка Variables там же).

## Настройки (Variables)

| Переменная | Что |
| --- | --- |
| `GSC_SITE` | какой ресурс Search Console читать, например `sc-domain:cryptoosh.uz`; по умолчанию все ресурсы cryptoosh.uz, к которым есть доступ |
| `GA4_PROPERTY` | ID ресурса GA4, по умолчанию `561607695` |
| `SEO_EFFORT` | `low` / `medium` / `high` (по умолчанию `high`) |
| `SEO_NEW_ARTICLES` | сколько новых гайдов в день, 0–2 (по умолчанию 1) |
| `SEO_AUTOMERGE` | `true` = коммитить сразу в `main` без PR |
