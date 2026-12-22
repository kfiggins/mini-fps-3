#!/bin/zsh
# tools/batch.sh : the usual spread of bot runs, side by side
cd "$(dirname "$0")/.."
(node tools/balance.mjs normal 0.4 4 & node tools/balance.mjs normal 0.7 4 & node tools/balance.mjs normal 1 4 & node tools/balance.mjs easy 0.3 3 & wait)
