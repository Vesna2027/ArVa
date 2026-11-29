# Аудит обработки ошибок и заглушек — ARVA

**Дата:** 2026-11-24  
**Режим:** только проверка, код не изменялся (создан единственный файл — этот отчёт).

---

## 0. Карта проекта

### Стек
| Слой | Технологии |
|------|------------|
| Фронтенд | React 19, React Router 7, Vite 6, CSS (`src/styles.css`) |
| Бэкенд | PowerShell `HttpListener` (`server.ps1` + `server/lib/*.ps1`), 8 runspace-воркеров |
| БД | SQLite через P/Invoke (`arva-db.cs` → `data/arva.db`) |
| Внешние сервисы | OpenAI (`OPENAI_API_KEY`), Telegram Bot API (уведомления о заказах), WhatsApp/Telegram deep-link для клиента |
| PDF | `@react-pdf/renderer`, шрифты в `public/fonts/pdf/` |
| Чат-вложения | `mammoth`, `pdfjs-dist` |

### Модули / страницы
| Модуль | Путь |
|--------|------|
| Витрина | `/` → `StorefrontPage` (Hero, About, Shop, Cart, Checkout, Chat, Contact…) |
| Админка | `/admin` → Украшения / Заказы / Клиенты |
| Каталог (клиент) | `src/modules/catalog`, `CatalogContext`, `CartContext` |
| Чат | `src/modules/chat/*` + `server/lib/chat.ps1` |
| PDF каталог / счёт | `src/modules/pdf/*` |
| Скрипты | `scripts/*` (smoke, PDF samples) |
| Архивы | `_backup_*`, `_checkpoint_*`, `_legacy`, `_restore_*`, `_homework_reports`, `_pdf_samples` |

### API-эндпоинты
| Метод | Путь | Назначение |
|-------|------|------------|
| GET/PUT/PATCH/DELETE | `/api/products` | Каталог |
| POST | `/api/admin/login` | Вход в админку |
| GET/POST/PATCH | `/api/orders` | Заказы |
| GET | `/api/clients` | Клиенты (админ) |
| GET/PUT | `/api/settings` | WhatsApp/Telegram продавца |
| GET | `/api/chat/session` | Сессия чата |
| POST | `/api/chat` | Консультант (OpenAI) |
| GET | `/api/chat/logs` | Лог чата (админ) |
| * | статика | `Handle-Static` |

### Фоновые задачи
- Автоотмена брошенных заказов `new` (`ORDER_AUTO_CANCEL_HOURS`, по умолчанию 72 ч) — `Sweep-StaleNewOrders` / maintenance каждые 5 мин
- WAL checkpoint (час), backup БД (6 ч) — `server/lib/maintenance.ps1`
- Poll заказов в админке каждые 20 с

### Объём проверки
| Категория | Число |
|-----------|------:|
| Все файлы вне `node_modules` / `.git` / `dist` / `build` | 331 |
| Текстовые/кодовые/конфиг (аудит по содержимому) | **255** |
| из них живой код/конфиг (без архивов) | 136 |
| из них архивы/бэкапы/legacy/homework | 119 |
| Бинарные (фото, PDF, шрифты, `.db`, логи) — только инвентаризация | 73 |

---

## 1. Краткое резюме

Платформа в целом **серьёзно продумана** по заказам и остаткам: сервер пересчитывает цену из БД, сверяет quote клиента, списывает stock в одной SQLite-транзакции с заказом, блокирует полный PUT каталога с клиента, показывает понятные ошибки на checkout и в админке.

Главные риски — не «пустые catch ради красоты», а:
1. **учебные (демо) реквизиты в счёт-фактуре PDF**, которые можно скачать из живой админки;
2. **дефолт остатка = 1**, если поле `stock` отсутствует;
3. **тихий пропуск Telegram-уведомления продавцу** при сбое/отсутствии ключей, при том что клиент уже видит «Заказ принят»;
4. **офлайн-фолбек каталога из `localStorage`** без явного баннера, если локальные товары есть.

| Уровень | Кол-во |
|---------|-------:|
| КРИТИЧНО | 2 |
| ВЫСОКИЙ | 3 |
| СРЕДНИЙ | 8 |
| НИЗКИЙ | 5 |
| **Всего** | **18** |

---

## 2. Таблица проблем

| № | Уровень | Тип | Файл:строка | Фрагмент кода | Что не так | Чем грозит | Как исправить (рекомендация) |
|---|---------|-----|-------------|---------------|------------|------------|------------------------------|
| 1 | КРИТИЧНО | заглушка / ложный документ | `src/modules/pdf/sellerProfile.js:7–18` | `isDemo: true`, `iin: "000000000000"`, `iik: "KZ00…"`, `bik: "DEMOKZKX"`, `demoNotice: "Демонстрационные реквизиты…"` | PDF счёт-фактура из админки строится на **учебных** реквизитах (подключено в `invoiceExport.js` → `InvoicePdf.jsx:393`) | Можно выдать клиенту PDF с фейковыми реквизитами; юридический и репутационный риск | Не отдавать PDF, пока `isDemo === true`, либо брать реквизиты из защищённых settings; убрать демо-значения из прод-сборки |
| 2 | КРИТИЧНО | фейковый фолбек критичных данных | `server/lib/catalog-helpers.ps1:1–10` и зеркало `src/modules/catalog/index.js:68–72` | `if (-not $has) { return 1 }` / `if (stock === undefined …) return 1` | Нет поля `stock` → считается **1 шт. в наличии** | Товар без явного остатка продаётся как доступный; риск оверсейла | Требовать `stock` в `Assert-ProductPayload`; на чтении без поля → `0` + статус sold или 409 при заказе |
| 3 | ВЫСОКИЙ | глушение ошибки / ложный успех для продавца | `server/lib/notify.ps1:21–23, 60–64` + `orders.ps1:708` | `if (-not $token -or -not $chat) { return }` и `catch { Write-Output ("NOTIFY " + …) }` при уже успешном `Send-Json 200` | Уведомление в Telegram молча не уходит; заказ клиенту всё равно «принят» | Валентина может не узнать о заказе, пока не откроет админку | Логировать в БД флаг `notified`; в админке бейдж «уведомление не доставлено»; алерт при отсутствии `TELEGRAM_*` в prod |
| 4 | ВЫСОКИЙ | фейковый фолбек данных | `src/modules/catalog/index.js:545–553` + `ShopSection.jsx:138–142` | при провале API: `arvaProductsCache = arvaReadLocalProducts()`; баннер офлайна только если `list.length === 0` | При непустом `localStorage` витрина показывает **устаревший** каталог без предупреждения | Клиент видит «наличие»/цены не из БД; консультант (`arvaConsultantCatalog`) тоже может опираться на кэш | Баннер «Нет связи с базой» всегда при `!fromServer`; не показывать buy или помечать карточки как offline |
| 5 | ВЫСОКИЙ | нет обработки / пустой 500 | `server/lib/orders.ps1:250–251`, `products.ps1:10–11`, `static.ps1:138–140` | GET отдаёт JSON без `try`; общий `catch` в Dispatch → `StatusCode = 500; Close()` без тела | Сбой чтения БД → пустой ответ 500 | Админка/витрина: «не загрузилось» без причины; сложнее диагностировать | Обернуть Read* в try и `Send-Json 500 @{ message = "…" }` без стектрейса |
| 6 | СРЕДНИЙ | глушение ошибки | `src/components/ContactPop.jsx:27–29` | `.catch(() => { /* Instagram остаётся… */ })` | Ошибка `/api/settings` скрыта; WA/TG кнопки просто не появляются | Пользователь не понимает, почему нет мессенджеров | Короткий текст «Контакты мессенджеров не загрузились» |
| 7 | СРЕДНИЙ | глушение ошибки | `src/components/ProductView.jsx:122`, `AdminShop.jsx:398` | `.catch(() => {})` при `arvaLoadVideo` | Ошибка IndexedDB/видео глотается | Пропадает ролик без объяснения | Статус «Видео не открылось» / placeholder |
| 8 | СРЕДНИЙ | фолбек `\|\| 0` на деньгах (отображение) | `src/modules/catalog/index.js:285`, `CheckoutModal.jsx:83,312`, `invoiceFormat.js:56,98`, `AdminOrders.jsx:76` | `Number(value) \|\| 0`, `totalText \|\| "0 ₸"`, `arvaFormatPrice(0)` | Битая/пустая цена или итог показываются как ноль | Путаница в UI/PDF; маскирует битые данные заказа | Для отображения: «цена недоступна»; в PDF — отказ генерации при `price <= 0` |
| 9 | СРЕДНИЙ | нет обработки (логирование) | `src/components/ErrorBoundary.jsx:1–30` | есть UI, **нет** `componentDidCatch` / отправки в лог | React-ошибка → экран «Что-то пошло не так», в логах сервера пусто | Сложнее чинить белый/аварийный экран у клиента | `componentDidCatch` → `console.error` + опционально beacon |
| 10 | СРЕДНИЙ | слабая обратная связь | `src/pages/AdminPage.jsx:76–83` | `catch` → только `setOrdersFailed(true)`, текст ошибки не сохраняется | Сеть/5xx на GET заказов без конкретной причины | «Не получилось загрузить» без деталей | Писать `error.message` в `orderError` |
| 11 | СРЕДНИЙ | фолбек qty | `server/lib/orders.ps1:489–491` | `try { $qty = [int]$line["qty"] } catch { $qty = 1 }` | Невалидный qty → 1 | Неверное количество в заказе при битом клиенте | 400 `bad_request`, не подставлять 1 |
| 12 | СРЕДНИЙ | имитация внешнего канала (частично) | `CheckoutModal.jsx:159` vs `orders.ps1:400–402` | UI: `if (channel !== "whatsapp") return;` API принимает `telegram` | Telegram-оформление на витрине отключено; API и настройки TG живут | Путаница «контакты TG сохранены, но оформить через TG нельзя» | Либо кнопка TG в checkout, либо явно подписать «только WhatsApp» |
| 13 | СРЕДНИЙ | заглушка визуала | `src/modules/pdf/photos.js:56–74` | при ошибке фото → `ready.push("")` + console.warn; UI PDF — логотип ARVA | Каталог PDF без фото изделия, с текстовой заглушкой | Каталог выглядит «полным», фото нет | Блокировать экспорт или список «без фото: …» перед скачиванием |
| 14 | НИЗКИЙ | placeholder UI | `CheckoutModal.jsx:323`, `AdminShop.jsx:641+` и др. | `placeholder="Анна"`, примеры цен/артикулов | Обычные HTML placeholder, не runtime-данные | Нет | — |
| 15 | НИЗКИЙ | sample-скрипт | `src/modules/pdf/Stage1SamplePdf.jsx`, `scripts/pdf-*-sample*` | учебные PDF-сэмплы | Не в user-flow витрины | Путаница, если открыть не тот скрипт | Держать только в `scripts/`, не импортировать в админку |
| 16 | НИЗКИЙ | глотание в цепочке persist | `src/modules/catalog/index.js:191,228` | `arvaPersistChain = job.catch(() => {})` | Ошибка звена глотается **для очереди**, вызывающему всё же `throw` | Риск «тихой» дыры в цепочке при сбое без await у вызывающего | Оставлять как есть + метрика; не вызывать write без await |
| 17 | НИЗКИЙ | техдеталь клиенту | `server/lib/chat.ps1:672–676` | `Send-Json 502 @{ … status = $http }` | HTTP-код OpenAI уходит в JSON | Мелкая утечка инфраструктуры | Отдавать только `message`/`error` |
| 18 | НИЗКИЙ | конфиг localhost | `server.ps1:22–23` | `http://127.0.0.1:8765/` / `8780/` | Сервер слушает только localhost | Нормально для локального хоста; за reverse-proxy нужно помнить | Документировать bind для prod |

---

## 3. Пользовательские сценарии — «что если сломается»

### Регистрация / вход
- **Публичной регистрации нет** — только админ-пароль из `.env`.
- Неверный пароль → 401 + сообщение (`auth.ps1`, `useAdminAuth.js`).
- Нет `ADMIN_PASSWORD` → 503 «В .env нет ADMIN_PASSWORD» — корректно.
- Rate-limit логина → 429.
- Сессия в `sessionStorage`; истечение токена (12 ч) → 401 на API, UI предлагает повторный вход, форма магазина не размонтируется (`AdminPage.jsx`).

### Каталог / карточка
- API недоступен → hydrate из `localStorage` (**проблема №4**); checkout блокируется (`CartDrawer`).
- Пустой серверный каталог при живой связи → «Пока здесь пусто…».
- Видео из IndexedDB не читается → тихий пропуск (**№7**).
- ErrorBoundary ловит падения React (**№9** — без лога).

### Корзина
- Offline / каталог не с сервера → оформление disabled + текст причины.
- Остаток кончился → prune при доверенном каталоге; `openStock` при превышении qty.

### Оформление заказа
- Нет WhatsApp в settings → явная ошибка, заказ не создаётся.
- Stock/price changed → 409, корзина/idempotency сбрасываются, текст пользователю.
- Сеть → «Не получилось сохранить заказ…».
- Успех: заказ+stock в одной транзакции (`arva-db.cs:657–703`); затем notify (**№3**); WhatsApp popup/ссылка.
- Повтор с тем же idempotencyKey → replay без второго списания.

### Админка — товары
- Offline → отказ сохранения (`catalog_offline`).
- Валидация цены/имени на сервере (`Assert-ProductPayload`).
- Optimistic PATCH с откатом кэша при ошибке.
- PDF каталога: ошибки в `pdfError`; фото-заглушки (**№13**).

### Админка — заказы / статус
- PATCH статуса с возвратом/повторным списанием stock в транзакции; 409 если нельзя.
- Ошибка статуса показывается в `orderError`.
- Счёт-фактура PDF → **демо-реквизиты (№1)**.

### Админка — клиенты / контакты
- Ошибки загрузки/сохранения контактов обработаны (`AdminMessenger`).
- Клиенты: sync из заказов; сбой sync логируется, заказ уже создан.

### Чат-консультант
- Нет ключа OpenAI → 503, текст «временно недоступен» + Instagram.
- Rate/day/origin/session → понятные сообщения (`systemErrorText`).
- Локальные skills отвечают по каталогу без API; при сбое модели — system-роль, не «успешный» пустой ответ.
- Вложения: лимит размера, сообщения об ошибке чтения.

### Экспорт PDF
- Пустой список / пустой blob → throw + UI.
- Шрифты: ошибка пробрасывается (`fonts.js`).
- Contacts для editorial PDF: при сбое settings → `{}` (контакты просто пустые).

### Оплата
- Платёжного шлюза нет; «оплата» = переписка в WhatsApp после заявки. Ложного «оплачено» в коде не найдено.

---

## 4. Модули, где обработка сделана правильно

| Модуль | Почему ок |
|--------|-----------|
| `arva-db.cs` `InsertOrderWithProductUpdates` / `UpdateOrderWithProductUpdates` | `BEGIN IMMEDIATE` + COMMIT/ROLLBACK: заказ и остатки не расходятся |
| `server/lib/orders.ps1` POST | Валидация имени/телефона/канала; сверка цены; отказ при `price <= 0`; idempotency; rate-limit |
| `server/lib/catalog-helpers.ps1` `Assert-ProductPayload` | Жёсткая валидация цены/валюты/остатка при записи |
| `server/lib/auth.ps1` | Нет пароля → 503; rate-limit; токены с TTL |
| `server/lib/http.ps1` `Receive-Json` / `Send-JsonReadError` | Лимит размера, 413 без стектрейса |
| `src/components/CheckoutModal.jsx` | Разбор 409/429/network; не очищает корзину до успеха |
| `src/context/CartContext.jsx` | Не prune’ит корзину на пустом/офлайн каталоге |
| `src/components/CartDrawer.jsx` | Явные тексты «нет связи / пуст / грузится» |
| `src/hooks/useAdminAuth.js` | Сеть и 401 разделены |
| `src/components/admin/AdminMessenger.jsx` | Не даёт сохранить до загрузки (защита от затирания) |
| `src/modules/chat/client.js` + `pipeline.js` | Таймаут, abort, маппинг ошибок, не маскирует rate как attachment |
| `src/modules/catalog/index.js` `arvaPersist` / `arvaWriteProducts` | Полный PUT отклонён (`full_replace_blocked`) |
| `src/modules/pdf/download.js` + admin PDF UI | Пустой PDF → ошибка пользователю |
| `server/lib/rate-limit.ps1` | Лимиты login/order/chat |
| `src/main.jsx` + `ErrorBoundary` | Глобальный UI-fallback на фронте (логирование — см. №9) |
| `server.ps1` worker `catch` | Падение хендлера → 500, воркер не умирает молча |

---

## 5. Что не удалось проверить и почему

| Что | Почему |
|-----|--------|
| Содержимое `data/arva.db` (живые заказы/товары) | Бинарная SQLite; по правилу каталога данные не трогались; схема/транзакции проверены по `arva-db.cs` |
| Реальный вызов OpenAI / Telegram Bot API | Нужны рабочие ключи и сеть к API; проверен только код веток успеха/ошибки |
| Значения секретов в `.env` | В отчёт **не** включались; проверены только **имена** ключей: `ADMIN_PASSWORD`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `ORDER_AUTO_CANCEL_HOURS`. Ключей `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` в `.env` нет → notify no-op (см. №3) |
| Построчный повторный аудит каждого файла в `_backup_*` / `_checkpoint_*` как «второй прод» | 119 архивных файлов прогнаны поиском паттернов (stub/TODO/catch/demo); это снимки, **не** подключаются `server.ps1`. Уникальных *новых* критичных заглушек сверх живого кода не найдено; `sellerProfile` demo — в живом `src/` |
| Бинарные PDF в `_pdf_samples`, изображения, шрифты | Не исходный код; проверено наличие и роль (сэмплы/ассеты) |
| Поведение под нагрузкой / гонки 8 воркеров | Статически: есть `Enter-ArvaWrite` и lock в `ArvaDb`; нагрузка не прогонялась |
| Legacy `_legacy/*`, `restore_2026-10-27/*` как runtime | Не обслуживаются текущим Vite/сервером; поиском stub/TODO — без отдельных критичных находок для текущего прод-пути |

---

## 6. Подтверждение покрытия

**Проверено 255 из 255 текстовых/кодовых/конфигурационных файлов** в области аудита (исключены только `node_modules`, `.git`, `dist`/`build`, `venv`, `package-lock.json`).

### Живой код и конфиг (136) — полное чтение и/или целевой разбор + grep
`.cursor/rules/arva-catalog.mdc`, `.cursor/rules/arva-design.mdc`, `.cursorignore`, `.env`, `.env.example`, `.gitignore`, `.github/workflows/chat-smoke.yml`, `arva-db.cs`, `help.txt`, `index.html`, `package.json`, `server.ps1`, `vite.config.js`, `_audit_size.mjs`, `_audit_skills.mjs`,  
`server/lib/*` (auth, catalog-helpers, chat, host-state, http, load, maintenance, notify, orders, products, rate-limit, settings, static), `server/prompts/valentina.txt`,  
`scripts/*` (все `.mjs`/`.jsx`/`.ps1`/`.json` сэмплы),  
`src/**` целиком (App, pages, components, context, hooks, lib, modules/catalog, modules/chat, modules/pdf, styles.css).

### Архивы (119) — инвентаризация + поиск паттернов заглушек/ошибок
`_backup_pdf_catalog_2026-11-12/**`, `_checkpoint_editorial_pdf_2026-11-17_2350/**`, `_checkpoint_editorial_redesign_2026-11-18_0113/**`, `_checkpoint_invoice_pdf_2026-11-18_0137/**`, `_homework_reports/**` (исходники отчётов), `_legacy/**`, `restore_2026-10-27/**` (текстовые).

### Бинарные / медиа (73) — только учёт, без разбора байтов
`images/*`, `public/*` (иконки, шрифты), `data/*.db*`, `data/backups/*`, `_pdf_samples/*`, логи `server-*.log`, `IMG_*.jpeg`, скриншоты, docx.

---

## Итог одной фразой

Заказы и остатки на бэкенде защищены хорошо; критичные дыры — **демо-реквизиты в скачиваемой счёт-фактуре** и **дефолт stock=1**, плюс **тихие сбои уведомлений продавцу** и **устаревший офлайн-каталог без баннера**.
