# emberwords

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/joewashereERF/emberwords/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/joewashereERF/emberwords/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

EMBERWORDS is a Boggle-style word game with a twist that changes every decision: **ember tiles burn on a 12-second fuse**. Drag across adjacent tiles on a 6×6 grid to spell words (3+ letters, 3,375-word dictionary). Use an ember in a word and its letter scores ×2 while cooling every ember next to it; let one burn out and it explodes, destroying itself and all 8 neighbours. Wild ★ tiles stand for any letter, gold ◆ tiles double a letter's value, and chaining words within 8 seconds builds a combo up to ×2. Three rounds of 60 seconds, a power-up draft between rounds (Coolant, Wild Rain, Gold Rush, Double Word, Extra Time, Ember Shield), four feats to chase, and a 600-point target to win. Plain HTML/CSS/JS, no libraries, no network — open `game/index.html` and play.

## Run it

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000 in a browser
```

No build step. To reproduce the entry package locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22, standard library only).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
