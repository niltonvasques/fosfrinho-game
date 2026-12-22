# Fosfrinho, the web remake

A run-and-gun remake of the original libGDX game in this repository, for 1 to 4 phones or computers. No install and no game server.

## What came from the original

- The hero's red hair, blue shirt and green trousers, now with a real flame for hair that lights the way
- Purple night, black blocks with amber edges, five hearts, the grey door, the key and the teal gate
- Zombies, the Catazombie, and the way they fall to pieces
- The levels: `levels.py` reads `level-4.png` and `level-5.png` directly, and the other maps build on `level-2`, `level-5` and `level-6`
- Two players on the same Wi-Fi, now four, in co-op or versus

## Playing

| | Touch | Keyboard |
|---|---|---|
| Move | left stick | A D or arrows |
| Jump, and again in mid-air | flame button | Space, W or up |
| Kick off a wall | hold into the wall, jump | same |
| Roll | arrow button | Shift |
| Drop through a plank | stick down | S or down |
| Fire with auto-aim | hold the red button | J or X |
| Aim yourself | drag the red button | mouse |

On phones the game goes full screen when a match starts. iPhones do not allow that for web pages, so there, add it to the Home Screen.

Friends join with a 4-letter code (phones need internet to find each other, through the public PeerJS server) or by QR pairing, which needs no internet at all: just the same Wi-Fi or hotspot.

## Publishing with GitHub Pages

Settings → Pages → Deploy from a branch → `web-remake`, folder `/docs`.

## Changing it

    cd web
    npm install
    node build.mjs          # writes ../docs/index.html

Levels are text maps in `src/1-levels.js`, one character per tile. `node check-levels.cjs` explores each story level with the real physics and reports whether the key and the gate can be reached. `python3 levels.py` (needs Pillow) rebuilds the maps from the original PNGs and overwrites that file.

The page bundles PeerJS (MIT), qrcode-generator (MIT), jsQR (Apache-2.0) and the Lilita One and Rubik fonts (SIL Open Font License). All art and sound is drawn and synthesised in code.
