# Отчёт: упаковка ARVA в Docker

Дата: 2026-11-29  

Версия для учителя в Word: [DOCKER_REPORT.docx](DOCKER_REPORT.docx)

## Что за проект

**ARVA** — сайт-магазин авторских украшений (жемчуг и натуральные камни). Автор — Валентина.

**Стек:**
- фронтенд: React + Vite (сборка в `dist/`);
- бэкенд: PowerShell (`server.ps1` + модули в `server/lib/`), HTTP через `HttpListener`;
- база: SQLite (`data/arva.db`) — каталог с фото/видео, заказы, остатки, настройки;
- секреты: файл `.env` и/или переменные окружения.

Локально на Windows сайт как раньше запускается через `powershell -File server.ps1`.  
В Docker работает тот же код на **Linux + PowerShell 7**.

---

## Что мешало запуску в Docker и как исправили

| Проблема | Решение |
|----------|---------|
| Сервер слушал только `127.0.0.1` | Адрес и порты из env: `ARVA_BIND`, `ARVA_PORT`, `ARVA_PORT_ALT`. В Docker — `0.0.0.0` (для HttpListener на Linux превращается в `+`) |
| Секреты читались только из `.env` | Сначала переменные окружения процесса, потом `.env` (`Get-EnvValue`) |
| Пути с `\` ломались на Linux | Везде `Join-Path` по сегментам (`server` / `lib` / …, `data` / `backups`) |
| SQLite только через `winsqlite3.dll` | На Windows — `winsqlite3.dll`, на Linux — `libsqlite3` (`sqlite3`). Плюс загрузчик `ensure-db.ps1` для PowerShell 7 |
| `JavaScriptSerializer` (.NET Framework) | Кроссплатформенный разбор: на PS 5.1 — serializer с большим лимитом, на PS 7 — `ConvertFrom-Json -AsHashtable` (до ~64 МБ под фото/видео) |
| Не было образа | Multi-stage `Dockerfile`: Node собирает фронт → образ PowerShell 7 + `libsqlite3` |
| Живую базу нельзя портить проверками | Том `./data-docker` (копия), не `./data` |

Дополнительно: `public/images` на Windows — junction; в образе копируется как обычная папка.

---

## Какие файлы созданы / изменены

**Созданы:**
- `Dockerfile`
- `docker-compose.yml`
- `.dockerignore`
- `DOCKER.md` — короткая инструкция
- `server/lib/ensure-db.ps1` — загрузка SQLite на Linux
- `data-docker/` — копия базы для контейнера
- `docs/screenshots/docker-site-shop.png` — скриншот сайта из контейнера
- `DOCKER_REPORT.md` — этот отчёт

**Изменены (только под Linux/Docker, логика магазина та же):**
- `server.ps1` — bind/port из env, `$PSScriptRoot`, ensure-db
- `server/lib/http.ps1` — JSON без жёсткой привязки к Framework-only API; `Get-EnvValue`
- `server/lib/load.ps1`, `static.ps1`, `maintenance.ps1` — пути без `\`
- `server/lib/auth.ps1`, `notify.ps1`, `chat.ps1`, `rate-limit.ps1` — секреты через env
- `arva-db.cs` — Windows/Linux SQLite
- `.env.example`, `.gitignore`

Резервная копия живой базы перед работами: `data/arva.db.backup-2026-11-29`.

---

## Как запустить

### Docker

```bash
# нужен файл .env с ADMIN_PASSWORD (см. .env.example)
# копия базы для контейнера (один раз):
mkdir -p data-docker/backups
cp data/arva.db data-docker/arva.db

docker compose up --build
```

Сайт: http://127.0.0.1:8765/  
Админка: http://127.0.0.1:8765/admin  

Остановка: `docker compose down` (данные остаются в `data-docker/`).

Подробнее: [DOCKER.md](DOCKER.md).

### Windows без Docker (как раньше)

```powershell
npm run build
powershell -File server.ps1
```

Открыть http://127.0.0.1:8765/ — база `data/arva.db`.

---

## Результаты проверок

### В Docker

| Проверка | Результат |
|----------|-----------|
| `docker compose up` без ошибок | Да (`SERVING http://+:8765/`) |
| Сайт в браузере, каталог с фото | Да (6 украшений, media в JSON) |
| Вход в админку | Да (`/api/admin/login` → token) |
| Заказ списывает остаток | Да (1 → 0, status `sold`) |
| Отмена возвращает остаток | Да (0 → 1, status `available`) |
| После `down` / `up` данные на месте | Да (каталог и остатки сохранились в `data-docker/`) |

Тестовый заказ в Docker удалён, `order_seq=0` → следующий номер **ARVA-001**.

### На Windows без Docker

| Проверка | Результат |
|----------|-----------|
| `server.ps1` стартует | Да (`127.0.0.1:8765` и `:8780`) |
| Каталог / заказ / отмена | Да |

Тестовый заказ на Windows тоже удалён, нумерация снова с **ARVA-001**. Живой каталог не перезаписывался.

---

## Скриншоты сайта из контейнера

Главный экран (http://127.0.0.1:8765/):

![ARVA в Docker — главная](docs/screenshots/docker-site-hero.png)

Каталог с фото (раздел «Магазин»):

![ARVA в Docker — магазин](docs/screenshots/docker-site-shop.png)

---

## Краткий вывод

Проект можно запускать одной командой `docker compose up`.  
На Windows без Docker поведение сохранено.  
Логика заказов, остатков и цен не менялась — только то, что нужно для Linux-контейнера.
