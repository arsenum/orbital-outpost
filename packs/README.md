# Packs

The game itself has the rules, towers, enemies, maps, graphics, sound and the crew's battle comments. Everything else is a pack: a folder in `packs/` with a `pack.json` and its videos. To add a pack, put its folder here and run `python3 tools/packs.py .` in the game folder. It checks every pack and rebuilds the list in `packs/index.json`. No code changes. A pack with a mistake is left out of the game, and the browser's console says why.

    packs/index.json            the installed packs with version, format and size, written by tools/packs.py (the order is the order in the menu)
    packs/<id>/pack.json
    packs/<id>/clip-<clip>.mp4  someone talking, 384 px square
    packs/<id>/film-<name>.mp4  a full-screen film

A pack is data only, never code. A pack with a mistake in it is left out, and the rest of the game still works. Check one with `node tools/check-pack.js packs/<id>`.

## pack.json

Always: `"format": 1`, `"id"` (the folder's name: a-z, 0-9 and -), `"title"`, `"about"` (one sentence). Every other part is optional, so a pack can hold a whole story, only films, only comments or only names.

| Part | What it adds |
| --- | --- |
| `missions` | A story. Each mission: `name`, `map`, `coins`, `hp` (enemy strength, 1 is normal), `fresh` (towers that are new), `waves`, `intro`, `radio`, `outro`, `orders` |
| `tools` | Towers the player has from the story's first mission, besides `fresh` |
| `epilogues` | Two texts (lists of paragraphs) for a record that has no text of its own: the first or second choice at the end |
| `records` | The archive of that story: `[missions finished first, who, title, kind, [paragraphs]]`. New ones go at the end, because the read ones are remembered by position |
| `films` | `{"<name>": {"slot", "title", "captions": [[second, who, words]], "record", "from"}}`. Slots: `before-N`, `after-N`, `ending-0`, `ending-1`, and `tale` for a short film that can play before any mission once `from` missions are finished |
| `cast` | New characters: `{"<key>": {"name", "role", "hue", "idles": ["idle-<key>"]}}` |
| `clips` | The clips in this folder, without `clip-` and `.mp4`: `line-<lineId>` for a story line, `line-<lineId>-2` for another version, and any idle loops and comments. A line without a clip is shown as text |
| `comments` | More versions of the crew's comments: `{"chat": [{"clip", "who", "words"}]}`. They play in every story, so they should give nothing away. A version may have `with` (who must be on the call), `after` (clips that were heard before) and `then` (`[{"clip", "who", "words"}]`: the others answer, one after another) |
| `names` | A person the crew can call by name: `{"codes": ["<name code>"], "lines": {"wave": [{"clip": "wave-for-<code>", "who": "marsh", "words": "Here they come, {name}."}, ...]}}`. The game puts the name in the place of `{name}`. Use one pack for each person and never write the real name in it. The code comes from `nameKey` in players.js |

- A scene line is `[who, words, camera, [enemy, how many], choice]`. Camera: `station`, `world`, `gate` or `tower`. Only the first two are always needed. A choice is `[[button, [lines]], [button, [lines]]]` and can stand once, in the last mission's `outro`.
- `radio` is `{"<wave>": [who, words]}`. `orders` is `[[before which wave, who, tower, words, "up" for an upgrade]]`.
- A wave is a list of `[enemy, how many, seconds between them]`.
- The crew is in every story and needs no `cast` entry: `marsh`, `tam`, `pip`, `claudia` (the station's computer) and `keeper`. The first four can also ask for towers. Claudia belongs in every story, as Arsen asked.
- Maps: Ringed giant, Lava world, Black hole, Earth orbit (the exact names are in `MAPS` in sim.js). Towers: blaster, cryo, missile, laser, bay, layer, ram, repair, mine. Enemies: scout, fighter, tank, carrier, boss, rock, chunk, shard, ice, comet.
- Progress, stars, the saved battle, the choice at the end and read records are kept for each story.

## Going live

`node tools/release.js . <empty folder>` makes the folder that goes live. It joins the clips of each pack into a few files (`reel-1.mp4`, with the places in the live pack.json under `reels`), because the live page may hold only 512 files. Always edit the separate clips here, never the reels.
- A mission may carry `lessons`: a decision in front of a wave, never the first or the last one. Two of the crew argue for different towers, the player picks and places one for free, guesses which of two enemies will come closest, and looks back afterward. Each lesson: `wave`, `replaces` (the orders for those waves are left out), `plans` (two of `{who, tower, why, say, picked}`), `ask`, `hint`, `guess` (`{of: [enemy, enemy], ask, right, wrong, tie}`), `safe`, `hurt`, `better`, `same`, `both`, and optionally `challenge` (`{doubts: [line, line], reasons: [[text, text], [text, text]], swap, held}`): after the pick someone, usually Claudia, doubts that plan, and the player gives one of two reasons or changes plans. `swap` is said after a change, `held` when the kept plan lost nothing. A doubt must be true, and both reasons must be good ones. Everything spoken is `[who, words]`, with a clip `line-<lineId>`. Both plans must be able to win, and nobody ever says "wrong".

## Claudia's comments

What Claudia says in battle is a pack of its own, `packs/claudia`. `tools/versions.py` makes it from `variants.json`. The game never plays one of these clips twice for the same player. It remembers them per player on the device, and she stays quiet when nothing new fits. Her lines in a mission's story play again when the mission is played again.

## Praise for good choices

The game notices these choices (choices.js) and plays the cue, if it has videos in `variants.json` or in a pack's `comments`. The words must stay within what the game knows. It praises only the player's own ideas, never a tower the crew asked for, and at most once in 45 seconds.

| Cue | What the player surely did |
| --- | --- |
| `goodspot` | Put a tower on the free asteroid from which it reaches the most of the flight path |
| `goodtool` | Built the first laser with ice, comets or armor here or in the next wave, or the first missiles with rocks or a big group |
| `goodslow` | Built the first cryo pod with fighters or many scouts here or in the next wave |
| `goodrepair` | Built the first repair bay with ice asteroids here or in the next wave, or with a frozen tower |
| `goodmine` | Built a mining rig before wave 3 |
| `goodupgrade` | Upgraded their best placed tower when a new small one was possible too |
| `goodsave` | Lost a cell or had a tower frozen in a wave, and answered at once with credits kept from before it |
| `goodwait` | Saved credits over at least one wave for something they could not afford before |
| `goodguard` | A tower near the station, there before the wave, stopped an enemy just in front of it, and nothing was lost |
| `goodmix` | Has four different kinds of tower |
| `goodchange` | Lost core cells in one wave, changed something, and lost none in the next |
| `goodown` | Left Claudia's request open, built something else, and lost nothing in that wave |
| `goodclean` | Lost nothing in a wave of eight or more, from wave 3 on |
| `goodretry` | Got past the wave that beat them last time on this mission |
