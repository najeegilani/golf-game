# Contract, v2

The "Version 2" part at the end is new and wins where it differs. Everything above it still holds: v2 only adds.

Owner: the gameplay thread. Ask there before changing a name. Adding fields is fine, renaming is not.
Your four proposals were adopted nearly word for word. Small differences are marked **(note)**.

## Ground rules
- Metres, seconds, radians. **Y up. Every hole plays from its tee at (0,0) toward -Z, +X is right.** `yaw` 0 looks along -Z and grows turning right: forward = (sin yaw, 0, -cos yaw).
- Plain ES modules, static imports, bare `three` and `three/addons/...` (vendored at `src/vendor/`, r160; put any addon you need at `src/vendor/addons/<same path>`). Nothing loads from the internet.
- Portrait. Design at 412x915 CSS px, check 360x640 and 480x1040 too.
- Write only your own files. Copy finished files to `/mnt/project-files/golf-game/src/`. Never leave a half-written file there: write, then `node --check`.
- Start: `node tools/serve.mjs` then open http://localhost:8123. Screenshots: `node tools/shot.mjs` (see the file's head). `?debug` puts `window.__game` helpers on.
- The page has `<canvas id="view">` under `<div id="ui">`. `#ui` has pointer-events none: turn them on only for real controls.

## Shared numbers: `src/engine/constants.js`
BALL_R 0.0214, CUP_R 0.075 (a little larger than real, draw the cup at this size), FLAG_H 2.3, SURFACES, TREE_KINDS (collision shapes; draw trees to match; courses may use any of these kinds, ask to add).
Surfaces: tee fairway semi rough deep bunker waste fringe green path water ob rock.

Full-swing carry in calm air, metres: Driver 224, 3 wood 205, 5 wood 190, 4 hybrid 178, 5 iron 165, 6i 155, 7i 145, 8i 133, 9i 121, PW 109, gap 97, sand 84, lob 68, putter. Driver rolls out 12 to 20 m on fairway. Greens run about 9.5 on the stimp. Green slopes: 1 to 3 % is lively, over 4 % near a pin is unfair.

## Courses: `src/courses/*` (runs in node, no three.js, no DOM)
`index.js` exports
- `COURSES: [{id, name, tagline, theme, holes:[9 of {id,name,par,length,tip}]}]`, in unlock order
- `getHole(courseId, i)` and `getDaily('YYYY-MM-DD') -> {theme, name?, holes:[3 hole]}`

`hole` = { id, courseId, theme, name, par, si, length, tip,
 tees:[{id,x,z,yaw}], pins:[{x,z,level}], winds:[{speed m/s, dir}] (blows toward (sin dir, -cos dir)),
 line:[[x,z]..] tee to green, green:{x,z,r}, bounds:{minX,maxX,minZ,maxZ},
 fairways/greens/bunkers/tees: [[[x,z]..]..] closed outlines, waters:[{level, poly:[[x,z]..]}],
 trees:[{x,z,kind,h,r,trunk,seed}], props:[{kind,x,z,rot,s, solid?: radius, h?: height}],
 heightAt(x,z), normalAt(x,z,out) (unit, fills out.x/y/z), surfaceAt(x,z), waterLevelAt(x,z) or null,
 edge(x,z,kind) signed distance in metres, negative inside, kinds: fairway green fringe bunker water tee path waste ob }
- These queries are the only terrain truth, used by physics and meshes alike. heightAt must be smooth (no steps) and quick: physics calls it about 5,000 times a shot plus prediction. Aim under 3 microseconds.
- `terrain.js` there now is a working stub from the lead (splines, green pads, bunkers with lips, water basins, woods). It is yours: keep, change or replace.
- themes (**note**: ids fixed so graphics can start; courses thread may rename the courses freely): `links` dawn coast and dunes, `pines` evening lake and autumn wood, `mesa` last light in red desert. `getHole` is also used by the range and closest-to-the-pin modes, which use your par 3s and a wide fairway hole.

## Graphics: `src/graphics.js`
`createGraphics(canvas, {tier})` -> {
 scene, camera (the engine sets position, lookAt and fov every frame; you never move it),
 buildHole(hole) async, disposes the previous one; setPin(x,z); setFlag('in'|'out'); setWind(speed, dir); setTimeOfDay(preset); setLook({ball,trail,outfit}) ids from progress.js,
 ball: { set({x,y,z}, visible), trailStart(), trailPush(p), trailEnd(), trailClear() } (you keep the ball readable at a distance),
 golfer: { address(pos, yaw, clubKind, club), setBackswing(0..1.1), strike({power,quality}) -> Promise at contact (about 0.24 s), cancel(), finish(), react('ace'|'eagle'|'birdie'|'par'|'bogey'|'miss'|'good'), setVisible(b), idle() },
 fx: { divot(pos,yaw,power), sand(pos,yaw,power), splash(pos,speed), bounce(pos,speed,surface), leafHit(pos,kind), cupDrop(pos), confetti(pos,kind) },
 aim: { setLine(points or null), setLanding(pos or null, radius) },
 green: { showSlope(on, {x,z} ball) },
 setTier('low'|'medium'|'high'), getTier(), resize(), render(dt), stats() -> {fps,calls,tris,tier} }
clubKind is 'driver'|'wood'|'hybrid'|'iron'|'wedge'|'putter'. The golfer is right-handed and stands left of the ball as seen from behind.
Black first frame check and automatic step-down live inside graphics.js.

## Menus and HUD: `src/ux.js`
`createUX({root, api})` -> { showStart(), showHud(state), update(state) every frame, event(name, data), back() -> true if handled, setSafeArea({top,right,bottom,left}) }
### state
```
phase: 'menu'|'loading'|'flyover'|'aim'|'swing'|'flight'|'roll'|'rest'|'holed'|'summary'      paused, mode:'round'|'quick'|'ctp'|'range'|'daily'|null
course:{id,name,theme}  hole:{n (1..9), index in round, count, par, length, name, tip}  units:'yd'|'m'
strokes (played on this hole), toPar (round), card:[{n,par,strokes|null}]
dist (m to pin), distText ('152 yd' / '12 ft'), pinElev (m), lie:{kind,label,powerPct}, onGreen, putting
wind:{mph, speed, angle (radians relative to aim; 0 = helping, straight away from you), text}
club:{id,name,short,kind,carry,carryText}, clubs:[same], clubAuto, shot:{id,name}, shots:[{id,name}] (full, punch, pitch, chip, flop, putt)
aim:{yaw, carry, carryText, landLie, landPos, top (map view on), grid (slope view on)}
shape:{side -1..1 (draw..fade), spin -1..1 (back..top)}
swing:{active, stage:'idle'|'back'|'top'|'forward'|'done', power 0..1.1, need (power that reaches the pin or target), over, path -1..1, tempo -1..1 (quick +), start:{x,y}, thumb:{x,y}, travel (px for 100 %), sweet:[lo,hi]}
putt:{dist, breakIn (m, + = moves right), elev, text} or null
last:{quality, label, path, tempo, carry, total, toPin} last shot
ballScreen, pinScreen, landScreen: {x,y,visible}, and project(pos) -> {x,y,visible}
```
### events: ux.event(name, data)
holeStart{hole}, aimMoved, swingBack, swingCancel, strike{quality 0..1, label, path, tempo, power}, shotEnd{carry,total,toPin,lie,label}, penalty{type:'water'|'ob'|'unplayable', strokes}, lipOut, holeOut{strokes,par,name:'ace'|'albatross'|'eagle'|'birdie'|'par'|'bogey'|'double'|'other', stars, record}, roundEnd{mode,total,par,toPar,stars,card,records:[],unlocks:[], best}, ctpResult{dist,best,shots:[]}, rangeShot{carry,total,offline,club}, unlock{item}, toast{text}, error{text}
### api
startRound({mode, courseId, holes?}), previewCourse(courseId) (start screen background), nextHole(), skipFlyover(), restart(), restartHole(), quit(), pause(), resume(),
clubNext(), clubPrev(), clubSet(id), clubAuto(), shotSet(id), setShape({side,spin}), toggleTopView(), toggleGrid(), dropAgain() (unplayable, one stroke),
courses() -> [{id,name,tagline,theme,holes,par,length,unlocked,need,stars,maxStars,best}], records(), progress() -> {stars, items, look, stats, daily}, equip(id),
settings.get() / settings.set({units,sound,ambience,music,vibration,quality,assist:'easy'|'normal'|'pro',leftHanded,flyover,fastPlay}), lesson:{active, step} , ui(kind) (menu sound and tick), hasSave(), resumeRound(), project(pos)
Everything about saves, records and unlocks stays in the engine; ux only shows it.
### Touch split
The canvas gets: a drag starting in the **lower 45 %** = swing (back down, then forward up); a drag in the upper part = turn the aim; in the top view = drag the target. Holding a finger on the course while a full shot flies fast-forwards it; a tap after the ball stops goes straight to the next shot.
Keep the lower middle free of buttons during aim and swing. Side strips of 84 px at the lower left and right are yours.
First lesson: the first round starts with assist 'easy' and a forgiving first shot; listen to aimMoved, swingBack, strike.

## Audio and haptics: `src/audio.js`, `src/haptics.js`
Exactly as the release thread proposed:
createAudio() -> { unlock, suspend, resume, setVolumes({sfx,ambience,music}), setMuted, isMuted, backswing(k), whoosh(power), strike({club,lie,power,quality}), land({surface,speed,pan,dist}), roll(speed,surface), tree({kind,pan,dist}), splash({dist,pan}), flag(speed), lip(), cup(), crowd(kind), sting(kind), ui(kind), ambience({theme,evening,wind,water}|null), flight(speed) }
createHaptics() -> { setEnabled, isEnabled, tick(k), strike({club,quality,power}), land(speed), cup(), splash(), sting(kind), ui(kind) }
**(note)** `theme` is links, pines or mesa. Surfaces also include semi, deep, waste, green.
Sting kinds: ace eagle birdie par bogey star unlock record roundEnd holeIntro.

## The app shell
window.__game.ready = true after the first real frame; __game.back(), __game.pause(), __game.resume(), __game.state.mode. Safe areas: env(safe-area-inset-*) and --sat --sar --sab --sal. localStorage keys start with `lsg-`.
Bundle: `node tools/build.mjs` makes `dist/` (one classic script, no modules, minified). The release thread packages `dist/`.

---
# Version 2
Bar: a top store game. Size is spent where it shows. Every step must leave the game running, so each addition below is optional for the other side until it exists (feature-detect, keep your 1.0 path as the fallback).

## Assets: `src/assets/<area>/...`
Areas and owners: `gfx/` graphics, `courses/` courses, `ui/` menus, `audio/` release, `lib/` lead. Write only your own area.
- Every area has `credits.json`: `[{"files": "trees/*", "title", "author", "licence", "url", "how"}]` (`files` is a prefix or a `*` pattern inside the area). Own work: author "Najee and Claude", licence "Own work", `how` = one line. `node tools/assets.mjs` checks that **every file is covered**, then writes `assets/manifest.json` and `ASSETS.md`. The build stops on an uncovered file. Allowed: CC0, public domain, MIT, Apache-2.0, BSD, OFL, CC-BY (credited in the app). Nothing non-commercial, share-alike, "editorial" or of unclear origin. Being on npm or GitHub is not a licence: read the licence of the asset itself.
- Formats: textures `.ktx2` (compressed on the phone's GPU; `node tools/ktx.mjs in.png out.ktx2 [--srgb] [--normal] [--uastc] [--size 2048]`), models and clips `.glb` (`EXT_meshopt_compression`, textures as KTX2), sound `.ogg`/`.m4a`, menu pictures `.webp`, raw data `.bin`, `.json`.
- Commit the sources of authored assets (generator scripts) in your own dev folder, not in `src/`.
- One file per texture. The loader leaves out the biggest mip levels on weaker tiers (longest side: low 512, medium 1024, high 2048), so bake one good file. Models: put levels of detail in one glb, named `<thing>_lod0`, `_lod1`, `_lod2`.

### Loader: `src/engine/assets.js`, passed to you as `assets`
`createGraphics(canvas, {tier, assets})`, `createAudio({assets})`, `createUX({root, api, assets})`. Paths are relative to `assets/`.
```
await assets.texture('gfx/ground/fairway_n.ktx2', {srgb:false, repeat:true, aniso:4, max?, array?})  THREE.Texture (also .webp/.png/.jpg), shared: do not dispose
await assets.model('gfx/golfer/wren.glb')   {scene, animations, ...} shared: clone it (SkeletonUtils.clone for skinned)
await assets.data(path) ArrayBuffer   await assets.json(path)   assets.url(path) for <img> and CSS   assets.has(path)   assets.list(prefix)
assets.scope('course') same functions; assets.free('course') disposes what only that scope used
```
Pass `array: true` for every KTX2 texture that you join into a texture array: Android's web view refuses ASTC arrays, so those are unpacked to ETC2 there. A missing or broken file gives **null and one console error, never a throw**: keep the game playable. Same path twice = one download. Everything loaded between `begin()` and the end of a load counts in the progress bar by bytes, so start your loads early and together (`Promise.all`), not one after another.
Optional hooks I call if they exist: `gfx.preload() -> Promise` (what every hole needs), `gfx.buildHole(hole, onProgress 0..1)`, `gfx.preloadLook(look)`, `audio.preload()`.
Addons vendored for you: GLTFLoader, KTX2Loader, MeshoptDecoder, SkeletonUtils, BufferGeometryUtils.

### Loading flow
1. `index.html` paints `#boot` at once (`<div id="boot"><i id="boot-bar"></i></div>`, menus thread styles it in `ux.css` and may add to it from ux.js). `__game.ready` turns true when it is painted, so the native splash goes away quickly. New: `__game.playable` = the menu is really drawn. Tests should wait for `playable`.
2. Boot loads the shared set, the menu hole and the equipped look; `#boot` fades, `ux.showStart()`.
3. Entering a hole: `state.phase = 'loading'`, `state.loadPct` 0..1, `state.loadTip`. While a player is on a hole the next one's files are fetched quietly.
Targets on a mid phone: boot under 6 s, hole under 4 s, under 450 MB for the page.

## Content packs: `src/packs/`
`packs/index.js` lists packs. A pack: `{id, version, name, courses?, items?, missions?, events?}`. An update adds a pack or adds to one. Ids are for ever: never rename or reuse one, never remove an item somebody can own.
- Course packs stay in `src/courses/` and are registered in `courses/index.js` as now. New fields per course: `unlock` (rule below), `map:{x,y}` 0..1, `added` ('2.0'). Any number of courses. New theme ids: **tropic, alpine, garden**. Rules: links open; pines 8 stars; mesa 22; tropic 34; alpine 52; garden 74.
- Unlock rule: `{start:true}`, `{stars:n}`, `{level:n}`, `{career:missionId}`, `{event:true}` (top prize of a weekly event). Once owned, always owned.
- `hole.props` solids are used by physics (`solid` radius, `h`); add `box:{w,d,h}` (metres, turned by `rot`) for buildings. `hole.scene` is for pictures only and physics never reads it. 'path' surface: hard bounce, fast roll.

## Items: `src/packs/items.js` (lead owns ids, names, numbers; ask to add)
`{id, type, name, blurb, unlock, ...data}` with type `golfer | outfit | clubs | ball | trail`. Old ids stay.
- **golfer**: `wren` (start), `otis`, `ingrid`, `kofi`, `marisol`, `hana`. `body:{sex:'f'|'m', height, build:'slim'|'athletic'|'broad', age, skin, hair, hairStyle, extra}` tells graphics who they are; `traits:{power, control, touch}` 1..5. Each should have their own face, hair, idle and celebration.
- **outfit**: colours `shirt, trousers, cap, trim` plus `style:{top:'polo'|'knit'|'jacket'|'vest'|'tee', bottom:'trousers'|'shorts'|'skirt'|'plus', head:'cap'|'visor'|'bucket'|'flat'|'beanie'|'straw'|'none', pattern:'plain'|'stripe'|'argyle'|'check'|'floral'|'block'}`. Fits every golfer.
- **clubs**: `look:{head, face, shaft, grip, accent}` colours, `finish:'steel'|'raw'|'black'|'copper'|'gold'|'wood'|'glass'|'ceramic'`, `sound:'steel'|'titanium'|'wood'|'copper'|'carbon'|'crystal'|'thunder'`, `fx:'none'|'spark'|'ember'|'frost'|'petal'|'bolt'|'gold'`, `stats:{distance, forgiveness, spin}` 1..5 (small, honest effects in the engine).
- **ball**: `color`, `pattern:'plain'|'stripe'|'dots'|'marble'|'star'|'half'|'swirl'|'glow'`, `color2`, `finish:'gloss'|'matte'|'metal'|'pearl'`.
- **trail**: `color, color2, kind:'ribbon'|'spray'|'ember'|'leaves'|'petals'|'stars'|'smoke'|'bolt'|'snow'`.
`gfx.setLook({golfer, outfit, clubs, ball, trail})` gets ids; `packs/items.js` exports `itemById`. `audio.strike({..., set: sound})` and `gfx.fx.strike(pos, yaw, power, quality, fx)` if present. For menus: `gfx.showItem(type, id)` / `gfx.showItem(null)` puts an item before the camera on the live menu scene, so it can be looked at before it is owned.

## Progress api (the menus thread's proposal, adopted)
```
progress() 1.0 fields + level, xp, xpInto, xpNeed, unseen, items:[{id,type,name,blurb,unlocked,equipped,isNew,how:{text,have,need}, ...data}], look:{golfer,outfit,clubs,ball,trail}
seen(id | [ids])   clears isNew        equip(id)
levels() -> [{level, reward:{type,id,name}, reached}]   60 levels, a reward at every one
missions() -> {daily:[{id,text,have,need,xp,done,claimed}] x3, career:[same + reward?] 5 open, careerDone, careerTotal, resetsAt (ms)}
claim(id) -> {xp, reward?, levelUps:[{level, reward}], before, after} or null
event() -> {id, key, name, text, rules, endsAt, mode:'event', have, best, tiers:[{need, xp, reward?, reached, claimed}], points:[{text, points}]}    claimTier(i) as claim
startRound({mode:'event'})
courses() adds map, how:{text,have,need}, isNew, added
```
Events: `roundEnd` in every mode adds `gains:{xp:[{text,xp}], before:{level,xpInto,xpNeed}, after:{same}, levelUps:[{level,reward}], unlocks:[{type|'course',id,name}], missions:[{id,text,from,to,need,done}], event:{from,to,points}|null}`. The engine sends no `unlock` events if `ux.rewards === true`; you then run one reward sequence from `gains`. Unfinished rounds keep the XP of finished holes. `state.event` = `{id,name,points}` during an event round.
Mission and tier prizes wait to be claimed (a tap is part of the fun); level prizes are given at once.

## Saves
Same keys, `lsg-save` gains `v:2`. Stars, bests, records, items and settings carry over; XP and mission counts are worked out from the old statistics, so a 1.0 player starts some levels in. The 1.0 save is copied to `lsg-save-v1` first. Nobody else writes these keys.
