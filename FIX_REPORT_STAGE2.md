# FIX_REPORT_STAGE2 — средние и низкие замечания аудита (6–13, 17; проверка 15)

Дата: 2026-11-24  
Основание: `AUDIT_ERRORS_REPORT.md`, пункты 6–18.  
Не трогались: №14, №16, №18.

---

## По пунктам

### №6 ContactPop — ошибка `/api/settings`
**Файлы:** `src/components/ContactPop.jsx`  
**Сделано:** при сбое загрузки настроек — короткий текст «Контакты мессенджеров не загрузились, напишите нам в Instagram», Instagram остаётся, ошибка в `console.error`.

### №7 ProductView / AdminShop — битое видео
**Файлы:** `src/components/ProductView.jsx`, `src/components/admin/AdminShop.jsx`, `src/styles.css`  
**Сделано:** вместо тихого `catch` — плашка «Видео не открылось», `console.error` при ошибке/пустом ответе/`onError` у `<video>`.

### №8 Фолбеки `|| 0` на деньгах
**Файлы:**  
- `src/modules/catalog/index.js` — `arvaPriceAmount` / `arvaHasValidPrice`; `arvaFormatPrice` → «цена недоступна» для пустого/не числа; честный `0` остаётся «0 ₸»; `arvaCanBuy` требует цену `> 0`  
- `src/context/CartContext.jsx` — позиции без корректной цены не входят в итог  
- `src/components/CheckoutModal.jsx` — итог/строки без подстановки «0 ₸»  
- `src/components/admin/AdminOrders.jsx` — пустой `totalText` → «цена недоступна»  
- `src/modules/pdf/format.js`, `invoiceFormat.js`, `invoiceExport.js`, `catalogExport.js` — PDF счёта/каталога (с ценами) не формируется при цене пустой/`<= 0`, ошибка с названием товара  

### №9 ErrorBoundary
**Файлы:** `src/components/ErrorBoundary.jsx`  
**Сделано:** `componentDidCatch` пишет ошибку и `componentStack` в `console.error`. На сервер не отправляется.

### №10 AdminPage — причина ошибки заказов
**Файлы:** `src/pages/AdminPage.jsx`  
**Сделано:** в `orderError` — понятная причина (нет связи / ошибка сервера / нет доступа), не только флаг.

### №11 orders.ps1 — невалидный qty
**Файлы:** `server/lib/orders.ps1`  
**Сделано:** не число / `<= 0` / дробное → `400` «Некорректное количество товара», без подстановки `1`. Заказ не создаётся.

### №12 CheckoutModal — WhatsApp
**Файлы:** `src/components/CheckoutModal.jsx`  
**Сделано:** на шаге оформления явная подпись «Заказ оформляется через WhatsApp». Telegram не включался. Логика API не менялась.

### №13 PDF-каталог без фото
**Файлы:** `src/modules/pdf/photos.js` (`listProductsMissingPdfPhotos`), `src/components/admin/AdminShop.jsx`, `src/styles.css`  
**Сделано:** перед скачиванием — «Без фото: …» и кнопки «Скачать всё равно» / «Отмена».

### №17 chat.ps1 — HTTP-код OpenAI клиенту
**Файлы:** `server/lib/chat.ps1`  
**Сделано:** из клиентского `message` убраны коды (`401`, `429`, `HTTP $http`); код остаётся в серверном логе / `Write-ChatLog` (`err:` + код). Поле `status` в JSON/SSE клиенту не отдаётся.

### №15 Sample PDF — только проверка
**Результат:** `Stage1SamplePdf.jsx` и `scripts/pdf-*-sample*` **не импортируются** в админку и витрину. В `src/` есть только определение самого `Stage1SamplePdf.jsx`. Исправления не требуются.

---

## Проверки 1–10

| # | Проверка | Результат |
|---|----------|-----------|
| 1 | Settings не загрузились | ОК: в ContactPop текст про мессенджеры + Instagram виден (проверка в браузере с подменой `fetch`) |
| 2 | Битое видео | ОК: плашка «Видео не открылось» + `console.error` (код ProductView/AdminShop) |
| 3 | Пустая/битая цена | ОК: `arvaFormatPrice` → «цена недоступна»; `arvaCanBuy`/`addToCart` блокируют; `assertInvoiceLinePrices` / каталог с ценами кидают ошибку с именем |
| 4 | Ошибка React | ОК: аварийный экран ErrorBoundary + `componentDidCatch` → console |
| 5 | Сервер выключен | ОК (код): `orderError` с причиной «Нет связи…»; краткий offline API подтверждён |
| 6 | qty `abc` / `0` / `-1` / `1.5` | ОК: после перезапуска API все → `400` «Некорректное количество товара»; остаток не менялся |
| 7 | Подпись WhatsApp | ОК: в оформлении видна «Заказ оформляется через WhatsApp» |
| 8 | PDF без фото | ОК: `listProductsMissingPdfPhotos` возвращает названия; UI с кнопками в AdminShop |
| 9 | Ошибка OpenAI | ОК (код): клиентский `message` без HTTP-кода; код в логе (`CHAT_OPENAI` / `err:`) |
| 10 | Обычный заказ | ОК: заказ ARVA-019 создан и отменён; остаток Богема снова `1` / `available` |

Тестовые заказы этапа 2 отменены, остатки возвращены. Живые цены каталога не оставляли изменёнными (проверки цены — через хелперы/assert, без записи в БД).

---

## Что осталось под вопросом

- Проверку №5 в админ-UI «глазами» (баннер `orderError` при выключенном API) полностью в браузере не гоняли: логика маппинга причин в `AdminPage.jsx` есть и покрыта кодом; краткий offline на `/api/orders` подтверждён.
- Проверку №9 с живым ответом OpenAI не вызывали (нужен сбой ключа/сети); правки в `chat.ps1` проверены по коду и тексту сообщений.
- Пока API не перезапущен после правок `orders.ps1`/`chat.ps1`, сервер мог отдавать старое поведение qty — на проверках сервер был перезапущен; **для продакшена нужен перезапуск `server.ps1` после деплоя этих файлов**.
