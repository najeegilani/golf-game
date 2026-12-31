# Long Shadow Golf

A golf game for Android phones, played in the low sun of early morning and late evening. Pull back to set the power, swipe forward to swing.

## Download

**[Download LongShadowGolf.apk](https://github.com/najeegilani/golf-game/raw/main/downloads/LongShadowGolf.apk)** on the phone (Android 8 or newer), open it, and allow installs from the browser when asked. While this repo is private, sign in to GitHub in that browser first.

Version 2.0.1, 207 MB, so use Wi-Fi. To update, install the newer file over the old one. Progress is kept.

This version has been played on simulated Android 15 phones only, so how fast it runs on a real phone is not known yet. On a slow phone it lowers its picture quality by itself. If it misbehaves, please report the phone's model. The [last small version, 1.0.1](https://github.com/najeegilani/golf-game/raw/main/downloads/LongShadowGolf-1.0.1.apk) is still here. Android does not install an older version over a newer one, so remove the app first. That erases progress.

## What is new in 2.0.1

- The loading picture shows the course you are going to.
- Better hair on the golfers and better trees in the distance.

## What is new in 2.0

- Six courses: Saltmarrow and five more, each with its own land, light and sounds.
- Real scanned ground, rocks, plants and trees, and new golfers.
- Golfers, outfits, clubs, balls and trails to unlock, on a road of 60 levels, with missions, daily holes and events.
- Recorded golf strikes, crowds and landscapes, and new music.
- Stars, items and the round in progress carry over from 1.0.1.

The game is complete inside the app: no internet permission, no accounts, no ads, no tracking.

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
