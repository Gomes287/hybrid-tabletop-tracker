#!/bin/zsh
# Double-click in Finder to start Mellon and open its control panel.
cd "$(dirname "$0")"
URL="http://127.0.0.1:8765"
if curl -s -o /dev/null "$URL"; then
  echo "Mellon já está rodando."; open "$URL"; exit 0
fi
[ -d node_modules ] || npm install --silent
(sleep 1.5; open "$URL") &
echo "Mellon ligado. Feche esta janela para desligar."
exec node mellon/server.js
