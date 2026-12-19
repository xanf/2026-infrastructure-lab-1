# Билетная касса — практика 1 курса «Инфраструктура в эпоху агентов»

Учебный full-stack проект: Express + React + Postgres в npm workspaces. На нём практика собирает локальную платформу для нескольких агентов: деревья, своё состояние у дерева, точка входа, изоляция.

Шаги, метки и как догнать — [docs/practice-1.md](docs/practice-1.md).

## Быстрый старт

```bash
npm ci                          # Node ≥ 18, npm workspaces; Docker нужен для базы и тестов
npm test                        # тесты поднимают свой Postgres через testcontainers
npm run dev                     # docker compose up + seed + сервер (:3939) + клиент (:5173)
```

Открыть <http://localhost:5173>, войти как `buyer1@example.test` / `demo`, купить билеты.

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev` | dev-Postgres из `docker-compose.yml` → миграции + seed → сервер `:3939` и клиент `:5173` |
| `npm test` | shared → db → server → client; Postgres для тестов поднимается через testcontainers |
| `npm run typecheck` | `tsc --noEmit` по всем пакетам |
| `npm run build` | typecheck всех пакетов + `vite build` клиента |
| `npm run seed` | сбросить и заново засеять демо-данные |
| `npm run db:up` / `npm run db:migrate` | поднять dev-Postgres / применить миграции |
| `node scripts/price.mjs` | сколько стоит заказ и чей код это посчитал |
| `bash scripts/probe.sh` | четыре вопроса к рабочему месту: что видно и что можно |

## Две базы

- **Тесты** — свой контейнер `postgres:16-alpine` через `@testcontainers/postgresql`, один на тестовый пакет. Изоляция между тестами — транзакция с откатом (`packages/db/src/testHarness.ts`).
- **Dev** — контейнер из `docker-compose.yml`, порт **5439**.

Testcontainers берёт Docker-сокет по умолчанию; для Docker Desktop, Colima или Podman задайте `DOCKER_HOST` (для Podman ещё `TESTCONTAINERS_RYUK_DISABLED=true`). Без Docker — аварийный режим: `DB_MODE=sqlite npm test`, `DB_MODE=sqlite npm run dev`.

## Структура

```
packages/shared   calcOrderTotal, общие типы-контракты
packages/db       схемы pg/sqlite, DbClient, миграции, тест-харнесс (testcontainers), фабрики фикстур, seed
packages/server   Express: /api/login, /api/events*, /api/orders, заглушка проверки рисков /fake-riskshield/check
packages/client   Vite + React 18 + Zustand
scripts/          запуск, seed, price.mjs, probe.sh
docs/             practice-1.md — шаги практики
```
