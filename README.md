# Gabby Yo Games

A playful home for games in progress, starting with **Flying Dragon**. Built with React, TypeScript, and Vite.

## Get started

Install Node.js, then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build, run `npm run build`.

## Neon Rivals prototype

Run the development server with `npm run dev`, then open the URL printed by Vite and visit:

```text
http://localhost:5173/?game=platform-fighter
```

You can also use the **Neon Rivals** card on the home page. The pre-match lobby lets you select either prototype fighter, choose a generated-code look, pick one of three backdrops, and build a custom platform layout. If port 5173 is already in use, use the alternate URL printed by Vite.

## Neon Rivals controls

The complete roster, stages, items, systems, and milestone plan are documented in [PLATFORM_FIGHTER_GAME_PLAN.md](./PLATFORM_FIGHTER_GAME_PLAN.md).

- Choose **1 Player vs Bot** or **2 Players** in the lobby.
- Bot levels: **Easy** has slow reactions, low movement speed, and no shield decisions; **Normal** reacts faster; **Hard** reacts and attacks more often. Difficulty can be changed during a match.
- Available arenas: **Skyline Swap**, **Canopy Lab**, and **Magma Works**, each with its own scenery and platform layout.
- Four generated-code looks are available for each player. Choose **Blue Bot** or **Red Ninja** separately for each player.
- Select **Open sandbox builder** to enter a separate map-making room. Add ledges, bridges, blocks, and steps from the parts bin, then drag pieces around the gridded arena. **Save arena & return** saves it locally; enable **Use my layout** and start a match to play it. Layouts save in this browser (up to 12 pieces). Fine dimensions are still available in the lobby's optional editor. **Back to lobby** leaves your edits saved but does not enable them unless you chose **Save arena & return**.
- Select the backdrop, fighters, looks, and match mode in the lobby, then click **Start match**. Use **Change setup** to return to the lobby.
- A fighter loses one stock when damage reaches 200%. Punches, attacks, and blast zones both award or remove stocks normally.
- Player 1: `A` / `D` move, `W` jump/double jump, `F` light/aerial attack, `G` heavy attack, `S` shield, `C` aerial, `V` dodge, `H` grab.
- Player 2: arrow keys move/jump/shield, `K` light/aerial attack, `L` heavy attack, `N` aerial, `M` dodge, `O` grab.
- `Esc` pauses and resumes. `R` restarts. The in-game Pause and Restart buttons are also available.

## Workshop Basin physics sandbox

Open the local Vite URL at `?game=physics-sandbox`, or select **Workshop Basin** from the game shelf. Spawn any of the ten physics props or add another helper bot. Try the five tools (Grab & move, Freeze, Eraser, Pulse, Repair), pause and change simulation speed, and use Undo/Redo, Save/Load, Reset, or Clear all. Right-click-drag pans the camera; the mouse wheel zooms.

This is the first playable sandbox milestone. It includes a single workshop map, generated placeholder art, basic Arcade Physics, a patrol bot, and a small tool set. Vehicles, connections, advanced material reactions, and the other planned game modes are not implemented yet.

## Flying Dragon badges

Select **Badges** on the game screen to see the score goals and their dragon token rewards. Reach a goal in a single flight to earn its badge and tokens automatically, once per badge. Badges and tokens are saved in your browser. Opening the badge screen pauses an active flight.

## Deploy to GitHub Pages

Push to the `main` branch to build and deploy the site. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The published site will be available at <https://gabbyyocode.github.io/games/>.
