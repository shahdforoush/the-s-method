# The S Method: client training app (installable web app)

A minimal black, white and pastel-gold app. Clients use it to receive their program, log sessions and track progress. It installs to the iPhone home screen, runs full-screen and works offline. There's no backend: each client's logs stay on their phone, and they send them back with **More → Send my log to coach**.

## Files
| Path | What it is |
|---|---|
| `index.html`, `styles.css`, `js/` | The client app (Today, Food, Plan, Programs, Progress, More) |
| `library/exercises.json` | Exercise library: each exercise has a `type` list, a main `muscle`, equipment, a cue and injury `flags` |
| `library/foods.json` | Built-in food list: about 12,600 USDA foods (public domain). Rebuild with `../tools/build-foods.py` |
| `js/nutrition.js`, `js/food.js`, `js/foodbank.js`, `js/barcode.js` | Calorie maths, Food tab, food search, barcode reader. Packaged foods come from Open Food Facts (ODbL, keep the credit on the Food tab) |
| `coach/`, `coach.html` | Forward to The S Method Coach, the coach workspace (a private page on claude.ai; source in `../coach-portal/`) |
| `programs/index.json` | General programs listed in the app's Import screen: `[{"file":"name.json","title":"…","subtitle":"…"}]` |
| `programs/*.json` | General program files only. **This folder is public: never put a client's program here** |
| `sw.template.js`, `manifest.webmanifest`, `icons/` | Offline support and home-screen install |

## Run it locally
```bash
ruby -run -e httpd app -p 8765
```
Then open http://localhost:8765.

## Put it online (needed before clients can install it)
Any static HTTPS host works, for example GitHub Pages, Netlify Drop or Cloudflare Pages. Don't upload `app/` directly. Build the published files with `ruby tools/release.rb 22` (the next number), which fills `release/`:
1. Upload the new `r22/` folder first and wait until every file in it is live.
2. Then upload the files in the root of `release/` (`index.html`, `sw.js` and the rest).
3. Leave older `r…/` folders and `js/` online, so phones that are mid-update still find their files.

Each release has its own folder because GitHub Pages ignores `?v=` and can serve a mix of old and new files for about 10 minutes.

## Send a program to a client

**General programs only:** a file in `programs/` can be opened with `https://<your-site>/?p=<file-name-without-.json>`, for example `?p=return-to-training-4-day`. Anyone can read these files.

**Client programs (packed inside a private link):**
1. Open https://shahdforoush.github.io/the-s-method/coach (The S Method Coach).
2. Open the client's program and tap **Send to client**.
3. Send by Gmail, text message, or copy the link. The program is carried inside the link's `#` fragment, which is never sent to the server.
4. The client opens it in Safari, taps **Share → Add to Home Screen**, and opens The S Method from the home screen.

To make a new program, copy `programs/return-to-training-4-day.json` and edit it (schema 2):
- Each day has `blocks`. A block has a `title` (Strength, Power, Hypertrophy, Functional…), a `format` (`straight`, or `superset` for 2+ exercises done back to back: shown as superset, triset or giant set), an optional `rest` in seconds (per round for supersets) and `items`.
- Each exercise item has `id` (use the library id so history and swaps line up), `name`, `sets`, `reps`, `kind` (compound or isolation sets the week's RPE target; functional has none), `track` (load, reps, time), and optional `pain` keys, `notes` (coach note shown to the client), `swap`, `alt`, `rpe` (overrides the week), `pct` (% of 1RM, e.g. `"75"` or `"72–77"`; uses `maxes` or the client's estimated max), `warmup` (`[{"pct":50,"reps":8}]`, % of the working weight), `tempo`, `rest` (seconds, straight sets), `byWeek` (`{"5":{"sets":4,"reps":"5","rpe":"8.5","pct":"82","note":"…"}}`), `priority` (+1 set in weeks marked `plus`) and `technique`, for example `{"type":"drop","drops":2,"fromWeek":7}` (also `restpause` and `myo` for myo-reps). Techniques are skipped in deload weeks.
- A day can have its own `warmup` list (`[{"phase","drill","dose"}]`); days without one use the program-level `warmup`.
- `{"rehab":"A"}` inserts the current phase of a rehab protocol.
- Weeks set `rpeCompound` / `rpeIsolation` targets and a set rule (`two`, `base`, `half`, `plus`).
- `maxes` maps exercise ids to 1-rep maxes for `pct` targets.
- `cautions` lists library flags (for example `grip`, `shoulder-ext`) that this client should be careful with. The swap picker and library mark those exercises with ⚠ and list them last.

Older schema-1 programs (a flat `items` list with RIR targets) still load: each exercise becomes its own block and RIR is shown as RPE.

## Programs clients build themselves
- `js/builder.js` is the workout builder (Programs tab, **Build a program**). It has the same options as the coach site and uses the exercise library plus the client's own exercises.
- Built programs are marked `own: true` with an `own-…` id and are stored only on the phone (`aurum.myprograms`, `aurum.exercises`). Programs from the coach can be loaded, swapped and reordered, but not edited or exported.
- `js/files.js` writes the Excel file and the PDF on the phone, with no outside library. Programs with non-Latin names get a PDF made of page pictures.
- **Save a copy to my cloud** hands a file to the phone's share menu; **Open a copy** reads it back through `js/clean.js`. There is no automatic sync, because that needs accounts.

## Security and privacy
- `js/clean.js` cleans every program link, program file and backup before it is stored. Send anything new from outside through it.
- `index.html` has a Content-Security-Policy that only runs the app's own scripts. Don't add inline scripts, trackers or third-party files. The only outside addresses allowed are the two Open Food Facts ones used for packaged foods.
- `privacy.html` and `terms.html` describe how the app really works. Update them when that changes.

## Notes
- iOS can clear website data for sites that aren't installed. Clients should install the app to the home screen and use it from there.
- To turn this into a native App Store app later, wrap it with Capacitor (needs Xcode and an Apple Developer account).

**Speed and updates (from r24):** the app opens from its saved copy at once; a new `sw.js` downloads the next release in the background and the page switches when nothing is in progress. The food and exercise lists are published under content-based names (`library/foods.<hash>.json`) by `tools/release.rb`; upload any new-named list and the `rN/` folder first, confirm they are live, then the root files. The worker refuses to install if `index.html` isn't from the same release.
