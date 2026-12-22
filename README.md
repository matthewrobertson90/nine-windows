# Nine Windows

A solitaire of glass and light, played in the browser on a phone or computer.

You guide three keepers through a night in a flooded cathedral. Fill the rows with coloured glass to wake nine sleeping windows, mend the shadows they cast, and light enough candles before anyone runs out of cards.

![Nine Windows](assets/share.jpg)

## Play

Open the GitHub Pages link for this repository. After the first visit it also works offline, and you can add it to your home screen.

To run it on your own computer:

```sh
npx serve .
```

Then open the address it prints. Opening `index.html` directly won't work, because browsers block modules loaded from a file.

## What's in it

- A guided first game and a twelve-chapter campaign, each chapter with its own rules
- A daily deal that is the same for everyone, with streaks and results you can copy
- Four difficulties, with pools of deals that a solver has already won at least once
- Hints that never look at hidden cards, unlimited undo, and automatic saves
- Touch, mouse and keyboard control

## Put it online

In the repository, go to **Settings > Pages**, choose **Deploy from a branch**, then **main** and **/ (root)**. There is no build step.

When you release a change, raise `VERSION` in `sw.js`. Otherwise returning players keep the old copy.

## How the code fits together

| File | What it does |
| --- | --- |
| `src/data.js` | Cards, windows, patterns and rules text |
| `src/engine.js` | The rules. Pure functions, no screen code |
| `src/solver.js` | Finds winning lines and powers hints |
| `src/modes.js` | Difficulties and campaign chapters |
| `src/game.js` | Input, animation order, menus and saves |
| `src/stage.js` | The WebGL scene and shaders |
| `src/layout.js` | Where everything sits on each screen size |
| `src/sound.js` | Synthesised music and effects |
| `tools/` | Scripts that made the art, the lighting and the deals |

Run the tests with `npm test`. If you change the cards or rules, run `node tools/seeds.js` to find a new set of winnable deals.

## Credits

Nine Windows is a fan-made homage to [Eternal Decks](https://boardgamegeek.com/boardgame/424981), designed by Hiroken and published by TRICKTAKERs GAMES. Its rules are adapted from that game. The art, music, words, card decks and code here were made for this project, and it is not affiliated with or endorsed by the designer or publisher. If you enjoy this, buy the original.

It uses [three.js](https://threejs.org) (MIT licence), Grenze Gotisch and Alegreya Sans (SIL Open Font Licence). Licence texts are in `vendor/` and `assets/fonts/`.
