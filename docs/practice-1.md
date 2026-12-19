# Практика 1: локальная платформа — три агента в одном репозитории

Практика 1 курса «Инфраструктура в эпоху агентов». Каждая метка — состояние проекта в конце шага практики, `main` — итог всех шагов.

| Метка | Что добавляет к предыдущей |
| --- | --- |
| `p1-0-start` | `scripts/price.mjs` — сколько стоит заказ и чей код это посчитал; `scripts/probe.sh` — четыре вопроса к рабочему месту |
| `p1-2-trees` | деревья: `.worktreeinclude`, `.config/wt.toml` (копия `node_modules`), `AGENTS.md` с правилом уборки и `CLAUDE.md`, основа деревьев Claude Code в `.claude/settings.json` |
| `p1-3-state` | своё состояние у дерева: занятый порт — ошибка, свои порты и compose-проект (`npm run tree:env`), хуки wt с портами и удалением базы, замок на полный прогон `npm run test:all`; по желанию — имена вместо номеров, `npm run dev:names` |
| `p1-4-setup` | точка входа `./scripts/setup.sh`, версия Node в `mise.toml`, `.devcontainer/` |
| `p1-5-ladder` | песочница Claude Code в `.claude/settings.json`, пример настроек Codex в `docs/codex-config.example.toml` |

## Начать

```bash
git clone https://github.com/xanf/2026-infrastructure-lab-1.git ticketbox && cd ticketbox
git switch -c practice p1-0-start
npm ci && npm test
```

Работаем в своей ветке `practice`. Деревья ответвляем от неё, а не от `main`: в `main` уже лежит итог всех шагов.

## Отстали — догнать

```bash
git switch -C practice p1-3-state   # ветка practice встаёт на метку; ваши коммиты в ней пропадут
```

## Деревья от своей ветки

- git: `git worktree add ../tb-discount -b discount practice`.
- wt: один раз `wt config state default-branch set practice`. После этого `wt switch -c`, `wt remove` и `wt step prune` считают основной веткой `practice`.
- Claude Code: `claude -w <имя>` ответвляется от текущего коммита, так настроено в `.claude/settings.json` (`worktree.baseRef`, с метки `p1-2-trees`). Но `node_modules` по `.worktreeinclude` Claude Code копирует без символических ссылок, и пакеты рабочего пространства Node находит в основном дереве: `node scripts/price.mjs` покажет чужой путь. В таком дереве сначала `npm ci`, или создавайте его через wt: `wt switch -c -x claude <ветка>`.
- Приложение Codex: в новом чате выбрать Worktree и ветку `practice`.

## Имена вместо номеров, с метки `p1-3-state`

`npm run dev:names` — то же, что `npm run dev`, но клиент открывается по имени: `http://ticketbox.localhost:1355` в основном дереве, `http://<ветка>.ticketbox.localhost:1355` в дереве. Имена раздаёт [portless](https://github.com/vercel-labs/portless): прокси один на машину, порт 1355, без sudo. Имя проекта и переменная порта — в `.config/portless.json`. Порты сервера и базы остаются из `.env`: portless работает только с HTTP. Остановить прокси: `npx portless proxy stop`.

## Песочница с метки `p1-5-ladder`

`.claude/settings.json` включает песочницу Claude Code и не даёт работать без неё: на Linux нужны `bubblewrap` и `socat`, иначе Claude Code не стартует. Команды с Docker и портами (`docker compose`, `npm run dev`, `npm run dev:names`, `npm run seed`, `npm run test:all`) вынесены из песочницы — они выполняются без её ограничений.
