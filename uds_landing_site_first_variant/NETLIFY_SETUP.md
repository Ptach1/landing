# Подключение сайта и CRM к Netlify Database

Проект уже подготовлен под Netlify:

- `netlify.toml` — настройки публикации и функций.
- `package.json` — зависимости `@netlify/database`, `@netlify/identity`, `netlify-cli`.
- `netlify/database/migrations/20260701190000_create_crm_tables.sql` — схема базы данных.
- `netlify/functions/*.mjs` — API для заявок и CRM.
- `lead-quiz.html` + `assets/js/main.js` — анкета отправляет заявку в `create-lead`.
- `crm.html` + `assets/js/crm.js` — CRM работает через облачное API и Netlify Identity.

## 1. Загрузить проект в GitHub

1. Создайте новый репозиторий.
2. Загрузите всю папку проекта, включая `netlify/`, `package.json` и `netlify.toml`.
3. Убедитесь, что в репозитории есть:
   - `index.html`
   - `lead-quiz.html`
   - `crm.html`
   - `netlify/functions/`
   - `netlify/database/migrations/`

## 2. Создать сайт в Netlify

1. Netlify → Add new project → Import an existing project.
2. Выберите GitHub-репозиторий.
3. Настройки билда:
   - Build command: оставить пустым или `npm install`
   - Publish directory: `.`
   - Functions directory подтянется из `netlify.toml`.
4. Нажмите Deploy.

## 3. Подключить Netlify Database

Вариант через CLI:

```bash
npm install
npx netlify login
npx netlify link
npx netlify database init
```

При настройке выберите прямой SQL / `@netlify/database`. После деплоя Netlify применит SQL-миграцию из:

```text
netlify/database/migrations/20260701190000_create_crm_tables.sql
```

## 4. Включить Netlify Identity

1. Netlify → ваш проект → Project configuration → Identity.
2. Нажмите Enable Identity.
3. Registration preferences: поставьте Invite only.
4. Providers: Email/password включить.
5. Invite users: пригласите себя и менеджеров.

## 5. Добавить переменные окружения

Netlify → Project configuration → Environment variables:

```text
CRM_ALLOWED_EMAILS=you@example.com,manager@example.com
TELEGRAM_BOT_TOKEN=123456:ABCDEF
TELEGRAM_CHAT_ID=123456789
SITE_URL=https://ваш-домен.ru
```

Минимально для CRM нужна переменная `CRM_ALLOWED_EMAILS`. Telegram-переменные нужны только для уведомлений о новых заявках.

## 6. Получить Telegram Bot Token и Chat ID

1. В Telegram откройте @BotFather.
2. Создайте бота через `/newbot`.
3. Скопируйте token в `TELEGRAM_BOT_TOKEN`.
4. Напишите любое сообщение своему боту.
5. Откройте в браузере:

```text
https://api.telegram.org/botВАШ_ТОКЕН/getUpdates
```

6. Найдите `chat.id` и вставьте его в `TELEGRAM_CHAT_ID`.

## 7. Проверка

1. Откройте `/lead-quiz.html`.
2. Заполните анкету.
3. Проверьте, что заявка появилась в `/crm.html`.
4. Проверьте, что пришло уведомление в Telegram.
5. В CRM измените статус лида.
6. Обновите страницу и проверьте, что статус сохранился.

## Важные замечания

- CRM API закрыт через Netlify Identity.
- Публичной остаётся только функция `create-lead`, потому что её вызывает анкета на сайте.
- Чтение, редактирование и удаление лидов доступны только пользователям из `CRM_ALLOWED_EMAILS` или с ролями `admin` / `crm`.
- Токен Telegram и доступ к базе не лежат во фронтенде.
