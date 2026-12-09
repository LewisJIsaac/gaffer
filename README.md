# Gaffer

An original browser football management game using real Premier League squads as of 8 December 2026.

## Play

**[Play Gaffer in your browser](https://lewisjisaac.github.io/gaffer/)**

Or clone the repo and open `index.html`. No build step or server needed. Progress saves in the browser automatically; use Club > Copy save code to back it up.

## What's in it

- All 20 Premier League clubs for 2026/27, plus about 120 players from 16 top European clubs in the transfer market
- Seven formations, five mentalities and three pressing styles, with a click-to-swap tactics board
- Live matches with commentary, stats, other scores, subs and in-match tactic changes, or an instant result
- Transfers both ways (bids, counter-offers, wage demands, AI clubs doing their own business), injuries, suspensions, morale, form
- Board expectations and sackings, monthly awards, end-of-season awards, promotion and relegation, player development, youth intakes, multiple seasons

## Data

- `data/squads/*.json`: researched squads (one file per club, plus `overseas.json`)
- `tools/build_data.py`: rebuilds `js/data.js` from the squad files. Edit club reputations, budgets and name overrides at the top, then run `python3 tools/build_data.py`
- Ratings, values and wages are the game's own estimates. Clubs promoted in later seasons get generated players.

## Code

- `js/engine.js`: game logic with no DOM (match engine, transfers, season flow)
- `js/ui.js`: rendering and the live match loop
- `css/style.css`: styles
