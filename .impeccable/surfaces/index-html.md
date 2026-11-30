---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Itinerary view

Mode: Operate. Primary surface of TripPlanner: day-by-day consultation from the phone (offline too), with in-place editing for the organizer.

Audience and job: the organizer and the travel companions. During the trip they need today's day, the next stop, the booking code and how to get there. Before departure the organizer builds the plan from the desktop with the explicit "Modifica" mode; the shared link (`?vista=condivisa`) never shows the button.

Constraints: Italian, static HTML/CSS/JS, offline via service worker, local time with time zone label, days grouped by city. Online map (MapLibre GL + OpenFreeMap vector, Google-style recolouring) with an SVG stop diagram when there is no network.

Open decisions: data storage beyond localStorage, how the read-only link is published.

## Direction contract

THESIS: Category standard, played straight: map of the day on top, numbered stop list underneath, tab bar at the bottom. It refuses the hero with a destination photo and the map that eats the list.
OWN-WORLD: White and cool light-grey ground, near-black ink, a single action blue (#2563EB) on numbers, selections and actions; white cards with 14px radius and soft offset shadows; system face, tabular numerals for times and codes; consistent 1.75-stroke line icons.
STORY: Open, land on today, see where you are in the day (done stops dimmed, next one highlighted), copy the code with one tap, open the address in Maps. The organizer switches to Modifica and changes stops in place.
FIRST VIEWPORT: Mobile: 240px map with numbered route and floating city/day bar; under it the day chips grouped by city with an "Oggi" button; then the stop cards with transfers between them; tab bar Oggi/Mappa/Prenotazioni/Altro. Desktop: list column on the left at 460px, sticky map on the right.
FORM: canon (category standard, chosen by the user), quality bar Wanderlog, TripIt, Google Maps, Airbnb; seed:3170b40e65e5b5b3.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
