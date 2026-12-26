# Packs

The game itself has the rules, towers, enemies, maps, graphics, sound and the crew's battle comments. Everything else is a pack: a folder in `packs/` with a `pack.json` and its videos. To add a pack, put its folder here and run `python3 tools/packs.py .` in the game folder. It checks every pack and rebuilds the list in `packs/index.json`. No code changes. A pack with a mistake is left out of the game, and the browser's console says why.

    packs/index.json            the installed packs with version, format and size, written by tools/packs.py (the order is the order in the menu)
    packs/<id>/pack.json
    packs/<id>/clip-<clip>.mp4  someone talking, 384 px square
    packs/<id>/film-<name>.mp4  a full-screen film

A pack is data only, never code. A pack with a mistake in it is left out, and the rest of the game still works. Check one with `node tools/check-pack.js packs/<id>`.

## pack.json

Always: `"format": 1`, `"id"` (the folder's name: a-z, 0-9 and -), `"title"`, `"about"` (one sentence). Every other part is optional, so a pack can hold a whole story, a new crew member, only films, only comments or only names.

| Part | What it adds |
| --- | --- |
| `missions` | A story. Each mission: `name`, `map`, `coins`, `hp` (enemy strength, 1 is normal), `fresh` (towers that are new), `waves`, `intro`, `radio`, `outro`, `orders` |
| `tools` | Towers the player has from the story's first mission, besides `fresh` |
| `epilogues` | Two texts (lists of paragraphs) for a record that has no text of its own: the first or second choice at the end |
| `records` | The archive of that story: `[missions finished first, who, title, kind, [paragraphs]]`. New ones go at the end, because the read ones are remembered by position |
| `films` | `{"<name>": {"slot", "title", "captions": [[second, who, words]], "record", "from"}}`. Slots: `before-N`, `after-N`, `ending-0`, `ending-1`, and `tale` for a short film that can play before any mission once `from` missions are finished |
| `cast` | New characters: `{"<key>": {"name", "role", "hue", "idles": ["idle-<key>"], "crew", "called", "thanks"}}`. The last three are optional, see "A new crew member" |
| `clips` | The clips in this folder, without `clip-` and `.mp4`: `line-<lineId>` for a story line, `line-<lineId>-2` for another version, and any idle loops and comments. A line without a clip is shown as text |
| `comments` | More versions of the crew's comments: `{"chat": [{"clip", "who", "words"}]}`. They play in every story, so they should give nothing away. A version may have `mission` (`["<pack id>", 3]`: only in that mission, and before the general ones), `with` (who must be on the call), `after` (clips that were heard before) and `then` (`[{"clip", "who", "words"}]`: the others answer, one after another) |
| `asks` | What a crew member answers when the player uses "Ask the crew": `[{"id": "stamps", "asks": ["what are stamps for"], "says": [{"clip": "otto-stamps", "who": "otto", "words": "..."}]}]`. `asks` holds a few ways to say the question; the game understands others by itself. An `id` that already exists (`joke`, `hello`, `who`, `nofit` ...) adds this person to that topic. Put the clips in `clips` too. An answer without a clip is shown as text |
| `names` | A person the crew can call by name: `{"codes": ["<name code>"], "lines": {"wave": [{"clip": "wave-for-<code>", "who": "marsh", "words": "Here they come, {name}."}, ...]}}`. The game puts the name in the place of `{name}`. Use one pack for each person and never write the real name in it. The code comes from `nameKey` in players.js |

- A scene line is `[who, words, camera, [enemy, how many], choice]`. Camera: `station`, `world`, `gate` or `tower`. Only the first two are always needed. A choice is `[[button, [lines]], [button, [lines]]]` and can stand once, in the last mission's `outro`.
- `radio` is `{"<wave>": [who, words]}`. `orders` is `[[before which wave, who, tower, words, "up" for an upgrade]]`.
- A wave is a list of `[enemy, how many, seconds between them]`.
- The crew is in every story and needs no `cast` entry: `marsh`, `tam`, `pip`, `claudia` (the station's computer) and `keeper`. The first four can also ask for towers. Claudia belongs in every story, as Arsen asked.
- Maps: Ringed giant, Lava world, Black hole, Earth orbit (the exact names are in `MAPS` in sim.js). Towers: blaster, cryo, missile, pulse, sling, boost, laser, bay, layer, ram, repair, mine, mind (brainwasher), forge (Cosmic Forge). Enemies: scout, fighter, tank, carrier, boss, rock, chunk, shard, ice, comet.
- Progress, stars, the saved battle, the choice at the end and read records are kept for each story.

- A mission may carry `guest`: someone near the station who does not like noise. `{name, limit, need, scared, close, away}`. `limit` is the noise it can bear at one time, `need` the quiet seconds of battle until it is all the way there. Each kind of tower has a noise from 0 to 3 while it fires (`NOISE` in sim.js), and the build cards show it. Too much sends the guest back, and quiet brings it closer again. It is never hurt, and stars do not depend on it. `scared` is a line for the first loud moment. `close` or `away` (lists of lines) comes in front of the outro, depending on where the guest is at the end. Scene lines may use the camera `guest`. The only look so far is a little whale.
- A mission may carry `asks`: questions between waves, never after the last. `[{after, set, before, line, options: [{label, value, then, radio}]}]`. `after` is the wave, `line` the question as `[who, words]`, `then` the lines that follow an answer, and `radio` lines for later waves of this battle, as in a mission. The answer is kept for the story under the name in `set`, and `guest.memory()` gives all of them.

## Going live

`node tools/release.js . <empty folder>` makes the folder that goes live. It joins the clips of each pack into a few files (`reel-1.mp4`, with the places in the live pack.json under `reels`), because the live page may hold only 512 files. Always edit the separate clips here, never the reels.
- A mission may carry `lessons`: a decision in front of a wave, never the first or the last one. Two of the crew argue for different towers, the player picks and places one for free, guesses which of two enemies will come closest, and looks back afterward. Each lesson: `wave`, `replaces` (the orders for those waves are left out), `plans` (two of `{who, tower, why, say, picked}`), `ask`, `hint`, `guess` (`{of: [enemy, enemy], ask, right, wrong, tie}`), `safe`, `hurt`, `better`, `same`, `both`, and optionally `challenge` (`{doubts: [line, line], reasons: [[text, text], [text, text]], swap, held}`): after the pick someone, usually Claudia, doubts that plan, and the player gives one of two reasons or changes plans. `swap` is said after a change, `held` when the kept plan lost nothing. A doubt must be true, and both reasons must be good ones. Everything spoken is `[who, words]`, with a clip `line-<lineId>`. Both plans must be able to win, and nobody ever says "wrong".

## A new crew member

A character can join the call in every story, from a pack without missions:

```json
{ "format": 1, "id": "crew-otto", "title": "Otto joins the crew", "about": "The mail robot comments on your battles.",
  "cast": { "otto": { "name": "Otto", "role": "Mail carrier", "hue": "#e0533d", "idles": ["idle-otto"], "crew": true, "called": ["Otto"],
    "thanks": ["Delivered to the right address.", "A different address. Also fine.", "A bigger parcel!"] } },
  "comments": { "wave": [{ "clip": "otto-wave-1", "who": "otto", "words": "Many visitors. None of them has a stamp." }] } }
```

- `"crew": true` puts them in the Crew list, off the call. The player adds and drops them like everybody else, and the game remembers it.
- `called` lists the names others use for them (otherwise the first word of `name`). A clip that names someone who is off the call does not play.
- `thanks` holds three lines (built on the marked spot, built elsewhere, upgraded). With it they can ask for towers in a story's `orders`. Each line's clip is `line-<lineId>`.
- `comments` uses the cues in clips.js: wave, lastwave, clear, praise, firstbuild, corehit, corelow, leak, comet, ice, rocks, carrier, frozen, boss, bossdown, escape, needtowers, needupgrade, needmissile, needcryo, needlaser, needmine, needlayer, chat, win, lose. The game checks that a cue is true when the clip starts. Keep the words within that.
- They can answer others and be answered in exchanges (`then`), with everybody who speaks listed in `with`.
- A listening loop is needed, with closed lips. All clips of one character begin and end on the same picture as the loop.
- If a story introduces them, that story's pack has them in its own `cast` too. There they call in by themselves, whether they are on the call or not.
- About 30 comments, spread over many cues, make a good start, because no clip plays twice for a player. That is about 3 MB on the live page.

## No repeats

The game never plays a battle clip twice for the same player. It remembers them on the device, also between visits. When nothing new fits, nobody speaks, and the most important moments are written as text. Radio lines of a story are spoken once and written the next time. The scenes before and after a mission play again when the mission is played again.

## Claudia's comments

What Claudia says in battle is a pack of its own, `packs/claudia`. `tools/versions.py` makes it from `variants.json`.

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

## Crew conversations: two packs

`packs/crew-talk` (from `scenes.json` and `clips/`) is on the web page and in the iPad app. The page is full, so later conversations go into `packs/crew-talk-app` (from `scenes-app.json` and `clips-app/`), which only the iPad app has. `tools/versions.py` builds both, `tools/release.js` leaves the second one out unless the word `talks` is added. Both feed the same comments, so the game treats them as one list.
