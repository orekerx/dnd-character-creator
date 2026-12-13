#!/bin/sh
# Собрать сайт и отправить проект на GitHub. Сайт на GitHub Pages обновится через 1–2 минуты.
#   sh scripts/deploy.sh "что изменилось"
set -e
cd "$(dirname "$0")/.."
node scripts/build.js
git add -A
git commit -q -m "${1:-Обновление сайта}" || { echo "нет изменений"; exit 0; }
git push -q origin main
echo "готово: https://orekerx.github.io/dnd-character-creator/"
