# Long Shadow Golf

A golf game for Android phones, played in the low sun of early morning and late evening. Pull back to set the power, swipe forward to swing.

## Download

**[Download LongShadowGolf.apk](https://github.com/najeegilani/golf-game/raw/main/downloads/LongShadowGolf.apk)** on the phone (Android 8 or newer), open it, and allow installs from the browser when asked. While this repo is private, sign in to GitHub in that browser first.

To update, install the newer file over the old one. Progress is kept.

The game is complete inside the app: no internet permission, no accounts, no ads, no tracking.

## What is where

| Folder | What it holds |
|---|---|
| `src/` | the game (three.js, plain ES modules) |
| `src/courses/`, `src/engine/` | the courses, and the ball flight, swing and scoring |
| `android/` | the Android app around it, its icon and its checks |
| `tools/` | packing, screenshots, simulated rounds |
| `docs/` | how the game is put together, and how to release it |
| `downloads/` | the signed app |

Run it on a computer with `npm install` and `node tools/serve.mjs`.

## Made by

Najee and Claude. Fonts and three.js keep their own licences, which ship beside them.
