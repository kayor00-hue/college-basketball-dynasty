# College Basketball Dynasty

A fictional college basketball career and program-management game made with Phaser 4. All schools, players, and game data are fictional. Career progress is saved locally on the device.

## Game modes

- **Player Career:** Create a player, choose a school, train attributes, use NIL-funded camps, advance through simulated games, and track season stats, awards, reputation, and career history.
- **Coach Dynasty:** Choose a Division I, II, or III program; manage its roster and lineup; recruit fictional 1–5-star players with NIL funds; train the team, set tactics, simulate games, follow standings, and play the division tournament.
- **Separate saves:** Player Career and Coach Dynasty have independent save slots and resume routes.

Games are simulated and produce results and box scores; there is no controllable, real-time on-court basketball mode. Animated match highlights and the other features listed below are planned, not currently implemented.

## Visual direction

The interface uses a 16-bit sports pixel-art look, with dark navy, basketball orange, white, cool gray, and gold accents. Player portraits, team badges, the ball, arena stands, and court artwork are rendered from local code. The layout adapts to phone and wide-screen panels.

## Runtime

This is a zero-build web game. `index.html` loads the vendored Phaser 4.2.1 runtime and `src/main.js`; game modules use native JavaScript ES modules. There is no `package.json`, bundler, or CDN dependency. The game is designed to run from a static web host that serves the project files, or from FreeMilk's **Run** button.

## Source map

- `src/main.js` — Phaser setup and scene registration.
- `src/scenes/` — menu, player creation, career management, setup, results, and settings screens.
- `src/engine/` — fictional player/team models, season simulation, and career rules.
- `src/data/teams.js` — fictional program data.
- `src/art.js`, `src/court.js`, `src/ui.js` — generated pixel artwork, arena graphics, and shared interface helpers.
- `src/state.js` — local save data.
- `styles/main.css` — full-screen game surface and matching form styling.
- `vendor/` — bundled Phaser and Lucide symbols with their license files.

## Planned features

1. Player-career championship tournament.
2. Recruiting battles and the transfer portal.
3. Animated match highlights.
4. Awards ceremony and record book.
5. Coach staff and facility upgrades.
6. Player transfer and pro-draft decisions.
