# Glossary: names for the parts of Source Deck

Use these names in requirements, bug reports, commit messages and code comments. The **Term** column is the name to say; **In the code** only maps it to files, ids and CSS so the term can be found. Terms in bold in a definition are defined elsewhere in this file.

Rule of thumb: say the term, not a look-alike. "Tile", "card", "source" and "screen" each mean several things in the code, so they are avoided in requirements (see the last section).

## 1. Screens and layout

| Term | Definition | In the code |
|---|---|---|
| **Home Screen** | The main screen of the app: the full-screen page showing the selected **Slide**, with the **Header**, the **Title Area**, the **Thumbnail Strip** and the **Footer**. Everything else (**Drawers**, **Full-screen Views**) opens on top of it and returns to it. Back on the Home Screen exits the app. | `main#deck` |
| **Slide** | What the Home Screen shows for one **Source**: its restyled background (**Theme**, optional **Background**), its title and its content (**Widgets** or a **Feed Panel**). Exactly one Slide is shown at a time; Left/Right on the **Thumbnail Strip** switches it. | `state.cards[state.index]`, `render()` |
| **Thumbnail** | The small tile that represents one Slide in the **Thumbnail Strip**: a themed picture, an icon and the name with a one-line subtitle. "Slides or Thumbnails" in conversation both mean this switching element; say **Slide** for the page and **Thumbnail** for the tile. | `.tile`, `makeTile()` |
| **Thumbnail Strip** | The horizontal row of **Thumbnails** above the **Footer**. It scrolls sideways when there are more Thumbnails than fit. | `#strip` |
| **Header** | The top line: the app name "Source Deck", the position counter ("3 / 13") and the **Scan Line**. | `header`, `#count` |
| **Title Area** | The text block on the left of a Slide: **Meta Line**, **Title**, **Detail Line** and **Status Line**. The **Home Slide** hides it. | `main>section` |
| **Title** | The big name of the Slide. | `#title` |
| **Meta Line** | The small line above the Title (the kind of source, e.g. "HDMI 1"). | `#meta` |
| **Detail Line** | The small line under the Title. | `#detail` |
| **Status Line** | A line for short messages (errors, "Opening…"). | `#status` |
| **Scan Line** | The status of the media server search in the Header ("Looking for media servers… 40%"). | `#scan` |
| **Footer** | The row of **Footer Buttons** under the Thumbnail Strip. | `footer.nav` |
| **Footer Button** | One of: Log in (YouTube slide only), **Change theme**, **Change background**, **Widgets**, **Arrange**, **Rescan sources**, and the **Settings** gear (icon only, at the right end). | `ZONES` in cursor.js |
| **Layout Anchors** | The fixed heights that must never change between Slides: Thumbnails start at y = 807 and the Footer at y = 947 (1080p). Only the Title Area can give way. | AGENTS.md rule 7 |

## 2. Sources and Slides

A **Source** is anything the user can switch to or open. Each Source has one Slide and one Thumbnail. Sources are identified by a stable **Source ID** (`HDMI-2`, `TV-1`, `dlna:<url>`, `stream:<url>`, `app:<key>`, `home`); everything the user customises is saved under it.

| Term | Definition | In the code |
|---|---|---|
| **Home Slide** | The built-in Slide that holds **Widgets** (clock, date, weather…). Its Thumbnail has a ⌂ icon. OK opens the **Last Active Input** ("Open PS5") or, when no input has had a signal, the **Widget Editor**. Not the same as the **Home Screen**. | card id `home`, theme `home` |
| **Inputs** | Slides for the TV's physical video inputs: each HDMI port, and Live TV (the TV tuner). OK switches the TV to that input and hands the screen to the TV's viewer. The name comes from the TV (never renamed by the app). | `source.type` `HDMI` / `TV` |
| **Input Signal** | Whether an Input currently has a device sending video: *Connected* or *No signal*. Read every 3 s while the Home Screen is shown. | `signal.js` |
| **Last Active Input** | The connected HDMI input whose signal appeared most recently; what the Home Slide opens. | `homeTarget()` |
| **Apps** | Slides for applications installed on the TV (YouTube, Netflix, Apple Music, any other launchable app). OK launches the app. The ones the app knows well are **Curated Apps**, the rest **Other Apps**; Samsung's internal ones are **System Apps** and are hidden unless asked for. | `apps.js`, `app:<key>` |
| **Media Servers** | Slides for DLNA/UPnP servers found on the local network (NAS, router, PC). OK opens the **Media Browser**. | `dlna:<url>` |
| **Streams** | Slides for network video addresses played inside the app. Implemented, never tested on the TV. | `stream:<url>` |
| **Hidden Slide** | A Source that exists but is switched off in **Arrange**: no Thumbnail on the Home Screen. | `prefs.hidden` |
| **Rescan** | The Footer Button that re-reads the Inputs and searches the network for Media Servers again. | `#refresh`, `refresh()` |

## 3. Look: themes, backgrounds, fonts

| Term | Definition | In the code |
|---|---|---|
| **Theme** | The look of a whole Slide: colours, background artwork, title style, button shape, and the picture on the Thumbnail. Chosen per Source ("Auto" = detected from the name). Examples: PlayStation, Netflix, Home. | `THEMES`, `css/themes/` |
| **Accent Color** | A colour variant a Theme can offer (the Home theme has nine). | `accents` in themes.js |
| **Theme Picker** | The **Full-screen View** opened by **Change theme**: a Themes list and an Accent Color list. | `#themeView`, `picker.js` |
| **Background** | A picture behind a Slide, chosen by the user (Unsplash, Wallhaven, router, USB). Applies to **This source only** or **All sources**. Not the Theme's own artwork. | `background.js` |
| **Background Picker** | The **Drawer** opened by **Change background**: a menu and a **Picture Grid**. | `#bgView`, `bgpicker.js` |
| **Picture Grid** | The grid of pictures or folders inside the Background Picker. | `#bgGrid` |
| **Dimming** | How much the Background is darkened so text stays readable (None / Light / Medium / Strong). Set separately for each Slide, whatever the Apply-to choice. | `DIM_LEVELS` |
| **Starred Backgrounds** | Pictures the user kept; they stay stored even when no Slide uses them. | `bgstore.js` |
| **Theme Font** | The font a Theme gives its text. | `--title-font` |
| **App Font** | The font chosen in Settings > Appearance > Font for all text of the app. | `prefs.font` |
| **Widget Font** | A font chosen for one Widget; it overrides the App Font. A Widget on "Theme font" follows the App Font. | `FONT_OPTION` |
| **Font Row** | A row in a font list drawn in its own font: "Name • sample", with the supported scripts on a second line. | `fillFontRow()` |
| **Smooth Motion** | Setting that turns the small animations (ring glide, strip scroll, fades) on or off. | `motion.js` |

## 4. Widgets

| Term | Definition | In the code |
|---|---|---|
| **Widget** | A small panel on a Slide showing live information (Clock, Date, Weather, Inputs, News, News cards, Currency, Sports, Outages). Each Slide has its own Widgets. | `widgets.js`, `wtypes/` |
| **Widget Type** | The kind of a Widget (Clock, Weather…): its default and minimum size, its options and how it draws. | `TYPES` |
| **Widget Grid** | The invisible 12 × 6 grid on which Widgets are placed; a Widget occupies whole cells. | `#widgets` |
| **Widget Layer** | The layer on the Home Screen that holds the Widgets, above the background and below the Thumbnails. | `#widgets` |
| **Widget Options** | Per-widget settings: card style, font, and the ones of its type (time format, units, feed, team…). | `options` in `TYPES` |
| **Widget Panel Style** | The option "Card": *Panel* (translucent panel in the Theme colours), *None* or *Accent*. | the Card option |
| **Widget Editor** | The **Drawer** opened by the **Widgets** Footer Button: Add widget, then per Widget Move, Resize, options and Remove. | `#widgetsView`, `widgetedit.js` |
| **Move / Resize Mode** | Editing a Widget's place or size with the arrow keys while the Editor is hidden. A Widget that would overlap another **swaps places** with it when both fit. | `moveWidget()` |
| **Interactive Widget** | A Widget the cursor can enter (News cards): Up from the Thumbnails puts the cursor in it; a **Widget Hint** at the bottom explains the keys. | `interactive: true`, `#wfHint` |
| **Address Form** | The Editor screen with one row per address field (city, street, house) used by Outages. | `api.form` |

## 5. Navigation and input

| Term | Definition | In the code |
|---|---|---|
| **Cursor** | The app's own virtual selection, drawn on the element it is on. The app never uses DOM focus. | `.cur`, `cursor.js` |
| **Focus Ring** | The one floating outline that glides to the element the Cursor is on. | `#focusRing`, `glass.js` |
| **Zone** | A place the Cursor can be on the Home Screen: the Thumbnail Strip, or one Footer Button. Down/Up move between Zones. | `ZONES` |
| **Selected Slide** | The Slide currently shown (its Thumbnail is brighter than the others). | `.tile.sel` |
| **OK** | The remote's centre button (`Enter`). On a Thumbnail it **opens** the Source. | |
| **Back** | The remote's Return key (code 10009). Closes the current view or goes up one level. | |
| **Double Back** | Two Back presses within 0.4 s: leaves a **File Explorer** for the Home Screen from any depth. | `backkeys.js` |
| **Open** | What OK does on a Thumbnail: switch to an Input, launch an App, open a Media Browser, or the Home Slide's action. | `playback.js` |

## 6. Drawers, views and lists

| Term | Definition | In the code |
|---|---|---|
| **Drawer** | A panel that slides over the left side of the Home Screen while the Slide stays visible behind it, so changes show at once. Drawers: **Settings**, **Widget Editor**, **Background Picker**. | `#setPanel`, `#wPanel`, `#bgPanel` |
| **Full-screen View** | A view that covers the whole Home Screen: **Theme Picker**, **Arrange Screen**, **Media Browser**, **Login Screen**, **Text Prompt**. | `#themeView`, `#arrangeView`, … |
| **Row** | One line of a list: a button with a label (and sometimes a second line). | `makeRow()` |
| **Pick List** | A list that replaces a native dropdown (native selects do not work with the remote): OK on an option opens a list of values. | `api.pick`, `opt.list` |
| **Hint Line** | The line at the bottom of a Drawer or view naming the keys ("↑↓ choose · OK select · Back close"). | `#bgHint`, `#setHint`, … |
| **Arrange Screen** | The Full-screen View of the **Arrange** Footer Button: the **Arrange List** (Slides shown, in order; reorder, hide/show, remove) beside the **Source List** (everything not shown; add). | `arrange.js` |
| **Settings** | The Drawer of the gear button: **Language**, **Appearance** (App Font, Smooth Motion), **About the developer**, **Debug** (Slide Timing). | `settings.js` |
| **Slide Timing** | The debug readout (top right) of how long a Slide switch takes. | `perf.js` |
| **Text Prompt** | The Full-screen View with a text box, Search and Cancel, using the TV's on-screen keyboard. | `#searchView`, `textprompt.js` |
| **Login Screen** | The Full-screen View showing the YouTube device code and its QR code. | `#loginView` |

## 7. File explorers and content panels

| Term | Definition | In the code |
|---|---|---|
| **File Explorer** | Any place where the user walks through folders: the **Media Browser** and the folder grids of the **Background Picker** (router and USB pictures). Double Back leaves any of them at once. | |
| **Media Browser** | The Full-screen View listing a Media Server's folders and playable files. OK on a file plays it in the TV's native player. | `#browser`, `dlna.js` |
| **Feed Panel** | The panel above the Thumbnails on the YouTube and Apple Music Slides. Up from the Thumbnails enters it. | `#feed` |
| **YouTube Feed** | The Feed Panel of the YouTube Slide: a **Channel Row** (subscribed channels) and a **Video Row** (recent videos), shown after **Log in**. | `youtube.js` |
| **Apple Music Panel** | The Feed Panel of the Apple Music Slide: **Tab Chips** (For you, Top songs, Search, genres…) over a row of **Song Cards** / album cards, and the **Open in Apple Music** button. | `music.js` |
| **Preview** | The 30-second sample played for a song in the Apple Music Panel. | |

## 8. Playback

| Term | Definition | In the code |
|---|---|---|
| **Native Player** | The TV's own video player, to which the app hands a media file URL. | `playNative()` |
| **In-app Player** | The player inside Source Deck (AVPlay) used for Streams and as a fallback. While it plays, a **Back to sources** button appears and hides after 4 s. | `#surface`, `#back` |
| **Input Switch** | Switching the TV's main window to an Input and starting the TV's viewer (a real source change). | `tvwindow.setSource` |

## 9. Data and platform

| Term | Definition | In the code |
|---|---|---|
| **Preferences** | Everything the user customised, saved on the TV under stable Source IDs: Themes, Accent Colors, Backgrounds, Widgets, order, hidden Slides, fonts, language. | `prefs.js` |
| **Demo Mode** | The app opened in a desktop browser: fake PS5 / Switch / Xbox Slides, for logic and layout only. | `demo` in state.js |
| **Language** | One of 15 UI languages; every visible string is translated. | `lang/` |

## Words to avoid (and what to say instead)

| Ambiguous word | Why | Say |
|---|---|---|
| *Tile* | Code word for a Thumbnail, but also used for pictures and widgets | **Thumbnail** |
| *Card* | Code word for a Source (`state.cards`), a Widget card style, a news card and a song card | **Source** or **Slide**; **News Card**, **Song Card**, **Widget Panel Style** |
| *Source* alone | Means an Input, any Slide, a background source (Unsplash) and the Source List | **Slide**, **Input**, **Background Source** |
| *Home* alone | Home Screen, Home Slide, the TV's Home key | **Home Screen** / **Home Slide**; the TV's key is "the TV's Home button" |
| *Screen* alone | Any view | **Home Screen**, **Full-screen View**, **Drawer** |
| *Menu* | The Settings list, a Drawer's first list, the TV's menu | **Settings**, **Drawer menu** |
| *Explorer* / *browser* | The TV web browser, the Media Browser, the pickers | **File Explorer**, **Media Browser** |
| *Deck* | Internal name of the Home Screen (`#deck`), also the app's nickname | **Home Screen** |
