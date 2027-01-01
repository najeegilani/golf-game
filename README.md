# Long Shadow Golf

A golf game for Android phones, played in the low sun of early morning and late evening. Pull back to set the power, swipe forward to swing.

## Download

**[Download LongShadowGolf.apk](https://github.com/najeegilani/golf-game/raw/main/downloads/LongShadowGolf.apk)** on the phone (Android 8 or newer), open it, and allow installs from the browser when asked.

Version 3.0.1, 217 MB, so use Wi-Fi.

**Coming from 2.0.1 or older: remove the old app first.** 3.0.0 and later are signed with a new key, so Android will not install them over the old one. Removing the old app erases its progress. From 3.0 on, the game tells you on the start screen when a newer version is out, and updates install over it with progress kept.

This version has been played on simulated Android 15 phones only, so how fast it runs on a real phone is not known yet. On a slow phone it lowers its picture quality by itself. If it misbehaves, please report the phone's model. The [last small version, 1.0.1](https://github.com/najeegilani/golf-game/raw/main/downloads/LongShadowGolf-1.0.1.apk) is still here. Android does not install an older version over a newer one, so remove the app first. That erases progress.

## What is new in 3.0.1

- The update card only appears on the start screen and closes when a round begins.
- Finer dust and pollen in the air.

## What is new in 3.0

- Cinematic light: soft bloom, sun shafts into the low sun, a film grade and fine grain (medium and high quality; the game turns it off by itself on a slow phone).
- Air you can see: sea mist, autumn leaves, desert dust, pollen, snow and petals, different on every course.
- The wind gusts during a shot, and the wind arrow shows each gust.
- A firm rolling ball can hit the flagstick and bounce off it.
- The ball spins backwards in flight.
- After each shot, a card shows carry, total, distance to the pin and the lie.
- The start screen says when a new version is out.

## What is new in 2.0.1

- The loading picture shows the course you are going to.
- Better hair on the golfers and better trees in the distance.

## What is new in 2.0

- Six courses: Saltmarrow and five more, each with its own land, light and sounds.
- Real scanned ground, rocks, plants and trees, and new golfers.
- Golfers, outfits, clubs, balls and trails to unlock, on a road of 60 levels, with missions, daily holes and events.
- Recorded golf strikes, crowds and landscapes, and new music.
- Stars, items and the round in progress carry over from 1.0.1.

The game is complete inside the app: no accounts, no ads, no tracking. It uses the internet for one thing only: reading a small file here (`downloads/latest.json`) to see if a newer version is out.

## What is where

| Folder | What it holds |
|---|---|
| `src/` | the game (three.js, plain ES modules) |
| `src/courses/`, `src/engine/` | the courses, and the ball flight, swing and scoring |
| `android/` | the Android app around it, its icon and its checks |
| `tools/` | packing, screenshots, simulated rounds |
| `docs/` | how the game is put together, and how to release it |
| `downloads/` | the signed app, stored with Git LFS, and version 1.0.1 |
| `audio-dev/` | the scripts that make the sound and music |

Run it on a computer with `npm install` and `node tools/serve.mjs`.

## Made by

Najee and Claude. Recordings, scans and models by many others are listed with their licences in [ASSETS.md](ASSETS.md). Fonts and three.js keep their own licences, which ship beside them.
