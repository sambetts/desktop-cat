# Desktop Cat

A cartoon tabby that lives on your desktop (Electron, cross-platform).

<img src="assets/cat-lineup.png" width="788" alt="Desktop Cat's six built-in cartoon cats sitting in a row: Marmalade (ginger tabby), Midnight (black cat), Domino (tuxedo), Pebble (silver tabby), Mochi (Siamese) and Patches (calico).">

## Installing on Windows
- Run `Desktop-Cat-Setup-<version>.exe` (Windows 10 or later, 64-bit). It installs for you alone, without asking for an administrator, adds Start menu and desktop shortcuts, and starts the cat.
- The installer isn't signed, so Windows may say "Windows protected your PC". Choose **More info**, then **Run anyway**, if you trust where you got it.
- To update, run a newer installer over the top. Your settings and custom cats are kept, also when you uninstall; they're in `%APPDATA%\desktop-cat`.
- Tick **Start at login** in settings to have the cat waiting for you. Starting the app again while it's running brings the cat to the screen your cursor is on.

## Running from source
Requires Node.js 22.12+.

    npm ci
    npm start          # tray icon, or right-click the cat: cat, size, interest level, toys, settings
    npm run dist:win   # build the Windows installer into dist/ (electron-builder is fetched on demand)
    npm run dist       # the same for the system you're on
    npm run icon       # redraw the tray and app icons
    npx electron scripts/selftest.js   # smoke test (use xvfb-run --no-sandbox on headless Linux)
    npx electron scripts/selftest.js --multi-monitor   # simulated mixed-DPI four-screen regression test
    # add --part=core, --part=climbing, --part=activities, --part=company or --part=friends to run just that part

## Building the installer
- `npm run dist:win` works on Windows, and on Linux or a Mac with Wine.
- Raise `version` in `package.json` for each release; it names the installer. Leave `appId` alone, or Windows will treat the next version as a different app.
- `scripts/pack.js` fetches `active-win`'s Windows binding if it's missing, and stops the build if it doesn't make it into the app, because the cat would never perch on a window.
- To sign the installer, set `CSC_LINK` and `CSC_KEY_PASSWORD` for electron-builder.

## Installing behind a restricted npm registry
- The default install only needs `electron` and the optional `active-win`. `electron-builder` is not installed by `npm ci`; `npm run dist` downloads it with `npx`, so run packaging where the public npm registry is reachable.
- `package-lock.json` is generated with `npm install --min-release-age=30`, because some corporate feeds don't serve very new releases. Use the same flag when updating dependencies.
- `allowScripts` approves only `active-win`'s install script, which fetches its native binding from GitHub. If that fails, npm skips the optional package and the cat just won't perch on windows.
- Electron downloads its binary from GitHub on the first `npm start`.

## Behaviour
- Idle: sits, loafs, grooms, stretches, wanders, and naps when you're idle or at night (23:00–07:00). Before a nap it turns round a few times and kneads; it wakes with a stretch and a yawn, and washes after a meal.
- Interest slider (0 ignore everything → 4 play with everything) controls how often and how eagerly it reacts.
- Checks on you: walks to the cursor, notices typing (input with a still cursor), sizes up and jumps onto the top of your active window (needs `active-win`; optional), paces across it while you type (level 4), and knocks a cup off the window edge (level 3+).
- Toys from the tray: yarn ball, laser pointer (follows your cursor), food bowl (see Meals). A ball lying close by gets patted along with a front paw: paw up, a tentative tap or two, a proper bat, then after it to bat it again, now and then sending it flying. A ball that has stopped rolling further off gets stalked: belly low, a creep, a rear-end wiggle, then a pounce. If it misses, it grooms as if it meant to.
- Meals: each bowl is the next dish on the menu, kibble, then sardines, then salmon. The cat trots over (climbing down from a window or between screens if it has to), stands beside the bowl and eats it in five helpings, and what's in the bowl goes down as it does, to the last fishbone. The empty bowl is cleared away a few seconds later.
- Cardboard box: **Put out or clear away the box** in the menu drops one near the cat. It gives the box a sniff, hops in, and peers over the edge or ducks down out of sight. It springs out at a ball rolling past, gets out for dinner, and naps in there. You can lift the cat out of the box, or drop it in.
- Butterfly: **Let out a butterfly** in the menu, or wait for one to find its own way in. It flits between your screens and rests on floors and on top of the active window. The cat creeps up on it, leaps, and misses. If the cat sits still instead, the butterfly may land on its nose.
- Second cat: choose one under **Second cat** in the menu or in settings. The two touch noses, wash each other's ears, box, play tag, visit each other across your screens, share a bowl, and curl up together for a nap. Each can be stroked, picked up and given the box on its own. **Bring cat here** brings both.
- Presents: now and then, and sooner if you've just made a fuss of it, the cat finds a toy mouse, carries it over in its mouth, drops it by your cursor and looks pleased with itself.
- Break reminders: off unless you choose a time under **Remind me to take a break** in settings. After that long at the computer (three minutes without touching it counts as a break), the cat comes to the screen you're using, sits facing you and shows you a good stretch. Click it, stroke it or take a break, and it leaves you be. Ignore it, and it asks again in ten minutes.
- Christmas: from 1 December to 6 January the menu also has **Toss a bauble**, which the cat plays with like a ball.
- Batting at the cursor: wiggle the cursor right next to the cat and, if it is excited and interested enough (level 2+, much keener at 3–4), it bats at it with a paw. It never moves your cursor.
- Climbing: a playful cat climbs up and down the edges between stacked screens and up the side of a window too tall to jump onto, to reach a yarn ball or explore. A lazier cat sits below what it can't reach, tail twitching and chattering, and may eventually work up the courage. Climbing is rare at low interest and common at level 4. A climbing or leaping cat may pass in front of a taskbar.
- Body language: eyes follow what it's watching and go wide on the hunt, the tail twitches when it's hunting, it slow-blinks at a cursor resting quietly nearby, and at level 3+ it sometimes gets the zoomies, most often around dawn and dusk.
- Moves like a cat: it walks, trots and gallops with its own footfall for each, with planted paws that stay put on the floor. It leans into jumps and soaks up landings, turns round by way of facing you, head first and tail last, and every pose flows into the next. Its head, eyes and ears turn towards what it's watching.
- Stroke it: move the cursor back and forth over the cat. It leans in with its eyes shut, and if you keep going it may roll over for a belly rub. Overdo it and its ears go back and its tail lashes, then you get a gentle swat, or your cursor hugged and kicked. Stop when it has had enough and it slow-blinks a thank you.
- Pick it up: drag the cat with the left mouse button. It dangles from the cursor by its scruff and swings as you move, across any of your screens. Let go and it lands on its feet, on the floor or on top of the active window. A click is just a pat.
- Silent unless you turn on **Purr out loud when stroked** in settings. Reduced-motion settings freeze the decorative animation, slow blinks and zoomies, and a batting cat holds its paw out rather than swiping.
- Starts on the primary monitor. Supports stacked, offset and mixed-DPI monitors, keeps the full sprite above shorter-screen edges, and returns to the primary screen after display-layout changes.
- Right-click the cat for the same menu as the tray icon. The overlay lets clicks through everywhere except on the cat itself.
- Lost the cat? Right-click the tray icon and choose **Bring cat here** to summon it onto that screen.

## Cats and size
- **Settings… → Choose your cat** shows a gallery of built-in cats: Marmalade (ginger tabby, the default), Midnight (black), Domino (tuxedo), Pebble (silver tabby), Mochi (Siamese) and Patches (calico). The tray's **Cat** submenu switches between them as well.
- **Size** (tray or settings) runs from Tiny to Giant. Bigger cats walk, climb and jump further.
- **Build a cat…** in settings: pick colours for each part of the coat, with optional Siamese-style colour points. Make **Highlights & patches** darker than the fur for a calico's patches. Custom cats can be edited or deleted.
- **Share** saves a cat as a `.desktopcat.json` file and **Import a cat…** adds one, so cats can be passed to other people. The format is plain JSON:

      { "format": "desktop-cat.coat", "version": 1, "name": "Smokey", "description": "optional", "author": "optional",
        "palette": { "fur": "#5a5e66", "eyes": "#d9b43c", ... }, "points": { ... } }

  Palette keys are `fur`, `shade`, `markings`, `highlight`, `belly`, `outline`, `nose`, `eyes`, `pupil`, `glint` and `whiskers`, all `#rrggbb`. Missing colours fall back to the default cat's. Files from a newer version, or anything else that isn't a cat, are refused.

## Known limits
- No global click detection (would need a native hook such as uiohook-napi); the cat only notices clicks on itself.
- Wayland: always-on-top transparent overlay, cursor polling and active-window lookup are unreliable.
- The cat is drawn as vector art at your screen's own resolution: how it looks is in `renderer/cat-art.js`, its poses, gaits and the blending between them in `renderer/cat-motion.js`, food and toys in `renderer/props.js`, coats and the cat file format in `renderer/coats.js`, and behaviour in `renderer/cat.js`, with stroking and carrying in `renderer/hands.js`, the box and butterfly in `renderer/play.js`, break reminders and presents in `renderer/company.js`, the second cat in `renderer/friends.js` and the purr in `renderer/purr.js`.
- Other cat designs (Classic, Floof and Bean) are kept as prototypes in `design/prototypes/`. Open its `index.html` in a browser to see them animated next to the app's cat; `options.png` is the original comparison.
