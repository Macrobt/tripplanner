---
name: TripPlanner
description: Day-by-day trip itinerary with bookings and map, readable offline on the phone.
colors:
  action-blue: "#2563EB"
  action-blue-ink: "#1D4ED8"
  action-blue-wash: "#EFF4FF"
  action-blue-soft: "#C9DAFF"
  now-green: "#15803D"
  now-green-wash: "#ECFDF3"
  now-green-ring: "#86C9A0"
  alert-red: "#B91C1C"
  alert-red-wash: "#FEF2F2"
  edit-wash: "#FFF8E6"
  edit-ink: "#7A4B00"
  cool-ground: "#F3F4F6"
  card-white: "#FFFFFF"
  ink: "#111827"
  ink-secondary: "#374151"
  ink-muted: "#555E6C"
  ink-subtle: "#6B7280"
  hairline: "#E5E7EB"
  hairline-strong: "#D1D5DB"
  done-grey: "#9CA3AF"
  map-ground: "#E6E9EE"
typography:
  display:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "44px"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 650
    lineHeight: 1.25
  title-small:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 650
    lineHeight: 1.25
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.45
  body-small:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  code:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    letterSpacing: "0.03em"
    fontFeature: "tnum"
  caption:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 450
    lineHeight: 1.35
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 650
    lineHeight: 1.1
rounded:
  card: "14px"
  control: "10px"
  pill: "999px"
  marker: "50%"
spacing:
  xxs: "4px"
  xs: "6px"
  sm: "8px"
  sm-plus: "10px"
  md: "12px"
  md-plus: "14px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.card-white}"
    typography: "{typography.title-small}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.action-blue-ink}"
  button-ghost:
    backgroundColor: "{colors.action-blue-wash}"
    textColor: "{colors.action-blue-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.alert-red-wash}"
    textColor: "{colors.alert-red}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  day-chip:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    width: "48px"
    height: "56px"
  day-chip-selected:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.card-white}"
  stop-card:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "14px 14px 12px"
  stop-number:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.marker}"
    size: "28px"
  pill-next:
    backgroundColor: "{colors.action-blue-wash}"
    textColor: "{colors.action-blue-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  pill-now:
    backgroundColor: "{colors.now-green-wash}"
    textColor: "{colors.now-green}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  input-field:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "9px 12px"
    height: "44px"
  tab-bar:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    height: "64px"
---

# Design System: TripPlanner

## Overview

**Creative North Star: "The Day in Your Pocket"**

TripPlanner is a category-standard travel app played straight: the map of the day on top, a numbered list of stops underneath, a tab bar at the bottom. It looks like the apps travellers already trust (Wanderlog, TripIt, Google Maps, Airbnb) because that is the brand commitment: established conventions, executed carefully, no forced quirks. Its distinction comes from care, not novelty. Times line up in tabular figures, the booking code is one tap from the clipboard, and the next stop is visibly the next stop.

The ground is cool light grey; content sits on white cards with soft, low shadows; ink is near-black. A single action blue carries every number, selection and action, so a glance at any screen finds the blue first. Time state is the only other colour: green means "you are here now", grey means "done". Density is that of a phone app consulted on the move: generous 44px targets, compact type, one column of cards. On desktop the same list becomes a 460px side panel over a full-height map.

The interface speaks Italian throughout (Itinerario, Mappa, Prenotazioni, Altro; Adesso, Prossima).

**Key Characteristics:**
- Map above, numbered stop cards below, tab bar at the bottom (top tab row on desktop).
- One action blue for numbers, selections, routes and actions; green only for "now"; grey only for "done".
- White cards (14px) on a cool grey ground, lifted by a two-layer soft shadow.
- System UI face; tabular numerals for every time, day number and booking code.
- Authored line icons on a 24px grid, stroke 1.75, round caps and joins.

## Colors

A cool neutral ground with one saturated blue, and two state colours that mean only time.

### Primary
- **Action Blue** (action-blue): stop numbers, map pins and route legs, the selected day chip, the "Oggi" jump button, primary buttons, the active desktop tab underline, the active-stop ring, focus outlines and transfer icons.
- **Deep Action Blue** (action-blue-ink): hover for blue fills, and blue text on light grounds (links, "Apri in Maps", active mobile tab, ghost-button labels, the "Prossima" pill). Blue text is always the deeper ink, never the base blue.
- **Blue Wash** (action-blue-wash): ghost buttons, the "Prossima" pill, the info banner, and hover on the code button and add-stop button.

### Secondary
- **Now Green** (now-green): the one stop happening now: its list number, its map pin (scaled 1.12) and its "Adesso" pill text.
- **Now Green Wash** (now-green-wash): background of the "Adesso" pill.
- **Now Green Ring** (now-green-ring): the 1.5px ring around the current stop's card.

### Tertiary
- **Alert Red** (alert-red) on **Red Wash** (alert-red-wash): destructive actions (delete stop) and invalid input borders only.

### Neutral
- **Cool Ground** (cool-ground): page background, sticky day picker, booking strip inside cards, icon-button hover. Also the PWA theme and background colour.
- **Card White** (card-white): cards, chips, inputs, the floating trip bar and the tab bar (at 96% opacity).
- **Ink** (ink): headings, times, stop names, booking codes, the toast background.
- **Secondary Ink** (ink-secondary): meta lines, notes, arrival info, icon-button glyphs.
- **Muted Ink** (ink-muted): addresses, weekday labels, time-zone notes, inactive tabs, done stops' text.
- **Hairline** (hairline) / **Strong Hairline** (hairline-strong): 1px rings on chips, done cards and quiet banners; input borders; chip hover.
- **Done Grey** (done-grey): finished route legs on the map and the offline diagram. It is a line colour, not a ground for white text (white on it is 2.5:1). The markers of done stops (list number, map pin, diagram point) use the darker #6B7280, where white numerals read at 4.8:1.
- **Map Ground** (map-ground): the map area behind tiles while they load.

### Named Rules
**The One Blue Rule.** Every number, selection, route and action is Action Blue; nothing decorative is. If something is blue, it is either tappable, selected, or a step of the route.

**The Time Colours Rule.** Green means "now" and grey means "done"; neither is used for anything else. "Next" stays blue (a blue-wash pill), not a new colour.

## Typography

**Display Font:** none (no display role)
**Body Font:** system-ui (with -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial)

**Character:** The platform's own face, so the app reads as native on every phone. Hierarchy comes from size and the 650 semibold weight, not from a second family.

### Hierarchy
- **Headline** (700, 26px, 1.15, -0.015em): the day heading above the stop list, balanced wrapping.
- **Title** (650, 18px, 1.25): stop names, empty-state headings; 17px for booking-list items, 18px for the trip title on desktop.
- **Title Small** (650, 15px, 1.25): trip title in the mobile bar, stop times, buttons (600), city names in the day picker.
- **Body** (400, 16px, 1.45): base text and all form inputs (16px keeps mobile browsers from zooming).
- **Body Small** (400, 14px): addresses, notes, transfers, booking details; 13px for time-zone and date meta.
- **Code** (700, 16px, +0.03em, tabular): booking codes, always selectable and one tap from copy.
- **Label** (650, 12px): state pills, weekday labels in chips, mobile tab labels (600).

### Named Rules
**The Tabular Rule.** Times, day numbers, stop numbers and booking codes always set `font-variant-numeric: tabular-nums`, so columns of times align and codes read character by character.

## Layout

Mobile first, one column. The map area is 248px tall at the top; the trip bar floats over it as a white card (12px inset, respecting the safe-area top). Under the map the day picker is sticky to the top on the cool ground: a fixed "Oggi" button (52x56px, blue) then a horizontally scrolling row of day chips grouped under sticky city names. Below it the day heading, then the stop cards stacked with 10px between them and transfer lines indented 54px to align with the stop text. The tab bar is fixed to the bottom at 64px plus safe-area inset; content pads its bottom by that height plus 24px. Side gutters are 16px.

The Mappa view grows the map to the viewport minus the tab bar and hides the list.

The side panel layout applies at 960px and up and also on phones in landscape (at least 640px wide and at most 600px tall), where a stacked map would leave only a strip for the content. The panel width is fluid, clamp(320px, 40vw, 460px), reduced to clamp(300px, 44vw, 400px) with 16px margins in landscape. The panel tabs are text only, sharing the width, with an ellipsis if needed: they never overflow the panel. At 960px and up the page becomes a viewport-high side panel over the map, as in navigation apps: a 460px panel on the left (white header with trip bar and tab row; below it, on Cool Ground, the day picker sticky with a bottom hairline and the content, 24px gutters) that scrolls on its own, and the map fixed on the right at full height. The panel separates from the map with a hairline-strong edge and a soft shadow cast toward the map (8px 0 28px, 10% Ink), and it sits above it. The tab bar turns into a top row of text tabs with a 2px blue underline on the active one, and the Mappa tab is hidden because the map is always visible.

Spacing runs on small steps (4, 6, 8, 10, 12, 14, 16, 24px); card padding is 14px, section gaps 10-12px. Every interactive target is at least 44px high (40px for inline text links).

Offline, the map is replaced in place by an SVG diagram of the day's stops on a faint 24px grid: same numbered markers, same blue legs over white casing.

## Elevation & Depth

Soft and shallow. Cards are lifted from the grey ground by one two-layer shadow; states are drawn with rings (box-shadow spread) rather than deeper shadows. Done cards drop the shadow for a 1px hairline ring and an off-white fill, so they recede.

### Shadow Vocabulary
- **Card** (`box-shadow: 0 1px 2px rgba(17,24,39,.06), 0 4px 14px rgba(17,24,39,.05)`): stop cards, booking cards, "Altro" sections, the floating trip bar, the map status chip.
- **Tab bar** (`box-shadow: 0 -1px 0 #E5E7EB, 0 -6px 18px rgba(17,24,39,.05)`): the fixed bottom bar only.
- **Pin** (`box-shadow: 0 2px 6px rgba(17,24,39,.3)`): numbered map markers.
- **Toast** (`box-shadow: 0 8px 24px rgba(17,24,39,.22)`): the dark confirmation toast ("Codice copiato").
- **Rings**: 2px Action Blue for the selected stop, 1.5px Now Green Ring for the current stop, 1px hairline for chips and done cards, 1.5px blue for today's chip.

### Named Rules
**The Ring, Not Lift, Rule.** State changes (selected, now, today, hover on desktop) add a ring around the card; they never raise the shadow.

## Shapes

Two corner radii carry the whole product: 14px for cards and floating bars, 10px for controls inside or beside them (buttons, chips, inputs, banners, the booking strip). Stop numbers and map pins are circles; state pills are full capsules. The app icon reuses the 14px card corner on a 64px blue square. Borders are rare: hairline rings via box-shadow, a 1.5px dashed border only on the add-stop button.

## Components

### Buttons
Plain and native-feeling: solid or washed fills, no borders, 44px tall.
- **Shape:** gently rounded (10px).
- **Primary:** Action Blue fill, white 15px/600 label, 16px side padding; hover to Deep Action Blue; press scales to 0.98. Transitions 0.18s on the house ease.
- **Ghost:** Blue Wash fill with Deep Action Blue label; hover to a slightly stronger wash.
- **Danger:** Red Wash with Alert Red label, pushed to the right edge of the edit actions.
- **Add stop:** full width, transparent, 1.5px dashed hairline border, blue label.
- **Icon button:** 44px square, secondary ink glyph, cool-ground hover.

### Chips
- **Day chip:** 48x56px white tile with hairline ring, weekday label (12px, muted) above the day number (18px/650, tabular).
- **Today:** 1.5px blue ring and blue weekday label.
- **Selected:** solid Action Blue with white text, no ring.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** Card White on Cool Ground.
- **Shadow Strategy:** the Card shadow; rings for state (see Elevation).
- **Internal Padding:** 14px (16px for "Altro" sections).

### Stop Card (signature)
A two-column grid: a 28px circular number on the left, content on the right (time row with optional time-zone note and state pill, 18px name, address, note, booking strip, "Apri in Maps" link). Transfers sit between cards as an icon-and-text line in Body Small with a blue mode icon.
- **Next:** blue-wash "Prossima" pill.
- **Now:** green number, green "Adesso" pill, 1.5px green ring.
- **Done (today):** collapses to one compact line (number, time, name truncated, copy-code button) on an off-white fill with a hairline ring, so "now" and "next" rise toward the top.
- **Selected:** 2px blue ring; the matching map pin scales up and turns ink.

### Booking Strip
Inside a stop card, a cool-ground strip (10px radius) showing the booking type and the code in Code type, with a caret that rotates 180° to reveal details and documents. The code never truncates: when space is short, the type gives way (ellipsis). A paperclip with a count signals attached documents. In the Prenotazioni tab, bookings are cards with a code button (cool ground, copy icon, blue-wash hover) that copies in one tap and confirms with the toast; details and documents span the full width under the header.

### Documents
Attached PDFs and images (IndexedDB, on this device, available offline) are rows 44px tall: white, 1px hairline ring, 10px radius, file/image icon in Action Blue, name with ellipsis, size in Muted Ink with tabular numerals; they open in a new tab, with a blue-wash hover. A document absent from this device becomes a transparent row with a grey icon and, on a second line, "non presente su questo dispositivo".

### Booking Editor
In Modifica, inside the stop form or in the Prenotazioni tab, a cool-ground block (10px radius, inset hairline) with: Tipo (suggestions from a datalist) and Codice (uppercase, tabular, 650); Dettagli as "Voce / Valore" pairs of fields with a 36px remove button, plus the "Aggiungi dettaglio" link; Documenti with the list, a trash per row and the ghost button "Allega PDF o foto" (PDF and images, max 15 MB); at the bottom, separated by a hairline, the danger button "Rimuovi prenotazione". Every removal offers "Annulla" in the toast; when Modifica is closed, empty rows and empty bookings are removed, and so are documents no longer referenced.


### Overview
The Panoramica tab is the first one and the default opening view (during the trip the app instead opens on today's day). It shows the whole trip on one map. Stages are runs of consecutive days in the same city, each in a categorical hue in fixed order: #257de0, #f47230, #00b894, #f2a600, #ee7fac, #008a17, #6a4ce2, #ec4647 (dataviz reference palette, validated on the map ground #F8F9FA: adjacent CVD ΔE 11.8, normal vision 20.5). Past 8 stages the hue repeats, but the pin and the swatch take an Ink ring as a second encoding; the hue is never the only identity. Places with a position carry progressive numbers across the whole trip, 1…N, on 26px pins with an ink chosen for contrast (white or Ink). Legs within a day are a solid line over a white casing; the transfer from the last place of one day to the first of the next is a thinner dashed line. The four light hues sit below 3:1 on the ground, so the relief comes from labels: numbers on the pins and the legend. The legend is the list of stages (30px swatch, name in Title, "giorni a–b · luoghi x–y" in Caption) with the days underneath; touching a stage or a day frames those places on the map, "Apri" goes to the day, and touching a pin opens its day on that place. On the phone the map grows to min(58dvh, 520px) and the day picker disappears.

### Routes
Legs between places follow the real route (OSRM): on foot for "a piedi" legs and under 1.5 km, by car for car, bus and tram; train, metro, ferry and flight stay in a straight line, as does any leg whose computation fails. The map draws the straight lines straight away and replaces them as the routes arrive, without moving the view. The colors and styles stay those of the leg (day: blue and grey; overview: stage color, dashed between days).

### Accommodation and Position on the Map
A booking can carry a link to the listing (Booking, Airbnb, Vrbo, Hostelworld, Expedia or any https site): in the stop card and in the Prenotazioni tab it becomes the link "Apri su Booking.com" / "Apri su Airbnb" / "Apri su <domain>" (14px, 600, Deep Action Blue, external-link icon), opening in a new tab. A Night stop (Alloggio type) without a booking shows the ghost button "Aggiungi alloggio", which enters Modifica on that stop. In the stop editor, the "Posizione sulla mappa" block (Cool Ground, inset hairline like the booking editor) shows the state ("Sulla mappa · lat, lng" in Now Green, or "Non ancora sulla mappa") and three ways in: a field that accepts a Google Maps link or "lat, lng" (on a place link the exact coordinates win over the map view; short maps.app.goo.gl links are rejected with an explanation), "Trova dall'indirizzo" (OpenStreetMap/Nominatim search, only on tap) and "Scegli sulla mappa" (the button turns pressed, a white banner over the map asks to tap the point and offers "Annulla", the cursor becomes a crosshair). "Togli dalla mappa" can be undone from the toast.

### Trips Panel
The first screen (except in the companions' shared link) is "I tuoi viaggi": no map and no tabs; on desktop a centered column of at most 760px. Header with "TripPlanner", the number of trips and the primary "Importa" button. Each trip is a white card (14px radius, soft shadow) with: a 52px thumbnail on Cool Ground that draws the shape of the route in Action Blue (empty circle at the start, full circle at the end), the title in Title (free to wrap, never truncated), the metadata row with the status pill (In corso Now Green; "Tra N giorni" blue; Concluso grey) followed by dates and days, and the route "Partenza → Arrivo · N tappe · N luoghi" in Caption. On the right, separated by a hairline, Esporta and Elimina (undoable from the toast). The card of the trip in progress has the green ring; the one just imported a blue ring that fades out. Order: in progress, upcoming (nearest first), concluded. At the bottom, the dashed import area. In the open trip, a chevron in the trip bar goes back to the panel (as does the browser/phone "back" button).

### New Trip and Days/Cities
In the panel, the primary "Nuovo viaggio" button opens a form inline (no modal): a white card with "Nuovo viaggio" in Title, Nome, Dal/Al (consecutive dates, at most 60 days), Prima città and Fuso orario (field with suggestions from the IANA list, prefilled with the device's zone), an explanatory note in Caption, the error in Alert Red with an icon (role alert, the values stay filled in) and the "Annulla" link beside the primary "Crea viaggio". The new trip opens on day 1 already in Modifica. In Modifica each day shows the "Città del giorno" block (Cool Ground, inset hairline) with the city select (the last option "+ Nuova città…" opens an inline form with name and time zone), "Aggiungi un giorno dopo" and "Elimina questo giorno" (undoable): dates are always recomputed consecutive from the first day. In Altro, the "Viaggio" section edits name and start date (it moves the whole trip). A new city is looked up by name on OpenStreetMap only to center the map when it has no places yet; without a position the map starts on Europe.

### Destination Roulette (roulette/)
A standalone page of the same system, a centered column of at most 640px. Headline title, status banner (blue wash open, edit wash "Proposte chiuse", now-green wash "La roulette ha deciso"), proposal form (name + destination, 48px fields), list of the proposals with the colored dot of their slice and ×N when the same destination is proposed several times. The wheel is an SVG with slices in the categorical palette (same order as the Overview; contrast ink chosen per slice), white separators, Ink border, white hub with the plane icon and Ink pointer at the top; it spins for 7 seconds with cubic-bezier(.12,.62,.08,1) and stops under the pointer. The result is a card with "Si parte per" and the destination in Display (44px, 800). When the proposals are closed, the primary "Gira la roulette" button (54px) appears under the wheel for everyone, with the note that the result appears to all together; only the first draw counts. The admin panel is the only dark surface (Ink, light text in hairline-strong), so it is unmistakable: from ?admin close/reopen, removal of proposals, new roulette and the password tool (nothing reveals the preset winner); from ?admin/1 (or ?admin=1) only the "Destinazione vincente" section (Salva / Estrazione casuale, current mode, value for config.json), without the other functions. The preset winner (from the admin page, otherwise config.json "vincitore"; always obfuscated) is never shown to participants.

### Trip Import
"Importa file" in Altro is a real button that opens a fixed file field (outside the re-rendered parts). The first toast confirms the read ("Leggo «file»…"), then success with title and number of days, or a specific error (not JSON, not a TripPlanner trip, unreadable). Dropping a .json on the page shows a full-screen veil in Action Blue Wash with a dashed card "Rilascia il file per importare il viaggio". Every import adds a trip to the panel (it never replaces the open one) and highlights it.

### Shared Link
In Altro, the "Link per i compagni" section: the published link in a read-only field on Cool Ground with a primary "Copia" button; under it, in Caption, the publish date and, in Edit Ink, "ci sono modifiche non ancora pubblicate". The documents to include are a list of 44px checkboxes (name in 550, day · stop · size in Caption) with a Cool Ground hover. Actions: primary "Pubblica il link / Pubblica aggiornamento" and ghost "Scarica il file da caricare"; disabled buttons on Cool Ground with Subtle Ink. The status line (aria-live) uses an 18px spinner in Action Blue Soft/Action Blue while working, Now Green with a check on success, Alert Red on error. The GitHub settings sit in a details element separated by a hairline, open only until configured. On the companion side, the loading, error (incomplete link, invalid key, trip unavailable with "Riprova") and offline (quiet banner "stai vedendo la versione salvata del…") states use the Empty card; without a trip the map and the day picker disappear.
### Inputs / Fields
- **Style:** white, 1px strong hairline border, 10px radius, 44px tall, 16px text, 13px/550 label above.
- **Focus:** border turns Action Blue with a 3px light-blue halo (#D6E3FF).
- **Error:** border turns Alert Red once a filled field is invalid and unfocused.

### Navigation
- **Mobile:** fixed bottom tab bar, four equal tabs (Panoramica, Itinerario, Prenotazioni, Altro); the large day map opens from the 40px "Ingrandisci" button on the map (white, 10px radius, soft shadow, top right under the trip bar), which becomes "Riduci", 22px icon over a 12px/600 label; inactive Muted Ink, active Deep Action Blue. Hidden while editing.
- **Desktop:** a top row of text tabs under the trip title, 18px icon beside a 14px label, 2px Action Blue underline on the active tab; Mappa hidden.

### Map
A vector map in a contemporary navigation-app register (MapLibre GL, OpenFreeMap tiles with no API key, the "liberty" style recoloured in js/mapstyle.js): ground #F8F9FA, buildings #ECEDF0, white roads with a grey casing #D9DCE1, yellow motorways #FFE08A with an #E8B640 casing, water #AAD5F7, parks #CBEAD1, labels #5F6368 with a white halo. Labels show the Italian name or the Latin transliteration and are omitted when neither exists. No shaded relief, 3D buildings, road shields or minor POIs. Attribution collapsed on the "i" button. Legs are a 5px Action Blue line over a 9px white casing, round caps; finished legs turn Done Grey. Pins are 30px circles with a 2.5px white border and white numerals: blue by default, green and slightly larger for now, ink and scaled 1.25 when selected. Done pins recede with the rest of the done state, in #6B7280 so the white numeral stays legible.

### Icons
Authored line icons on a 24px grid, stroke 1.75, round caps and joins, `currentColor`; 20px by default, 18px inline with Body Small text, 22px in the mobile tab bar.

## Do's and Don'ts

### Do:
- **Do** keep Action Blue (#2563EB) as the only accent for numbers, selections, routes and actions.
- **Do** use green only for the stop happening now and grey only for what is done.
- **Do** set every time, day number, stop number and booking code in tabular numerals.
- **Do** keep cards at 14px and controls at 10px, with the two-layer soft Card shadow.
- **Do** show state with rings (2px blue selected, 1.5px green now), not deeper shadows.
- **Do** keep touch targets at 44px minimum and form inputs at 16px text.
- **Do** draw new icons on the 24px grid at stroke 1.75 with round caps, matching the set.
- **Do** write every interface string in Italian.

### Don't:
- **Don't** open with a hero destination photo; the day's map and stops are the first thing on screen.
- **Don't** let the map eat the list on phone: it is a 248px band above the stops (full height only in the Mappa tab).
- **Don't** introduce a second accent colour or a display typeface; hierarchy comes from size and weight in the system face.
- **Don't** set blue text in the base Action Blue on light grounds; use Deep Action Blue (#1D4ED8).
- **Don't** mix icon sets or stroke weights.
