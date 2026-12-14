# Sigil Blessing

A small phone-first website. A person chooses a symbol of care, writes one line, traces the symbol with a finger, flicks it upward, and shares a short video or picture with someone they love.

It is a symbol of care, not a medical treatment. It does not claim to heal anyone.

There is no account, no server, no analytics, and no payment. The site can be opened from a folder on your computer, or hosted later as a plain static site. This copy is not published anywhere.

## What you need

- A computer with a recent browser (Safari 17 or newer, or a current Chrome, Edge, or Firefox)
- [Node.js](https://nodejs.org) version 20 or newer. On the download page, choose the version marked LTS. The installer is enough. You do not need to write code.

## Run it on your computer

### Mac

1. Install Node.js from https://nodejs.org if you have not already. Open Terminal to check. You can open Terminal from Applications → Utilities → Terminal. Type the line below and press Return:

   ```bash
   node -v
   ```

   You should see a version starting with `v20` or higher. If the command is not found, close Terminal, install Node.js, and open Terminal again.

2. Unzip the project if it arrived as a zip file. Remember the folder. It is the folder that contains `package.json`.

3. In Terminal, type `cd` followed by a space. Do not press Return yet. Drag the project folder from Finder onto the Terminal window, then press Return. The command will look similar to this:

   ```bash
   cd /Users/you/SigilBlessing
   ```

4. Install the project's libraries. This talks to the internet once. It does not publish the app.

   ```bash
   npm install
   ```

5. Start the app:

   ```bash
   npm run dev
   ```

6. Terminal prints a local address, usually `http://localhost:5173`. Open that address in Safari or Chrome.

7. To stop the app, click the Terminal window and press Control+C.

### Windows

1. Install Node.js from https://nodejs.org. Leave "Add to PATH" checked.
2. Open the project folder in File Explorer.
3. Click the address bar, type `cmd`, and press Enter. A command window opens in that folder.
4. Run:

   ```bash
   node -v
   npm install
   npm run dev
   ```

5. Open the `http://localhost:5173` address that appears.
6. To stop the app, click the command window and press Control+C.

### Open it on an iPhone

The phone and the computer must be on the same Wi-Fi.

1. With the project folder open in Terminal or the command window, stop any running copy (Control+C), then run:

   ```bash
   npm run dev:phone
   ```

2. In the output, find a line that starts with `Network:` and an address like `http://192.168.1.20:5173`.
3. Type that address into Safari on the iPhone. Do not use `localhost` on the phone. `localhost` means "this device," so on the phone it would point at the phone itself.
4. If the page does not load, the computer's firewall may be asking to allow Node. Allow it on private networks.

In iPhone Safari you can use Share → Add to Home Screen. The icon is a simple original mark. The app still opens as this website. It does not go through the App Store.

## How to use it

1. **Choose.** Tap a sigil in the gallery. Each card holds the symbol in a round frame, with its name underneath. The first visit shows one hint line: "Tap a sigil."
2. **Who it is for.** Type a name. On Chrome for Android you can instead pick one contact. The optional line can be one of the three short blessings, or your own words, up to 60 characters.
3. **Draw.** The rite pauses on its own: set an intention, then a three-second breath, then the circle, then the symbol, then a short seal. Trace the circle clockwise if you can. The other direction is still accepted. Then follow the faint path. The light gets brighter when your finger stays near the path. You cannot fail the rite.
4. **Cast.** Flick upward on the symbol. It lifts away. The app makes a short portrait video, or a picture if the browser cannot record video. Tap **Share** to hand it to Messages, WhatsApp, Telegram, or another app.

The name "For …" stays at the top after you leave the name screen. Sound and the language button stay at the top. **繁** switches to Traditional Chinese. **EN** switches back. Mute is the speaker button.

## Checks you can run

In the project folder:

```bash
npm test
```

That checks the tracing score, clockwise detection, flick detection, the five sigil files, and the wording rules. You should see all tests passed.

```bash
npm run build
```

That prepares a finished site in a new `dist` folder. You can upload that folder later to a static host such as GitHub Pages. Do not upload it until you mean to. Nothing in this project publishes itself.

## Placeholders to replace

These files are original stand-ins, made for this project. They are not copied from another app.

| File | What it is | What to do |
| --- | --- | --- |
| `public/audio/ambient-loop.wav` | An original 36-second Zen loop: sparse singing-bowl and temple-bell tones, with quiet space between them. | Replace the file only with a loop you have the rights to use. Keep the same file name, or change the path in `src/audio.ts` (search for `ambient-loop.wav`). |
| `public/favicon.svg` | A simple cyan circle on a night background, used as the browser icon. | Replace it with your own icon if you want a different mark. |
| `public/icons/apple-touch-icon.png` | The picture used if someone adds the site to an iPhone home screen. | Replace it with a 180×180 picture of your own. |

Chimes, the seal bell, and the whoosh are generated in the browser in `src/audio.ts`. There is no sound file for them.

Titles and labels use Oxanium and Share Tech Mono, both freely licensed (SIL Open Font License) and bundled with the page. Chinese characters fall back to a Traditional Chinese font already on the phone, such as PingFang TC or Noto Sans TC. These are not fonts from a film or a game.

## Background sound

The loop under the rite is original Zen music made for this app. You hear a mallet strike, then a singing bowl or a brighter temple bell that rings and thins out, then a stretch of quiet before the next one. The pitches are a calm pentatonic set (D, G, A, then a brighter C). There is no steady hum underneath. It is synthesized in `scripts/make-placeholder-assets.py`. It is not a copied recording, and the screens do not give it a special name. The mute button silences it. It stays under the chimes and the whoosh.

The file is 36 seconds, 22,050 Hz, stereo, 16-bit. A short crossfade joins the end to the start so the loop does not click. The page plays that buffer on repeat. If the file cannot load, the page falls back to the same sparse bells generated live, still stopped by mute.

To regenerate the loop and the home-screen icon:

```bash
python3 scripts/make-placeholder-assets.py
```

## Add a sigil

You do not add a screen. Add one JSON file in `src/sigils/data/`. Copy an existing file and change it. Keep at most about 8 anchor points so the path stays easy to trace. Use `0` to `1` coordinates, with `0,0` at the top left. Set `smoothing` to `0` for sharp notches and closer to `1` for a curve. Set `pack` to `starter` so it appears. Give it the next `order` number.

Then run `npm run dev` again. The new card shows up in the row.

`src/sigils/packs.json` already has a second pack marked `future-purchase`. The app ignores it. That slot is for a later one-time pack. There is no purchase code, and there must not be a subscription.

The sixth card, "Their name," is built from the name you type. It is a stem with notches inspired by Ogham, including a simple pattern for Chinese characters. It is a personal gesture, not a historical spelling.

## How the rite decides

**Tracing.** The glowing path is turned into many close points. A point counts as covered when your finger passes within a soft band around it. Easier symbols use a slightly wider band. The narrowest band is still about a fingertip wide on a phone. The score is mostly "how much of the path you covered," plus "how close you stayed." The glow brightens as the score rises. Covering about two-thirds of the path finishes the stroke. If you have clearly tried and not covered that much, "This mark is enough" lets you go on. Nothing locks you out.

**Clockwise.** The circle's direction is the sum of the turns around its center. On the screen, top then right then bottom then left is clockwise. A very short stroke is left undecided, so a tiny wiggle does not nag you. Counterclockwise shows the line "Clockwise is traditional. Your circle still counts." The circle is kept.

**Flick.** The app looks at the last moment of the gesture. It has to move upward, travel at least 72 pixels, and move at least 0.45 pixels per millisecond, within about 40 degrees of straight up. A slow drag or a sideways swipe does not cast. After one try that does not qualify, "Let it go" appears. That button is also available to VoiceOver and keyboard users from the start, so the rite is not gesture-only.

**Video.** The shared film is 720×1280 (a 9:16 portrait), 6.5 seconds, 30 frames per second. The browser encodes H.264 MP4 when it can. Otherwise it records WebM. Otherwise it saves a PNG still of the casting. The film shows the circle opening, the symbol leaving like a comet, the name, the blessing line, and the disclaimer.

## Privacy

Nothing is sent to a server, because there is no server. The app does not have an account, analytics, or ads.

The name, the blessing, and the drawing stay in the page's memory until you leave or tap "Send another." Language and mute are not stored after you close the tab.

Contacts: the site never asks to read the whole address book. On browsers that support the Contact Picker API (Chrome on Android), a button lets you pick one contact's name. Other browsers, including iPhone Safari, show a name field instead. See the note on that screen.

Sharing uses the phone or computer's own share sheet (`navigator.share`) with the video or picture and the blessing text. If the browser cannot attach a file, the app downloads the file and copies the words so you can attach them yourself in Messages, WhatsApp, or Telegram. The app does not talk to those services directly.

## Language

English and Traditional Chinese (`zh-Hant`) are both included. If the browser's language starts with `zh`, the site opens in Traditional Chinese, including for Simplified Chinese settings, because that is the translation prepared here. All blessing lines were written for this app.

The disclaimer on every screen is: "A symbol of care, not a medical treatment." In Traditional Chinese: "這是關懷的象徵，不是醫療。"

## Known limits

- There is no native iPhone app in this folder. This is the website.
- iPhone Safari cannot offer the one-contact picker. The person types the name. That is a browser limit, not a permission the site requests.
- A flick's share sheet usually has to open from a tap. After the symbol flies, tap Share. Headless or desktop browsers often download the file and copy the text instead.
- Vibration works on many Android phones and does not work on iPhone.
- The video depends on the browser. MP4 was produced in desktop Chrome during development. An older browser gets a picture.
- The background sound is the original Zen loop described above.
- The name sigil is inspired by Ogham notch-writing. It is not a manuscript transcription.
- Dynamic Type is respected by using the browser's text size, and the drawing board has a text alternative button. Very large text on the draw screen can feel tight because the board stays on one screen.
- The layout is aimed at a phone width. On a wide monitor it sits in a column in the middle.

## Next stage

1. **Native iOS.** A SwiftUI app can keep this same rite, use the system contact picker, and use the system share sheet. This website is the working version to try first.
2. **A Taoist-inspired pack.** Only after consultation with someone who knows that tradition. New symbols would be added as JSON files, described as inspired by that art, and never presented as an authentic fu. The reserved pack id is `future-fu` in `src/sigils/packs.json`. It is hidden.
3. **Android.** The website already runs in Chrome, including the one-contact picker. A native Android app can come later.
4. **Paid packs, if you ever want them.** One-time purchase only. The pack file has a place for that. No store is built, and a subscription does not belong in this app.

## Project files

```
index.html                  The page
package.json                Commands: dev, test, build
src/main.ts                 Starts the app
src/app.ts                  The four screens and the rite
src/styles.css              Night-city panels, neon type, rain and HUD chrome
src/audio.ts                Drone, chimes, whoosh, vibration
src/catalog.ts              Loads sigils and hides future packs
src/name-sigil.ts           Stem drawn from a name
src/geometry.ts             Curves and even points along a path
src/tracing.ts              Tolerance band and score
src/clockwise.ts            Clockwise detection
src/flick.ts                Upward flick detection
src/scene.ts                Drawing and the 9:16 film frames
src/export.ts               MP4, WebM, or PNG, then share or download
src/i18n.ts                 English and Traditional Chinese
src/locales/                The words on the screens
src/sigils/data/            The five starter symbols
src/sigils/packs.json       Free starter pack, and a hidden future pack
src/*.test.ts               The checks described above
public/audio/               The placeholder loop
public/favicon.svg          Browser icon
public/icons/               Home-screen icon
scripts/make-placeholder-assets.py
```

## Assumptions

- This is a website, so there is no Apple bundle id.
- It targets current mobile browsers, including iPhone Safari 17 and newer.
- Latin text uses the bundled Oxanium and Share Tech Mono faces. Chinese uses a font the device already has.
- The ambient loop is original Zen music: sparse bowls and one temple bell, with space between strikes. The home-screen icon is a generated mark.
- A sixth card, "Their name," is included. The original brief called that optional.
- "Let it go" is the accessible way to cast when a flick is not possible. The flick itself still has a minimum distance and speed.
