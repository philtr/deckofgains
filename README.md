# Deck of Gains 💪📈

Welcome to **Deck of Gains**, the app that turns a deck of cards into your personal trainer. Forget spreadsheets and boring routines—this is where fitness meets chaos and card tables. Whether you’re here to spice up your workouts, dominate your fitness tribe, or just prove how rugged you are, **Deck of Gains** has you covered.

The casino theme is the default and is applied on the first render, while saved or URL-selected themes are restored immediately during startup.

**NOTE:** Almost everything you see here is AI-generated. I make no guarantees of code quality or correctness!

## What It Does 🎲

1. Draw cards from a virtual deck.
2. Each card assigns an exercise and reps based on its suit and value:
   - **♥️ Hearts**: Jumping Jacks
   - **♠️ Spades**: Squats
   - **♦️ Diamonds**: Pushups
   - **♣️ Abs**: Abs (and yes, the reps are doubled because we’re savage like that).
3. Complete all the exercises in each round, then keep drawing until the deck is done.
4. **Last round?** Draw 8 cards and do TWO sprints, because why not?
5. When the deck is done, it’s BURPEE TIME. Keep going until your soul leaves your body (or the clock says 30 minutes, whichever comes first).

## The Rugged Theme 🪓🔥

You think you’re hardcore? You’re not rugged enough until you hit **Deck of Gains** with the `#theme=rugged` fragment (the classic `?rugged=true` link still works for your old bookmarks). This mode transforms the app into something that looks like it crawled out of a Viking gym.

Here’s what the **Rugged Theme** brings:

- A dark, smoky background to remind you of the battlefield of gains.
- Fiery orange and gold highlights that scream, "I EAT BURPEES FOR BREAKFAST."
- Hover effects on cards so epic they might just make you flex involuntarily.
- `Tektur` for rugged display elements like headings, buttons, cards, and rep counts.
- `Google Sans Code` for rugged copy and controls so the setup and workout details stay readable.

Activate the **Rugged Theme** and prove you’re ready to enter the tribe of legends.

## How to Use 🛠️

1. Open the app in your browser.
2. **Add to Home Screen** for a full-screen experience (especially on iOS).
3. Hit "Draw Cards" and let the pain begin.
4. Once the deck is done, share a thumbs-up or thumbs-down rating and, if you want, send written feedback. Skip hides this prompt for three months. Then hit "New Set" to start over with the same theme and settings—or collapse in glory.
5. Want to switch it up? Add `#theme=plain` for the minimal look or `#theme=rugged` for the warrior’s playground (the legacy `?rugged=true` still works).
6. On landscape tablets and larger screens, the drawn cards stay on the left in a 2x2 grid while the rep summary sits on the right in its own 2x2 grid with oversized counts that scale with the tile size, the exercise name underneath, and zeroes shown for any exercise not in the current draw.
7. Your configuration _and_ active workout are mirrored in the URL fragment (after `#`), so refreshing the page or sharing the link drops you—and your unsuspecting friends—right back into the current round. Suits are shortened to `h/s/d/c` codes to keep those links lean, invalid card values are ignored when restoring state, auto-draw resumes from the `autoRemainingSeconds` value when present, and your latest configuration is cached locally so it comes back on a plain reload (URL settings still win).
8. Want real-time sync across devices? Use the "Create or join a group" box to enter a room name, or add `#room=YOURCODE` to the URL. Everyone in the same room stays in lockstep, and the server state is treated as the source of truth when a room is present. Hitting "New Set" in a room resets the room state for everyone. The sync host defaults to `http://localhost:4000` when running on localhost/127.0.0.1, otherwise it uses `https://sync.deck.fitness`, and you can override it with `#sync=https://your-sync-host`. If the sync server health check (`/healthz`) fails, the sync controls are disabled.

URL state stays in the browser: fragments are omitted from page requests to the web server. Combine settings with `&`, for example `#theme=plain&auto=1&autoIntervalSeconds=90`. Legacy query links still load and are replaced with fragment links in the address bar; their first request necessarily includes the old query, but subsequent reloads use the fragment. Fragment values take precedence when both formats are present. Campaign parameters such as `utm_source` stay in the query string. Group sync still sends workout state to the selected sync server when you join a room.

To run it locally with Node:

```sh
npm run dev
```

Then open `http://127.0.0.1:8000/index.html`.

## Auto-Draw & Sound FX 🎧

- Toggle **Auto-Draw** from the configuration screen to automatically draw the next hand for you. The controls live inside the **Mode** section and the interval picker only appears when auto-draw is enabled, letting you set minutes and seconds (defaulting to 2 minutes 30 seconds) without fussing over decimals.
- A live countdown appears on the **Draw Cards** button whenever auto-draw is active, so you know exactly when the next hand will hit.
- Every draw now rides the same clean **whoosh** sound effect. Pull four cards and you'll hear four whooshes; pull eight and the audio ramps up to match with each whoosh spaced just enough apart to land distinctly.

## Analytics & Privacy 📊

Deck of Gains uses a self-hosted Umami instance to understand whether people start, progress through, resume, and complete workouts. Analytics pageviews represent the setup and workout screens instead of every URL state update. Workout state, deck contents, sync hosts, and room names are excluded from analytics URLs and custom-event data; standard `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, and `utm_content` values are retained for campaign attribution.

After a finite workout, the app can collect a thumbs-up or thumbs-down rating. Selecting a rating sends that choice to Umami. Written feedback is only sent when the user submits the feedback form. After a rating, feedback submission, or skip, a cookie hides the prompt for 90 days.

The app stores a random anonymous browser identifier in `localStorage` under `deckOfGains:analyticsId` so repeat use can be measured across visits. It contains no account or profile information. Clearing the site's browser data resets the identifier, and browsers with Do Not Track enabled neither create the identifier nor send app-managed analytics.

Umami also samples session replays and heatmaps. Form inputs are masked, the group-join area is excluded from recording, and recordings are used to diagnose interaction and layout issues. Core Web Vitals are collected to monitor real-world loading, responsiveness, and visual stability.

On Netlify, `/analytics/*` is proxied to the configured Umami service without a build step. During local development, an unavailable Umami client is replaced by a console adapter that logs pageviews and events with the `[Deck of Gains analytics]` prefix. On other hosts, initialization emits one warning and disables tracking when Umami is unavailable.

## Why This Exists 🤔

Because working out should be fun. Or at least unpredictable. Or, at the very least, rugged.

Fitness doesn’t have to mean monotonous reps and boring routines. It should feel like a fight scene from a medieval epic. Or a high-stakes poker game where the stakes are your quads. Whatever you envision, **Deck of Gains** is here to spice up your sweat sessions.

## Pro Tips 🧠

- **Short on time?** Sprint harder.
- **Don’t skip abs.** You’ll regret it later.
- **Feeling heroic?** Rugged Theme is your calling.
- **Need focus?** Plain Theme keeps things clean and calm.
- **Invite friends.** Nothing says "bonding" like screaming through burpees together.

## License 📜

Deck of Gains is MIT-licensed. That means it's free to use, free to share, and always free to bring the pain. Just don’t blame us for your DOMS (Delayed Onset Muscle Soreness)

**Now stop reading and start sweating.**

## F3 Terminology

Use the **Standard / F3** slide switch in the top right of workout setup to use F3
names across the app. Standard is on the left; F3 is on the right. The switch plays
a short click when changed by mouse, touch, or keyboard:

| Standard | F3 |
| --- | --- |
| Jumping Jacks | Side Straddle Hops |
| Squats | Squats |
| Pushups | Merkins |
| Abs | Big Boy Sit-ups |
| Start Workout | Start Beatdown |
| New Set | New Beatdown |
| Create or join a group | Create or join a PAX |

Setup and feedback text also use “beatdown” in place of “workout.” Round labels,
Draw Cards, and room labels stay the same. The footer email is `firewall@ptx.sh`
in F3 mode and `forge@ptx.sh` in standard mode. Rep counts and multipliers do not change;
clubs still default to 2×. F3 wording works with casino, plain, and rugged themes.
The configuration panel is wider on large screens so longer exercise names fit on
one line.

Visit `/F3` or `/f3` to open the app with F3 terminology enabled. Both shortcuts
preserve other URL settings and campaign parameters.
Use `#terminology=f3` to enable it in a link, or `#terminology=standard` for standard
wording. Legacy `?terminology=...` links still load and migrate to the fragment. The choice is saved with your configuration and kept when starting a new
set. URL configuration takes priority over saved settings. Shared workout rooms
sync the terminology choice for all participants. Older configurations use standard
wording.

App wording lives in `scripts/terminology.js`. Add shared text to the standard
dictionary and F3 wording to its overrides; missing F3 overrides use standard text.
