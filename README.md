# Snowball Apocalypse
*An RDG Interactive Christmas Special*

**Peace on Earth has been temporarily suspended.**

## Playing the game

Open the [Christmas game](https://netpunk80-create.github.io/snowball-apocalypse/?v=18) on a phone in portrait orientation. Tap **Start** to watch the RDG dragon’s Christmas opening and Gary’s first Christmas with sound, or tap **Skip** to go straight to the title. You can also skip during the intro. Tap **Play** and choose a difficulty. On your first game in this browser, a short animation shows both moves before Round 1. Watch it or tap **Skip**. Replay it anytime from **Play → How to play**. The game remembers this choice in browser storage when available.

Flick from the snowball toward an opponent. A longer drag helps choose between nearby targets. Tap your snow wall as an incoming snowball gets close. One duck can block several snowballs. You can throw again as soon as you come back up. The pause menu includes separate music and voice levels and a captions switch. A mouse works too.

The five rounds have 6, 8, 10, 12 and 10 targets. Each ordinary hit earns 100 points. Three hits on the player end the game. At “FINISH THIS!” tap or flick anywhere on the field. The throw always lands, earns 500 points and knocks an opponent out for the rest of the match. Santa opens the fight and appears in every round. The first four finishers randomly select someone else. The fifth always buries Santa. The Christmas greeting appears after a win or loss. Play again resets the score and brings everyone back.

The five finishing throws are Rocket Blast, Spring Fling, Ice Breaker, Warp Speed and Avalanche. The music fades out for each throw. Watch for one last little snowball at the end of Santa’s avalanche.

After each finisher the opponent speaks from the snow pile. Gary replies about 60% of the time. The first win on this browser always ends with the full Christmas exchange. Subsequent wins draw from seven Santa endings. The “You’re fired” ending always plays all three lines. Clearing site storage resets the first win. Open **Play → Hear the cast** for the original **Snowed out** chapters. Select **Gary · Taunts** to hear the six opponents call him by name, or **Santa · You’re fired** to play the new ending. Listening here leaves the first win intact.

The announcer introduces each round before the first opponent appears. A win triggers “Victory!” before the final exchange so the cast can close with the Christmas greeting. “Defeat!” plays after the third hit. The voice slider controls the announcer and cast.

## Running locally

Serve this directory over HTTP, for example with `python -m http.server 8000`, and open [the local game](http://localhost:8000/). The relative audio requests require a web server.

## GitHub Pages

1. Extract this archive. Put the contents at the top of the repository so `index.html`, `game.js`, `style.css`, `.nojekyll` and `assets/` sit together. Keep the lowercase filenames. Commit to the branch you want to publish, normally `main`.
2. In the repository, open **Settings → Pages**. Choose **Deploy from a branch**, select **main** and **/(root)**, then save. If the branch has a different name, select it instead.
3. When deployment finishes, use the published Pages address from Settings. Open it on a phone, check the greeting and try a throw and a block before sharing. Anyone with the public link can play.

[GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

All paths are relative. No dependency install, build command, server-side code, external APIs, keys or third-party assets are required. The source PNG archive can stay off the website. The game uses Canvas 2D, Pointer Events and optional Web Audio. Use a current browser. The game itself does not collect names or submit scores.

## Art direction and changes

See [ART-DIRECTION.md](ART-DIRECTION.md). The opening movie and poster live in `assets/intro/`. The supplied logo, title artwork, heart and pause graphics live in `assets/ui/`. The six dizzy poses and snow heap are in `assets/finale/`. The two music loops, announcer and five special throws are in `assets/score/`. The Play and sound controls, score panel, aim guide and falling snow are drawn by the interface. To edit the greeting, change the text in the end function in `game.js`. Both endings are signed by Colleen & Russell Graves.
