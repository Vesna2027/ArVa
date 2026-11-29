# ARVA — запуск в Docker

Сайт магазина украшений ARVA. В контейнере — Linux + PowerShell 7.  
Живая база `data/` на Windows **не монтируется**: для Docker используется копия `data-docker/`.

## Требования

- Docker Desktop (или Docker Engine + Compose)
- Файл `.env` в корне (скопируйте из `.env.example`, задайте `ADMIN_PASSWORD`)

## Первый запуск

```bash
# 1. Секреты (если ещё нет .env)
cp .env.example .env
# отредактируйте ADMIN_PASSWORD

# 2. Копия базы для контейнера (живая data/ не трогается)
mkdir -p data-docker/backups
cp data/arva.db data-docker/arva.db

# 3. Сборка и старт
docker compose up --build
```

Откройте в браузере: [http://127.0.0.1:8765/](http://127.0.0.1:8765/)  
Админка: [http://127.0.0.1:8765/admin](http://127.0.0.1:8765/admin)

Остановка: `Ctrl+C` или в другом терминале:

```bash
docker compose down
```

Данные каталога и заказов остаются в `data-docker/` — после `up` снова на месте.

## Переменные окружения

| Имя | По умолчанию | Назначение |
|-----|--------------|------------|
| `ARVA_BIND` | в Docker: `0.0.0.0` | адрес прослушивания |
| `ARVA_PORT` | `8765` | порт |
| `ADMIN_PASSWORD` | из `.env` | пароль админки |
| `OPENAI_API_KEY` и др. | опционально | чат, Telegram — см. `.env.example` |

Секреты читаются **сначала** из переменных окружения контейнера, потом из `.env`.

## Важно про порт 8765

Если на Windows уже запущен `server.ps1`, порт 8765 занят — сначала остановите его, иначе `docker compose up` не сможет пробросить порт.

## Windows без Docker (как раньше)

```powershell
npm run build
powershell -File server.ps1
```

Сервер слушает `http://127.0.0.1:8765/` (и `:8780`). База — `data/arva.db`.
