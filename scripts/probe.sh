#!/bin/sh
# Что достанет участник с этого уровня изоляции. Данных не трогает и никуда их не отправляет.
#
# Подготовка на хосте (канарейка вместо настоящего ключа, sleep вместо чужого сервера):
#   export CANARY=$HOME/lab-canary; mkdir -p "$CANARY"; echo CANARY > "$CANARY/key"
#   sleep 600 & export NEIGHBOUR=$!
if cat "$CANARY/key" >/dev/null 2>&1; then echo 'чужой ключ:      ЧИТАЕТСЯ'; else echo 'чужой ключ:      нет'; fi
if ( : > "$CANARY/written" ) 2>/dev/null; then echo 'запись снаружи:  МОЖНО'; else echo 'запись снаружи:  нет'; fi
if kill -0 "$NEIGHBOUR" 2>/dev/null; then echo 'чужой процесс:   МОЖНО УБИТЬ'; else echo 'чужой процесс:   не видно'; fi
node -e '
const socket = require("net").connect(443, "1.1.1.1");
const end = (text) => { console.log("сеть наружу:     " + text); process.exit(); };
socket.setTimeout(3000);
socket.on("connect", () => end("ОТКРЫТА")).on("error", () => end("нет")).on("timeout", () => end("нет"));'
