# Бизнес по-новому | UDS

Статический сайт проекта с главной страницей, страницей опросника и MVP CRM.

## Структура

- `index.html` — главная страница.
- `lead-quiz.html` — короткая анкета перед демо.
- `crm.html` — простая CRM для работы с лидами.
- `assets/css/styles.css` — стили главной страницы и анкеты.
- `assets/css/crm.css` — стили CRM.
- `assets/js/main.js` — калькулятор, кастомные селекты, форма анкеты.
- `assets/js/crm.js` — логика CRM на localStorage.
- `assets/img/hero-mobile-storefront.png` — визуал главного экрана.

## Что обновлено

- Тексты главной страницы адаптированы под брендовый магазин в Telegram, MAX, WEB, VK и UDS.
- Обновлены блоки преимуществ, Ozon → UDS, запуск, сравнение, калькулятор, тариф и FAQ.
- Telegram заменён на `@newbusinessuds`.
- Hero-изображение не растягивается: используется `height: auto` и `object-fit: contain`.
- Добавлена зелёная неоновая hover-анимация для интерактивных элементов.
- В анкете включены кастомные выпадающие списки.
- Калькулятор использует кастомные кнопки увеличения/уменьшения.

## Важно

CRM пока работает как локальный MVP: данные сохраняются в браузере через `localStorage`. Для общей базы на ПК и телефоне нужно подключить Supabase/Firebase или свой backend.


## Калькулятор пересобран

Калькулятор на главной странице считает сценарии «без UDS» и «Ozon + UDS» по формулам из таблицы метрик: выручка, себестоимость, комиссия Ozon, логистика, хранение, реклама, налоги, прочие расходы, подписка UDS и итоговый прирост чистой прибыли.

## Облачная CRM на Netlify

В проект добавлены Netlify Functions, Netlify Database migration и авторизация CRM через Netlify Identity. Подробная инструкция — в файле `NETLIFY_SETUP.md`.

Ключевые файлы:

- `netlify.toml`
- `package.json`
- `netlify/database/migrations/20260701190000_create_crm_tables.sql`
- `netlify/functions/create-lead.mjs`
- `netlify/functions/get-leads.mjs`
- `netlify/functions/update-lead.mjs`
- `netlify/functions/delete-lead.mjs`
- `netlify/functions/crm-me.mjs`

