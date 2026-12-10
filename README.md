# Gaffer

An original browser football management game using real Premier League squads as of 8 December 2026.

## Play

**[Play Gaffer in your browser](https://lewisjisaac.github.io/gaffer/)**

Or clone the repo and open `index.html`. No build step or server needed. Progress saves in the browser automatically; use Club > Copy save code to back it up.

![Pick a shirt: the club picker, with all 20 Premier League clubs](docs/screenshots/start.png)

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/home.png" alt="Home screen with the next match, starting XI and league table"><br>Home: next match, your starting XI and the table</td>
<td width="50%"><img src="docs/screenshots/tactics.png" alt="Tactics board with formation, mentality and pressing controls"><br>Tactics: click two players to swap them, then set formation, mentality and pressing</td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/live.png" alt="Live match at half-time with commentary and other scores"><br>Live match: commentary, stats and scores from the other grounds</td>
<td width="50%"><img src="docs/screenshots/report.png" alt="Match report with scorers, stats and player ratings"><br>Match report: scorers, stats and player ratings</td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/table.png" alt="Premier League table with form"><br>League table, with rules marking the European and relegation places</td>
<td width="50%" align="center"><img src="docs/screenshots/phone.png" alt="Home screen on a phone" width="240"><br>Works on a phone too</td>
</tr>
</table>

The look takes its colours from your club: the header band, buttons and highlights all switch when you take a new job.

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

When you change the code, bump `VERSION` in `js/ui.js` and the matching `?v=` on the file links in `index.html`, so browsers fetch the new files instead of cached ones.
