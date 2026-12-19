#!/usr/bin/env bash
# От клона до зелёных тестов. Одинаково на ноутбуке, в CI и у облачного агента.
set -euo pipefail
cd "$(dirname "$0")/.."

step() { printf '\n[setup] %s\n' "$1"; }
fail() { printf '[setup] СТОП: %s\n' "$1" >&2; exit 1; }

# Шаг молчит, когда всё хорошо, и показывает хвост, когда сломалось.
quiet() {
  local log; log=$(mktemp)
  if ! "$@" >"$log" 2>&1; then tail -n 40 "$log" >&2; fail "упало: $* (полный лог: $log)"; fi
}

step 'версии'
want=$(sed -n 's/^node *= *"\(.*\)"$/\1/p' mise.toml)
[[ $want ]] || fail 'в mise.toml нет строки node = "…"'
if command -v mise >/dev/null; then
  log=$(mktemp)
  if ! mise install >"$log" 2>&1; then   # ставит ровно то, что в mise.toml; уже стоит — ничего не делает
    grep -q 'not trusted' "$log" && fail 'mise не доверяет mise.toml. Доверие выдаёт человек, прочитав файл: mise trust сами не запускайте'
    tail -n 40 "$log" >&2; fail "упало: mise install (полный лог: $log)"
  fi
  eval "$(mise env -s bash)"             # берём эту версию здесь, даже если mise не включён в оболочке
fi
have=$(node -p 'process.versions.node')
[[ $have == "$want" ]] || fail "нужен Node $want, стоит $have. Поставьте эту версию, mise.toml не правьте"
docker info >/dev/null 2>&1 || fail 'тестам нужен Docker (testcontainers), он недоступен'

step 'зависимости строго по lock-файлу'
[[ ${SETUP_SKIP_INSTALL:-} ]] || quiet npm ci --no-audit --no-fund

step 'доказательство: типы и тесты'
quiet npm run typecheck
log=$(mktemp); npm test >"$log" 2>&1 || { tail -n 40 "$log" >&2; fail "тесты красные (полный лог: $log)"; }
ran=$(sed 's/\x1b\[[0-9;]*m//g' "$log" | awk '/ Tests /{for(i=1;i<=NF;i++) if($(i+1)=="passed") n+=$i} END{print n+0}')
(( ran > 0 )) || fail 'ноль тестов: это не зелёный, это пустой прогон'

printf '\n[setup] готово: Node %s, прошло тестов: %s\n' "$have" "$ran"
