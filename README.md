# 🎄 Tinsel Trivia — Christmas Party Quiz

A multiplayer Christmas trivia party game. Host it on the TV, and everyone plays on their phones.

## Features
- **Host screen** with a game PIN and QR code. Players join on their phones with the PIN or by scanning the code.
- **10 characters rendered in 3D** (Santa, Twinkle the elf, Rudolph, Flurry the snowman, Snap the gingerbread man, Grumbles, Waddles the penguin, Bjorn the polar bear, Sprucy the tree and Major Nutty the nutcracker). Each player picks one, and it appears in the lobby, on the leaderboard and on the podium.
- 4 answers per question and a countdown timer (15 s by default). **Faster correct answers earn more points**, and answer streaks earn a bonus.
- Live leaderboard between rounds, and a final **podium for the top 3** with confetti.
- Snowfall, glowing string lights, wooden snow-capped signs, sound effects and a **Christmas music toggle** ("Jingle Bells" played by synthesizer, public domain).
- **Solo demo** against three computer-controlled elves.
- **Quiz editor (no coding needed):** create quizzes from scratch, add/edit/delete/reorder/duplicate questions, use 2–4 answers, mark one or more correct answers, set custom timers (5–240 s), set points (none, half, standard, double or custom), add images (upload, drag & drop or a link), choose difficulty, create and rename categories, and import or export quizzes. Everything saves automatically in the browser.
- **Preview** shows exactly what the TV and a phone will display. You can tap answers on the preview phone, and there's a **Play test** button.
- Two built-in quizzes (109 questions, easy to hard):
  - **Party Trivia Mix**: funny real facts, general knowledge, sports, games & TV, food and a few Christmas questions.
  - **Movies & Music Mania**: Marvel, blockbusters and animated hits from 2000 to 2026, plus Drake, Taylor Swift, Justin Bieber and pop hits.

## How to play
1. Open the site on the TV or laptop and choose **Host a Game**. Pick a quiz and options, then **Open Game Lobby**.
2. Players scan the QR code (or open the site and choose **Join a Game**), enter the PIN, pick a character and a nickname.
3. Press **Start Game**. Press **Space** or click **Next** between rounds, or turn on auto-advance.

## Run locally
```
node tools/serve.js
```
Then open http://localhost:8080. Any static file server works; there is no build step.

## How multiplayer works
The host's browser is the game server. Phones connect directly to it over WebRTC using [PeerJS](https://peerjs.com). PeerJS's free public broker is used only to find each other. So the game is just static files and runs on GitHub Pages, Netlify, Vercel or any web host. The TV and phones need internet access. Keep the host tab open during the game.

## Deploy (GitHub Pages)
Push this folder to a GitHub repository, then go to **Settings → Pages → Deploy from branch → `main` / root**. The site appears at `https://<user>.github.io/<repo>/`.

## Characters
The characters are modeled and rendered in Blender (EEVEE, with particle-hair fur) by `tools/build_characters.py`:
```
blender -b --factory-startup -P tools/build_characters.py -- assets/characters
```
That writes PNG renders. Convert them to `.webp` (for example with ffmpeg) to update `assets/characters/`.

## Notes
- Quizzes are saved in the host browser's local storage. Use **Export** to back them up or move them to another device, and **Import** to load them.
- Uploaded images are resized to at most 900 px so they fit in browser storage.
