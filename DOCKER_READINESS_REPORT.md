# ARVA — готовность к Docker (только анализ)

Дата: 2026-11-28  
Объём: `server.ps1`, `server/lib/*.ps1`, `arva-db.cs`, `.env.example`, фронтенд-сборка, папки данных.  
Код не менялся, Dockerfile не создавался, ничего не устанавливалось.

---

## Вердикт

**Нужна переделка сервера для Linux-контейнера.**  
«Как есть» упаковать на обычный Linux-хостинг в Docker **нельзя**.

Почему простыми словами:

1. База открывается через Windows-библиотеку `winsqlite3.dll` — на Linux её нет.
2. Разбор JSON запросов идёт через `System.Web.Extensions` (`JavaScriptSerializer`) — это сборка .NET Framework, в PowerShell 7 / .NET на Linux её нет.
3. Сервер слушает только `127.0.0.1` — снаружи контейнера до него не достучаться.
4. Секреты читаются только из файла `.env`, не из переменных окружения Docker.
5. Много путей с `\`, на Linux `Join-Path` не превратит их в нормальные `/`.

**Windows-контейнер** теоретически ближе к рабочему состоянию (там есть и `winsqlite3.dll`, и PowerShell 5.1 + `System.Web.Extensions`), но всё равно нужны правки bind-адреса и упаковки. На типичном дешёвом Linux-хостинге Windows-контейнеры обычно недоступны.

Текущая машина разработки: **Windows PowerShell 5.1** (`PSVersion 5.1.26100`). **PowerShell 7 (`pwsh`) не установлен** — совместимость с PS7/Linux проверена по коду, не прогоном.

---

## 1. Сервер (PowerShell)

### На какой версии работает сейчас

| Факт | Значение |
|------|----------|
| Фактический рантайм | Windows PowerShell **5.1** (Desktop, CLR 4) |
| Целевой стек в коде | .NET Framework API: `HttpListener`, `Add-Type` C#, `System.Web.Script.Serialization` |
| PS7 на этой машине | не найден |

Код рассчитан на Windows PowerShell 5.1. Запуск под PS7 даже на Windows сейчас, скорее всего, упрётся в отсутствие `System.Web.Extensions`.

### Запустится ли на PowerShell 7 под Linux

| Компонент | Оценка | Комментарий |
|-----------|--------|-------------|
| `HttpListener` | да, с оговорками | В .NET / PS7 на Linux работает; сейчас prefixes только `http://127.0.0.1:8765/` и `:8780/` — с хоста контейнера не видно |
| Runspace-воркеры (8 шт.) | да | `RunspacePool` / `[powershell]::Create()` — кроссплатформенны в PS7 |
| `Add-Type -Path arva-db.cs` | рискованно | На PS7 нужна рабочая компиляция C# (SDK/Roslyn). На Windows 5.1 это работает; на Linux **не проверено запуском** |
| P/Invoke SQLite | **нет** | Жёстко: `[DllImport("winsqlite3.dll", ...)]` в `arva-db.cs`. Библиотека: **Microsoft winsqlite3** (`C:\Windows\System32\winsqlite3.dll`). На Linux аналог — `libsqlite3.so` / имя `sqlite3`, плюс правка DllImport или загрузка нативной библиотеки |
| `JavaScriptSerializer` | **нет** | `Add-Type -AssemblyName System.Web.Extensions` в `server/lib/http.ps1` — .NET Framework only |
| Фоновый maintenance-цикл | да (логика) | Раз в ~5 с хост-потока — чистый in-process код, без Windows-служб |

### Что привязано к Windows

| Что | Где | Риск для Linux |
|-----|-----|----------------|
| `winsqlite3.dll` | `arva-db.cs` | блокирующий |
| `System.Web.Extensions` | `server/lib/http.ps1` | блокирующий |
| Пути с `\` | `server.ps1` (dot-source), `load.ps1`, `maintenance.ps1` (`data\backups`), `static.ps1` (`public\images`), `chat.ps1` (`server\prompts\...`) | сломают загрузку модулей и бэкапы |
| Bind только loopback | `server.ps1:22–23` | контейнер недоступен снаружи |
| Реестр / службы / `netsh` / `chcp` | не найдены | ок |
| Буквы дисков `C:\...` | в серверном коде не зашиты | ок (корень от `$MyInvocation`) |
| Кодировки | UTF-8 явно в чтении/ответах | ок |

`images/` и `public/` — статика сайта; загрузки товаров лежат **внутри** SQLite (base64 / data URL в JSON товара), не отдельными файлами на диске сервера. Временное видео в браузере — IndexedDB `arva-media` (не том контейнера).

---

## 2. Данные, которые должны пережить перезапуск

| Путь | Что хранит | Том / volume |
|------|------------|--------------|
| `data/arva.db` | каталог (в т.ч. фото/видео товаров), заказы, клиенты, settings, rate_hits, chat_log, meta (в т.ч. `chat_hmac_secret`) | **обязательно** |
| `data/arva.db-wal`, `data/arva.db-shm` | WAL SQLite | вместе с `data/` |
| `data/backups/` | снимки `arva-YYYYMMDD-HHMMSS.db` (каждые 6 ч, до 14 шт.) | **обязательно** (или отдельный volume) |
| `images/` | статика лендинга (hero, about…) | обычно в образе; менять без ребилда — только если правите вручную |
| `public/` / содержимое после `vite build` в `dist/` | иконки, шрифты, собранный фронт | в образе после build |
| `.env` | секреты | лучше env Docker, не файл в образе; если файл — отдельный секрет/mount |
| `server-out.log`, `server-err.log`, `.tmp-server-*.txt` | вывод запуска (редирект с хоста), не пишутся самим `server.ps1` | опционально; в контейнере достаточно stdout/stderr |
| Браузерный `localStorage` / IndexedDB | корзина, кэш, черновик видео | не серверные данные |

**Минимальный volume:** весь каталог `data/` (база + WAL/SHM + `backups/`).

Фото и видео изделий **не** лежат отдельной папкой uploads — они внутри `data/arva.db`. Отдельный volume под медиа на сервере не нужен, пока модель хранения не сменится.

---

## 3. Секреты

Имена из `.env.example` / кода:

| Имя | Обязательность |
|-----|----------------|
| `ADMIN_PASSWORD` | да (без него логин 503) |
| `OPENAI_API_KEY` | опционально (чат) |
| `OPENAI_MODEL` | опционально |
| `CHAT_HMAC_SECRET` | опционально (иначе генерируется в meta БД) |
| `CHAT_ALLOWED_ORIGINS` | опционально |
| `TELEGRAM_BOT_TOKEN` | опционально (прод-уведомления) |
| `TELEGRAM_CHAT_ID` | опционально |
| `ORDER_AUTO_CANCEL_HOURS` | опционально (по умолчанию 72) |

Как читаются: только `Read-DotEnv` → файл `Join-Path $root ".env"`.  
`Get-EnvValue` / `Get-AdminPassword` / чат **не** смотрят в `$env:ИМЯ`.

**Через переменные окружения Docker «как есть» — нельзя.** Нужна небольшая правка: fallback `if (-not fromFile) { $env:NAME }`.

---

## 4. Фронтенд

| Шаг | Как |
|-----|-----|
| Сборка | `npm run build` → Vite → каталог `dist/` |
| Кто отдаёт | **`server.ps1`** (`Handle-Static` в `server/lib/static.ps1`): SPA из `dist/`, плюс ограниченно `images/` и `public/images` |
| Отдельный nginx | не обязателен для работы приложения; для HTTPS/прокси на хостинге — желателен снаружи контейнера |

Без `dist/index.html` сервер отдаёт 503 с подсказкой сделать `npm run build`. В образ: multi-stage (Node build → runtime с уже собранным `dist`).

Dev: Vite `:5173` проксирует `/api` на `127.0.0.1:8765` — только для разработки.

---

## 5. Сеть (аудит п. 18)

| Параметр | Сейчас |
|----------|--------|
| Адреса | `http://127.0.0.1:8765/` и `http://127.0.0.1:8780/` |
| Суть | только localhost (аудит: нормально локально; для prod/proxy нужно менять) |

Для контейнера нужно:

- слушать `http://+:PORT/` или `http://0.0.0.0:PORT/` (и выбрать один порт или пробросить оба);
- `EXPOSE` / `-p` на хост;
- снаружи — reverse proxy с HTTPS (как уже заложено в комментариях `http.ps1` / `help.txt`).

Плюс: `Get-RequestIp` уже доверяет `X-Forwarded-For` / `X-Real-IP` / `CF-Connecting-IP`, если прямой peer — loopback или частная сеть (10/8, 172.16–31, 192.168). За Docker-прокси это подходит; менять логику IP не обязательно при корректном proxy.

---

## 6. Фоновые задачи

| Задача | Механизм | В контейнере |
|--------|----------|--------------|
| Автоотмена заказов «Новый» | `Invoke-ArvaOrderSweep` каждые ~5 мин на хост-потоке | да, пока процесс жив |
| WAL checkpoint | раз в час `PRAGMA wal_checkpoint(TRUNCATE)` | да, если SQLite нативная библиотека работает |
| Бэкапы | раз в 6 ч `VACUUM INTO` → `data/backups/` | да, если volume на `data/` |

Отдельных Windows Task Scheduler / служб нет. Риск только общий: перезапуск контейнера обнуляет in-memory таймеры (`LastBackupUtc` и т.д.) — после старта снова сделают sweep/checkpoint/backup при первом maintenance-тике (это уже поведение кода).

---

## 7. Архивные папки — не в образ

Не нужны для работы сайта, в контейнер **не класть**:

| Папка | Зачем была | ~размер |
|-------|------------|---------|
| `_backup_pdf_catalog_2026-11-12` | архив | ~0.4 MB |
| `_checkpoint_editorial_pdf_2026-11-17_2350` | checkpoint | ~0.1 MB |
| `_checkpoint_editorial_redesign_2026-11-18_0113` | checkpoint | ~0.03 MB |
| `_checkpoint_invoice_pdf_2026-11-18_0137` | checkpoint | ~0.01 MB |
| `_homework_reports` | учебные отчёты | ~0.9 MB |
| `_legacy` | старый код | ~0.3 MB |
| `_pdf_samples` | сэмплы PDF | ~16 MB |
| `_restore_2026-10-27` | снимок восстановления | ~0.4 MB |

Также не для runtime-образа: `node_modules` (оставить только на stage build), `.cursor`, отчёты `AUDIT_*.md` / `FIX_*.md` (по желанию), исходники `src/` если в образе только `dist/` + сервер.

В `.dockerignore` (когда появится): перечисленные `_backup_*`, `_checkpoint_*`, `_legacy`, `_restore_*`, `_homework_reports`, `_pdf_samples`, плюс `data/*.db*` (данные только volume), `.env`.

---

## Что нужно изменить (оценка сложности)

| # | Изменение | Сложность | Зачем |
|---|-----------|-----------|-------|
| 1 | Bind не только `127.0.0.1` (env `ARVA_BIND` / `0.0.0.0`) | просто | доступ из Docker/прокси |
| 2 | Читать секреты из `$env:*`, если нет в `.env` | просто | Docker secrets / `-e` |
| 3 | Заменить `\` в `Join-Path` на сегменты или `/` | просто | Linux-пути |
| 4 | SQLite: `winsqlite3.dll` → `sqlite3`/`libsqlite3.so` (или обёртка под ОС) | средне | Linux / PS7 |
| 5 | Убрать `JavaScriptSerializer` → `ConvertFrom-Json` / `System.Text.Json` с лимитом размера | средне | PS7 / Linux |
| 6 | Проверить `Add-Type` C# в образе `mcr.microsoft.com/powershell` + native sqlite | средне | сборка runtime |
| 7 | Multi-stage Dockerfile: `npm ci && npm run build` → runtime + volume `data` | средне | после пунктов 1–6 |
| 8 | Windows-контейнер без Linux-порта | средне | только Windows-хост; всё равно п.1–2 |
| 9 | Переписать бэкенд на Node/Python | сложно | если PowerShell в проде нежелателен |

Минимальный путь к **Linux Docker**: пункты 1–7.  
Минимальный путь к **Windows Docker** (редко на хостинге): 1–2 + образ Windows + volume `data`.

---

## Папки для хранения вне контейнера (volumes)

1. **`data/`** — целиком (`arva.db`, `-wal`, `-shm`, `backups/`).  
2. Опционально: mount только для логов, если пишете в файлы.  
3. Секреты: Docker/host env или секрет-файл, не слой образа.

Статику `dist/` + серверный код — в образ. Каталог товаров/медиа переживает обновление образа только через volume `data/`.

---

## Риски и что не удалось проверить

| Риск / пробел | Деталь |
|---------------|--------|
| PS7 / Linux не запускались | `pwsh` нет; выводы по совместимости — по коду и известным ограничениям .NET |
| `Add-Type arva-db.cs` в Linux-образе | не проверено (зависит от SDK в образе) |
| Размер JSON товаров (base64 фото/видео) | лимиты `JavaScriptSerializer.MaxJsonLength` нужно сохранить при замене парсера |
| Windows-контейнер на целевом хостинге | у большинства VPS только Linux |
| Два порта 8765 и 8780 | зачем оба в prod — уточнить; для Docker достаточно одного |
| Клиентский IndexedDB | при смене браузера/устройства черновики видео не на сервере — к Docker не относится |
| Содержимое живой БД | по правилу каталога не вскрывалось; пути и схема подтверждены кодом |

---

## Краткий ответ на цель ТЗ

**Можно ли упаковать сейчас для Linux-хостинга?** Нет.  
**Что мешает больше всего?** Windows-SQLite + Framework JSON + localhost + `.env`-only.  
**Данные наружу:** `data/`.  
**Фронт:** `vite build`, отдаёт сам `server.ps1`.  
**Фон (отмена / бэкап / WAL):** логика контейнеру подходит после того, как процесс и SQLite заработают.
)
