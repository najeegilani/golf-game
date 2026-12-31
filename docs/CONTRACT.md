# Contract, v1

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
