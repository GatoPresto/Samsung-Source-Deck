# Architecture

## Files

```
AGENTS.md                 entry point for agents
README.md                 user-facing setup (outdated, see AGENTS.md "Known gaps")
.gitignore                build/, .DS_Store, packaging temp files, app/youtube-config.js
.agents/                  project memory (this folder)
app/                      the Tizen web app (this folder is what gets packaged)
  config.xml              widget manifest, app id, privileges
  index.html              markup, <link>s to css/, <template>s, <script type="module" src="js/main.js">
  icon.png                app icon (512x423 PNG with alpha), referenced by <icon> in config.xml
  sources.js              optional user config (window.sourceDeck: dlna[], streams[])
  youtube-config.js       YouTube OAuth client id/secret (git-ignored; youtube-config.example.js is committed)
  css/
    base.css              layout, typography, buttons, .cur cursor, header, status, spinners
    tiles.css             source thumbnails (strip + .tile)
    overlays.css          media browser / Arrange / theme picker lists, YouTube login screen
    feed.css              YouTube feed rows (avatars, videos)
    fades.css             edge fade masks for the three scrolling rows
    themes/<key>.css      one file per theme: main[data-theme=KEY] look + .tile[data-theme=KEY] thumbnail
  js/                     native ES modules (see below)
design/icon.svg           source artwork of the app icon (fan of four themed cards + play card)
build/                    generated .wgt packages (git-ignored)
```

- App id `SrcDeck001.SourceDeck`, package `SrcDeck001`, profile `tv-samsung`, `required_version` 7.0.
- Privileges in `config.xml`: `tv.window`, `internet`, `systeminfo`, `application.launch`, `application.info`,
  `developer.samsung.com/privilege/network.public` (for `webapis.network.getIp()`), plus `<access origin="*">` so
  XHR to LAN servers is allowed.
- `index.html` loads `$WEBAPIS/webapis/webapis.js` (resolved on the TV, a 404 in a desktop browser is expected),
  then the classic scripts `sources.js` and `youtube-config.js` (they set `window.sourceDeck` / `window.youtubeAuth`), then the module `js/main.js`.
- Module scripts are deferred, so the DOM is ready when `js/*.js` run. Modules import each other in cycles (e.g. `render` <-> `youtube`); that is fine
  because nothing is called at import time except in `main.js`. Never call another module's function at top level.

## JS modules (`app/js/`)

| Module | Responsibility |
|---|---|
| `main.js` | entry: wires buttons, starts keys, `detectApps()`, `refresh()` |
| `dom.js` | `byId`, `deck`, `message()` |
| `state.js` | platform handles (`tv`, `player`, `config`, `demo`), shared `state` object, `streams`, `dlnaFound`, `yt` state, JSON storage helpers. Imports nothing |
| `prefs.js` | `prefs` (theme/hidden/order), `savePrefs`, `prefs.v` migrations |
| `themes.js` | `THEMES`, `GLYPH`, `detectTheme`, `themeOf`, `kindOf` |
| `templates.js` | builders that clone the `<template>`s: `makeTile/makeVideo/makeChannel/makeAllChip/makeRow` (all blur on focus) |
| `cursor.js` | virtual cursor: `ZONES`, `usable`, `drawCursor`, `fadeEdges`, `focusSel`, `stepZone` |
| `render.js` | `applyPrefs`, `populate`, `buildStrip`, `move`, `render` |
| `inputs.js` | `refresh()` (VIDEOSOURCE, busy spinner) |
| `apps.js` | curated `APPS` catalogue + `detectApps()` (also every other launchable app as a generic card, flagged `system` for Samsung internals) |
| `playback.js` | `open`, `stop`, `peekBack` (HDMI full switch, AVPlay streams, app launch) |
| `backkeys.js` | double Back (two Backs within 0.4 s) for the file explorers, and the guard that keeps a quick second Back from exiting the app |
| `dlna.js` | subnet scan, `scanStatus`, media browser (SOAP), `playNative` |
| `picker.js` | theme picker: two lists (themes, and the highlighted theme's accent colours); `accentOf()` in themes.js resolves the accent, `applyAccent()` in render.js sets the CSS variables |
| `arrange.js` | Arrange screen: Arrange list (reorder, hide/show, remove) and Source list (add; all TV apps) |
| `music.js` | Apple Music panel: tabs, charts, search, album view, 30 s previews, play history. Reuses the feed DOM and the `yt.inFeed/row/idx/sidx` cursor state |
| `glass.js` | Liquid Glass lens: paints a displacement map from the lens shape and installs an SVG filter (3 channel-shifted `feDisplacementMap`s + specular rim) used as `backdrop-filter: url(#lg-lens)` on `#glassLens` |
| `http.js` | `httpJson` (optional headers), `httpText` and `httpBlob` XHR wrappers; `{slide: true}` marks a request as data of the widgets on the slide on screen, and `cancelSlideRequests()` (called by `renderWidgets` when the slide or its widgets change) aborts them (the promise rejects with `error.cancelled`, which `loadOnce` does not count as a failure) |
| `motion.js` | Settings > Appearance > Smooth motion: `smoothMotion()`, `toggleMotion()`, `applyMotion()` (sets `html[data-motion=off]`, read by css/base.css and `smoothScrollTo`) |
| `signal.js` | polls VIDEOSOURCE every 3 s while the deck is on screen (also keeps the Inputs widget current), stamps `prefs.signalAt[id]` when an HDMI input gets a signal, `homeTarget()` = the connected input with the newest stamp (Home tile subtitle and OK); `onSignalChange(fn)` |
| `fonts.js` | widget fonts: `FONTS` (key, name, script note), `FONT_OPTION` (the option a widget type adds to offer them; OK opens a list), `familyOf(key)`, the app-wide font (`appFontKey`, `setAppFont`, `applyAppFont`, `effectiveKey`; `prefs.font`), `fillFontRow` (a pick row drawn in its font), `textEm(key, text, onReady)` (width of a text in em, measured with a canvas, so the clock can size itself to the font); the files are in `app/fonts/` and declared in `app/css/fonts.css` as `sd-<key>` |
| `perf.js` | `probe(fn)` times a slide switch and `togglePerf()` (Settings > Debug > Slide timing) shows JS time, time to the next frame and slow frames in the top-right corner; free while off |
| `i18n.js` | `t("English text", {vars})` (the English text is the key), `T()` marker for constants, `LANGUAGES`, `systemLanguage()`, `applyLanguage()` (lazy-loads `js/lang/<code>.js`), `applyStatic()` for `data-i18n*` attributes in index.html |
| `settings.js` | gear button screen: Language list (System + 15 languages) and About the developer (name, bio, LinkedIn row + QR) in a drawer |
| `widgets.js` | widget registry `TYPES` (clock, date, weather: name, default/min size, options, `build`/`update`), per-slide layout in `prefs.widgets[cardId]`, grid helpers (12 x 6), `renderWidgets(card)` (called by `render()`), `refreshWidgets()`, a 1 s ticker |
| `widgetedit.js` | the widget editor drawer: Add widget, per-widget Move / Resize / options / City / Remove (move and resize hide the drawer and use the arrow keys) |
| `wutil.js` | helpers shared by `widgets.js` and the widget types: `formatDate` (Intl date formatting with correct Ukrainian weekday names), `esc`, `locale`, option resolution (`optionsFor`), `loadOnce` (one request per widget with a 1-minute pause after a failure), `cache` (localStorage `wcache-<name>`, parsed once and kept in memory), `pagePlan` (rotating pages), `rowsFit`, `ago`, `plain` |
| `wfeeds.js` | RSS/Atom feeds for News and News cards: `FEEDS` presets, `FEED_OPTIONS`, `parseFeed` (title, time, link, picture), `refreshFeed` (15 min cache `wcache-feeds`) |
| `openurl.js` | `openUrl(url, {opening, failed})`: Tizen `view` app control (system choice, then `org.tizen.browser`); `window.open` in the demo |
| `wtypes/*.js` | widget types `inputs`, `news`, `newscards` (interactive), `currency`, `sports`, `outages` (each a default-exported `{name, size, min, options, build, update}`; registered in `TYPES` of widgets.js) |
| `toe.js` | Ternopil (poweron.toe.com.ua) site API: city / street / house search, `fetchSchedule(addressKey)` converted to Yasno's group shape (half-hour map -> slots incl. type Maybe) |
| `yasno.js` | Yasno outage API (planned schedule, probable week, address search -> group) and the schedule maths in Kyiv time (`planDays`, `outageRanges`, `nowState`, `dayTotals`) |
| `weather.js` | Open-Meteo city search + forecast, 20 min cache, WMO code -> condition and inline SVG icons |
| `scroll.js` | `revealX(row, child)` (scroll only when the item is not fully visible, smooth), `smoothScrollTo`, frame hooks (edge fades and the focus ring follow the scroll) |
| `qr.js` | `qrSvg(text)` shared by the YouTube login and About screens |
| `lang/*.js` | one file per language: `export default {"English text": "translation"}` |
| `widgetedit.js` form view | `api.form({title, steps: [{key, label, placeholder, allowEmpty, search(query, values) -> items, ...}], finish(values) -> {error}|{message}|void})` shows one screen with a row per step and keeps the values and search results in `ui.form`; used by the Outages address search (`addressForm` in `wtypes/outages.js`) |
| `textprompt.js` | shared on-screen text entry (`openPrompt({title, placeholder, value, okLabel, allowEmpty, onSubmit, onCancel})`) on the `#searchView` overlay; used by Apple Music search and the background searches |
| `background.js` | background pictures: `bgPrefs`, `keyFor`, `applyBackground` (called by `render()`), `assignBackground`, `removeBackground`, `gc` (deletes stored pictures nobody uses), `DIM_LEVELS` |
| `bgpicker.js` | "Change background" overlay (`#bgView`): menu rows, picture grid, folder navigation, `choose()` (download -> `toBackgroundJpeg` -> IndexedDB -> assign) |
| `bgsources.js` | picture sources: Unsplash (key from `backgrounds-config.js`), Wallhaven (no key), router/DLNA image folders (`soapBrowse(..., "images")`), USB via the Tizen filesystem API |
| `bgstore.js` | IndexedDB `deck-bg` / `images` (`bgPut` keeps star fields, `bgGet/bgDelete/bgAll`, `bgSetStar`); recreates the store if an old empty DB exists |
| `imageutil.js` | `toBackgroundJpeg`: shrink to fit 1920x1080, re-encode as JPEG |
| `youtube.js` | login (device flow), token refresh, feed, channel filter, `playYoutube` |
| `keys.js` | the single keydown router (+ YouTube feed keys) |

Shared mutable values live on `state` (never as exported `let`s). To add a source type: extend `populate()` (render.js), `kindOf/detectTheme` (themes.js), `open()` (playback.js).

Cursor zones (`cursor.js` `ZONES`): thumbnails, ytlogin, theme, bgbtn, arrange, refresh. `#bgImage` (picture + `#bgScrim`) sits right after `<main id="deck">`, below the content, above the theme art.

## Screen structure (`index.html`)

`<main id="deck" data-theme data-card>` is a flex column:
header (title + count) -> `section` (meta, title `h1`, detail, `#status`, `#scan`) -> overlays (`#browser`,
`#arrangeView`, `#themeView`, absolute, full-screen, inside `main` so they inherit theme variables) ->
`#strip` (thumbnail tiles) -> `footer.nav` (Change theme, Change background, Arrange, Rescan sources, and the gear Settings button on the right).
Outside `main`: `<object id="surface">` (AVPlay target) and `#back` (Back to sources button).

## State (`js/state.js`, `state.*`)

| Variable | Meaning |
|---|---|
| `state.natural` | all known sources in default order (TV, HDMI by number, streams, DLNA) |
| `state.allCards` | `natural` sorted by `prefs.order` (includes hidden) |
| `state.cards` | `allCards` minus hidden. This is what the strip shows |
| `state.index` | selected index into `cards` |
| `state.zone` | virtual cursor zone: index into `ZONES` in cursor.js (0 tiles, then the footer buttons: ytlogin, theme, bgbtn, widgetsbtn, arrange, refresh, settings) |
| `state.active` | the card currently open (HDMI/stream); `null` on the picker |
| `prefs` (prefs.js) | `{theme:{id:key}, hidden:{id:true}, order:[id]}`, persisted in `localStorage["deck-prefs"]` |
| `dlnaFound` (state.js) | DLNA servers found by scan (kept for the session), plus any from `sources.js` |
| `state.lastSources` | last `VIDEOSOURCE` list, lets scan results re-run `populate` |
| `arr`, `picker`, `browser` | state of the Arrange, theme picker and media browser overlays |

A source ("card") is `{id, name, source?, connected?, url?, dlna?}`:
HDMI/TV cards carry the TV's `source` object (needed verbatim by `tvwindow.setSource`), stream cards `url`, server cards `dlna` (ContentDirectory control URL).

## Data flow

1. `refresh()` -> `setBusy(true)` -> `tizen.systeminfo.getPropertyValue("VIDEOSOURCE")` (4 s timeout) ->
   `populate(list)`. A minimum 0.9 s busy time makes the spinner visible. Rescan also cancels an old scan.
2. `populate()` builds `natural` -> `applyPrefs()` (order, hidden, keeps selection by id) -> `buildStrip()` -> `render()`.
3. `scanDlna()` runs after inputs load (see `features.md`), calling `populate(lastSources)` per server found.
4. `render()` sets `deck.dataset.theme` from `themeOf(card)`, updates title/detail/count, marks `.sel`, scrolls the
   strip, calls `drawCursor()`.
5. OK on a tile -> `open(card)`: DLNA card -> `openBrowser`; HDMI/TV -> switch input (see `features.md`); stream URL -> AVPlay.

## Input handling

One `document` `keydown` listener routes by mode, in priority order: text prompt -> background picker -> login -> theme picker -> Arrange -> media browser ->
(if playing) show Back button -> Back/Escape (exit app, or `stop()` when playing) -> main screen keys.
Every overlay and button blurs on focus (`onfocus = blur`) so only the virtual cursor shows selection.
Key codes: Back = 10009. `Enter` and arrows are handled manually with `preventDefault`.

## Key functions (see the module table above)

`themeOf/detectTheme/kindOf`, `buildStrip`, `drawCursor/focusSel/stepZone`, `render`, `applyPrefs/populate`,
`setBusy/refresh`, `move`, `open/stop/peekBack`, theme picker (`drawPicker/choosePicker/pickerKey`),
Arrange (`drawArrange/toggleHidden/moveInArrange/commitOrder/arrangeKey`), `playNative`, `probe/scanDlna/scanStatus`,
`soap/loadFolder/openBrowser/browserKey`.

## YouTube module (`js/youtube.js`)
`yt` state `{tokens, feed, loading, error, shown, inFeed, idx}`, `loginUi`. `ytLogin` (device flow), `ytAccessToken` (refresh), `ytApi`, `loadFeed`, `renderFeed`, `updateYoutubeUi` (called from `render`),
`playYoutube`. Zones are now `[tiles, ytlogin, theme, arrange, refresh]` (`ZONES`, `LAST_ZONE`); `ytlogin` is hidden unless the YouTube tile is selected. `yt.inFeed` is a mode on top of the zones.
