# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML/CSS/JavaScript, no framework (user's choice). Must remain deployable as static files.

## Users

- **Primary: the trip organizer (the owner).** Prepares the trip from a desktop computer before departure: builds the day-by-day itinerary and gathers bookings and documents.
- **Travel companions (friends/family).** Receive the plan through a read-only link. They consult it mainly from their phones, before and during the trip.

## Product Purpose

TripPlanner gathers a trip's day-by-day itinerary, bookings and documents (flights, hotels, tickets) in one place. The organizer uses it to plan, and the whole group uses it to know where to be, when, and with which booking, without digging through emails, Maps and spreadsheets.

Success: during the trip, anyone in the group opens the plan from their phone, even offline, and immediately finds today's day: stops, times, addresses and the relevant bookings.

## Positioning

Unlike Google Maps (places with no schedule), a spreadsheet (unreadable on a phone) or scattered booking apps, TripPlanner puts the itinerary and the documents that support it in one timeline organized by day. Each booking sits on the day and at the step where you need it.

## Operating Context

- **Before departure:** organizer at the desktop, focused editing sessions.
- **During the trip:** phone in hand, on the move, often with poor or no connection (plane, abroad, roaming). Quick lookups: "what are we doing today, where do we need to be, what's the booking code".
- **Sharing:** the organizer edits; the companions see a read-only version via link.

## Capabilities and Constraints

- Day-by-day itinerary: stops/activities with times, places/addresses and travel between them.
- Bookings and documents: flights, hotels, tickets, with their codes and details, linked to days/stops.
- Read-only sharing via link; only the organizer edits.
- Must work **offline** for viewing on mobile.
- Interface in **Italian** only.
- Read-only link (decided 2026-11-30): the app is hosted on GitHub Pages; the trip is published encrypted (AES-GCM 256, in the browser) as `shared/<id>.json`, with the key only in the link fragment (`#k=`). The organizer publishes from the app via the GitHub API (fine-grained token on the repository) or by uploading the file by hand; they choose which documents to include. The link stays stable across updates and can be renewed. The companions see the latest version when online and the saved copy offline. Guide: PUBBLICARE.md.
- Accommodation (2026-11-30): the organizer looks up and enters the accommodation themselves: link to the listing (Booking, Airbnb…), notes, details and position on the map (Google Maps link/coordinates, address search, tap on the map). The address search sends only the typed address to OpenStreetMap (Nominatim), and only on request.
- Routes on real roads (2026-11-30): the legs follow streets and paths, computed with OSRM of the OpenStreetMap community (FOSSGIS, no key): on foot for walk legs and short distances, by car for car, bus and tram; train, metro, ferry and flight stay in a straight line. Only the coordinates of the places are sent, about one request per second, and the routes are saved in the browser (offline too).
- Multiple trips (2026-11-30): the organizer keeps several trips on the device and picks which one to open from the "I tuoi viaggi" panel; every import adds a trip. Each trip has its own shared link and its own data; documents and saved routes are shared across trips.
- Trip from scratch (2026-11-30): name, dates (max 60 days), first city and time zone; days and cities are then edited in Modifica (city of the day, new city, add/remove day, consecutive dates), name and start date in Altro. The city name is sent to OpenStreetMap only to center the map.
- Open decisions:
  - where the organizer's data is stored beyond the browser (today: localStorage + IndexedDB, backup through JSON export).
- Booking documents (decided 2026-11-30): PDFs and images are stored in full on the organizer's device (IndexedDB) and can be opened offline. They are not included in the JSON export; they reach the companions only if the organizer selects them when publishing the link.

## Brand Commitments

- **Category-standard conventions, across the whole product** (user's choice, 2026-11-30): TripPlanner follows the conventions of established travel apps, without forced quirks. Quality bar: the level of care of Wanderlog, TripIt, Google Maps and Airbnb.

## Evidence on Hand

- **Default trip of the site** (user's choice, 2026-11-30, public): "Portogallo in agosto", 1–11 August 2027, 8 stages from Lisbon to Porto, in `js/default-trip.js`, generated from `viaggi/portogallo-agosto-2027.json` (the source stays out of git). Times and transfers are indicative; accommodation, bookings and documents are entered by the organizer and do not end up in the public file.
- The old synthetic example (Japan) has been removed. Do not invent trips presented as real, testimonials, or numbers.

## Product Principles

1. **Today first.** During the trip, the most important information is the current day: it must be reachable in one tap, without searching.
2. **The document where it's needed.** A booking lives next to the step it refers to, not in a separate archive.
3. **Reliable without a connection.** If it doesn't work offline, it doesn't work when it matters.
4. **One person edits, everyone reads.** The companions' experience is consultation: simple, never confusing, never editable by mistake.
5. **Easy to plan, fast to consult.** The desktop serves to organize; the phone serves to know, at a glance.
