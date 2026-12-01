# Duffliders Bar

A full-screen drink menu for the Duffliders’ MyBar, built for the Holiday Hoedown and for an iPad in Safari. Guests get a big welcome and big buttons. The cocktail machine stays in **practice mode** until the board is actually connected.

The machine side is written up in [CONTROL.md](CONTROL.md). Short version: stock firmware 1.96 speaks Bluetooth, not Wi-Fi, and iPad Safari cannot open that Bluetooth connection. The app still builds the real command strings so they are ready. It does not pretend to pump.

## Open it on the iPad

The reliable way for the party is a small web server on a computer that is on the same Wi-Fi as the iPad. Settings and the uploaded photo stick, and you can add the page to the Home Screen.

From this folder:

```bash
python3 -m http.server 8741
```

On the iPad, in **Safari**, open `http://<that computer's address>:8741`.

Then:

1. Tap the Share button.
2. Tap **Add to Home Screen**.
3. Name it Duffliders.
4. Open it from the new icon so it fills the screen.

The manifest, the apple touch icon, and `apple-mobile-web-app-capable` are already in the page. Add to Home Screen is a Safari action. Chrome on the iPad will not install it the same way.

### One file, AirDrop, or Files

`single/duffliders-mybar.html` is the same app with the poster, fonts, and scripts inside the file. AirDrop that file to the iPad and open it from Files.

`python3 scripts/build-single.py` rebuilds it after you change the multi-file copy.

What `file://` will not do, honestly:

- **Bluetooth.** Live mode needs `https://` (or `localhost`) and a browser with Web Bluetooth. Safari has neither. Practice mode still works.
- **Add to Home Screen as a real app.** That wants the page served over http or https, not a file in Files.
- **Saved settings and photos.** Safari’s storage for `file://` is unreliable and can vanish when the tab closes. Use the small server above if the menu has to survive the night.
- **The service worker.** It only registers on `http:` and `https:`. Offline after the first visit is for the hosted copy.

The multi-file folder also opens if you AirDrop the whole folder and tap `index.html`. Relative scripts and the poster load. The storage warning is the same.

## What you can change without editing code

Tap the gear.

- **PIN** starts at `1212`. Hold the gear does nothing until you switch the lock to “Hold the gear” or “Unlocked.”
- Forgot the PIN on the iPad: on the lock screen, hold the sentence under the keypad for 8 seconds. It sets the PIN back to `1212`.
- **Welcome words** are the small line, the title, the subtitle, and the button. Defaults: “The Duffliders”, “Welcome to our home”, “What drink would you like?”
- **Photo:** Choose a photo. It is scaled down (long edge 1600, JPEG) and stored in IndexedDB on that iPad, with a `localStorage` fallback if IndexedDB refuses. “Use the Hoedown poster” clears it. A 12 megapixel camera roll picture is not stored raw.
- **Look:** Hoedown, Lodge, Midnight, Neon, plus accent / ink / paper, and four fonts. Slab and Rye ship in the folder (they work offline). Typewriter and System use fonts the iPad already has.
- **Drinks:** cards, or one drink per line. A star is something a person adds.

  ```
  Hoedown Mule | vodka 1.5, ginger beer 4, lime juice 0.75, mint *
  ```

- **Bottles:** eight rows by default, Pump 1 through Pump 8 (motors 0 through 7). Vodka, tequila, light rum, bourbon, triple sec, lime juice, cranberry juice, simple syrup. Stock firmware 1.96 has no separate 8-pump program; it always builds nine driver slots, and this build leaves the ninth off unless you raise Pumps in settings. A line ending in `*` is poured by hand. Put the ounces before the star and the menu shows them: `top with ginger beer 4 *` reads “top with 4 oz ginger beer”. A `splash grenadine *` step reads “a splash of grenadine (about ¼ oz)”. In the drink cards, the ounces box works for by-hand steps too. Drinks that need a bottle you do not have are grey, unless you turn off “Show drinks that are missing a bottle.”
- **Ask before pouring** is on. Turn it off if you want one tap.
- **Machine** is practice unless you explicitly pick Live Bluetooth. The command log shows the strings from [CONTROL.md](CONTROL.md). Milliseconds per ounce defaults to 10000 and is a guess, not a firmware value. Measure a pump before you trust it.

Reset the whole party setup is at the bottom of Settings. It clears words, menu, bottles, colors, and the photo.

## Shots and mocktails

- **Shots:** the drinks screen has tabs: Everything, Cocktails, Mocktails, Shots. Every named bottle gets a Shots card with **Single** (1 ½ oz) and **Double** (3 oz). A shot goes through the same confirm and pour screens as a drink. After any pour, **Add a shot** jumps to the Shots tab, so a guest can top a vodka drink with something else.
- **Mocktails:** five alcohol-free drinks ship with the menu: Ranch Hand Mule, Cranberry Kicker, Dusty Trail Limeade, Sundown Sipper, Cowpoke Shirley Temple. They pump only lime juice, cranberry juice, and simple syrup; the fizz is poured by hand, with an amount: 5 oz ginger beer, 3 oz ginger beer, 4 oz soda water, 3 oz orange juice, 5 oz ginger ale plus a splash of grenadine. A drink gets the "Mocktail · no alcohol" badge only when every ingredient is something known to be alcohol-free, so drinks you add are sorted the same way. Unknown ingredients keep a drink off the mocktail list.

## Short or Tall

Tapping a cocktail or mocktail asks **Short** or **Tall** with two big buttons. Shots skip this and stay Single or Double.

- **Tall** is the recipe as written on the menu: a highball, about 12 oz with ice, up to about 7 ½ oz of drink.
- **Short** is a rocks glass, about 8 oz with ice. Everything is scaled to **60%**: pumped amounts exactly, hand-poured “top with” amounts rounded to the nearest ¼ oz. A splash stays a splash. A Short Moscow Mule is about 1 oz vodka (0.9 exactly), ¼ oz lime juice, and top with 2 ½ oz ginger beer.
- The glass in the prep steps follows the size (“ice in a rocks glass” or “ice in a tall glass”). A drink with no glass step gets “Use a rocks glass” or “Use a tall glass”. The pour screen says “Moscow Mule · Short”.
- Settings → Guests → **Drink size** can skip the question: Always Tall or Always Short.

## Back up and restore

Settings → **Back up and restore**.

- **Save a backup** writes one file, `mybar-backup-YYYY-MM-DD.json`, with everything in Settings: words, look, drinks, bottles, PIN, machine options, and the uploaded photo (if there is one). On the iPad the Share sheet opens, so pick **Save to Files**, AirDrop, or Messages. Where sharing is not available, the file downloads, and a download link stays on screen.
- **Restore a backup** opens the file picker. Pick the `.json` file. The app checks that it is a MyBar backup, shows what is inside, and asks before it replaces the current drinks, bottles and settings, including the PIN. Then the page reloads with the restored setup.
- **Moving to the board:** set everything up at the GitHub Pages copy, save a backup, flash the MyBar, then open `http://mybar.local` and restore. On the board's own page the app talks to that board over Wi-Fi, whatever machine address was saved at GitHub Pages.
- A backup with no photo puts the Hoedown poster back.

## Where settings live

| What | Where |
|---|---|
| Words, theme, drinks, bottles, PIN, machine options | `localStorage` key `duffliders-mybar-v1` |
| Uploaded photo | IndexedDB database `duffliders-bar`, store `files`, key `background`. If that fails, `localStorage` key `duffliders-mybar-v1-photo` |
| Default poster | `assets/hoedown-bg.jpg`, also baked into the single-file HTML |

Clearing Safari’s website data for the page wipes both.

## The picture

`assets/hoedown-bg.jpg` is Kevin’s Hoedown poster, shown whole across the top of the welcome screen. The guest card sits underneath it, so the poster title stays readable. It does not include a date, a time, or a food list.

Settings → Photo still replaces it with any picture from the iPad library. “Use the Hoedown poster” puts this file back. If you swap the JPEG at `assets/hoedown-bg.jpg`, run `python3 scripts/build-single.py` again so the one-file copy picks it up.

## Menu that ships

Demo bottles, all marked Demo: bourbon, rye, vodka, spiced rum, cranberry juice, orange juice, ginger beer, lime juice, simple syrup.

The starter menu fits those eight bottles: Margarita, Cosmopolitan, Daiquiri, Whiskey Sour, Cape Codder, a lime Lemon Drop, and Sea Breeze, Moscow Mule, Tequila Sunrise, and Rum and Coke with a measured “top with” step (1 ½ oz grapefruit, 4 oz ginger beer, 2 oz orange juice, 4 oz cola). Toppers are sized so a 12 oz tall glass with ice does not overflow.

Menus saved before the toppers had amounts get the new wording on the next load, but only for built-in drinks that were never edited. A drink you changed keeps your version. The settings PIN is still 1212 until you change it.

## Practice pour

Pick a drink. If “Ask before pouring” is on, confirm. The glass fills, the ingredient names step through, and the screen says **Practice pour**. Nothing is transmitted. Cancel returns to the menu.

With “Show the pump command on the pour screen” on, each row also shows the motor string, for example `0-f-20000`.

## Project files

| Path | What it is |
|---|---|
| `index.html`, `css/app.css`, `js/app.js` | The page. No build step. Open `index.html` |
| `js/machine.js` | Command builder and Bluetooth / practice transports |
| `js/recipes.js` | Drink lines and bottle matching |
| `manifest.webmanifest`, `sw.js`, `assets/apple-touch-icon.png` | Home Screen |
| `single/duffliders-mybar.html` | One file, poster included |
| `CONTROL.md` | Firmware protocol, with links |
| `firmware-future/WIFI_API.md` | A Wi-Fi idea for later. Not on the board |
| `assets/OFL-Rye.txt`, `assets/OFL-AlfaSlabOne.txt` | Font licenses (SIL Open Font License) |
| `screenshots/` | iPad-sized shots of the welcome screen and the menu |

Check the command builder without a browser:

```bash
node scripts/self-test.js
```

## Screenshots

Welcome and the drink grid, at the two iPad sizes:

![Welcome, landscape](screenshots/welcome-1024x768.png)

![Drinks, landscape](screenshots/drinks-1024x768.png)

![Welcome, portrait](screenshots/welcome-768x1024.png)

![Drinks, portrait](screenshots/drinks-768x1024.png)
