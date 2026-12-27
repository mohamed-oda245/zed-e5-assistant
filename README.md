# زد ويست E5 — المساعد اللي بيمشي المشتري في الشقة

The conversational half of the tour: a buyer asks, and the view moves in the same act.
Egyptian Arabic by default, English when the buyer writes English, arabizi understood.

## Run it

```bash
node server.mjs          # http://localhost:4173
```

No dependencies, nothing to install. Without a model key it runs on the built-in
resolver, which is the path that answers every buyer question in the demo.
To let free text route through a model instead of the resolver, put one key in the
environment (the key never reaches the page):

```bash
GROQ_API_KEY=gsk_... node server.mjs                       # Groq free tier
OPENROUTER_API_KEY=sk-or-... node server.mjs               # OpenRouter free models
```

The page also opens straight from the zip (`index.html`) with no server at all; in
that mode the resolver does the routing and leads stay in the browser.

## What is on the page

- `index.html` — the desk page (building level) with the assistant bar.
- `room.html?r=03` — a room; the assistant is the same bar, over the panorama.
- `office.html` — the local copy of the record the office receives.
- `for-the-office.html` — the one-page leave-behind: what lands in the office's inbox.
- `BROKER-DEMO.md` — the five-minute demo script and the question bank.: phone if given, unit, and every
  question the assistant could not answer. Demo link only; the buyer never sees it.
- `zt/` — the assistant itself: `tour-adapter.js` (the view contract),
  `brain.js` (routing and the words), `panel.js` (the bar), `assistant.css`.

## The rule that cannot be relaxed

The model never writes a fact. It returns a route (`topic`, `room`), and the sentence
is composed from the tour's own room table (`ZATour.listRooms()`). A number that is
not in that table has no path to the screen. Price, delivery date, availability,
facing, floor count, parking, finishing and payment plans are not in the data, so the
assistant says it will get the office to confirm, asks for a number to reach the buyer
on, and writes the question into the office's record.

## Wiring it to the spatial lane

`zt/tour-adapter.js` speaks the published view contract (`openCompound`, `openBuilding`,
`openFloor`, `openUnit`, `openRoom`, `back`, `highlight`, `lookAt`, plus
`listRooms`/`listBuildings`/`listFloors`). If `window.ZEDTour` exists it is used as-is.
If it does not, the same calls are served by today's page: `openRoom` switches the
panorama, a room with `has_view:false` opens the plan and lights its row, and
`openBuilding` returns to the desk page. Nothing in the assistant changes when the
spatial layer lands.

## Where a lead goes

`POST /api/lead` appends the record to `leads.jsonl` and then delivers it on the first
channel that is configured:

```bash
LEAD_WEBHOOK_URL=https://... node server.mjs          # any endpoint that takes JSON
RESEND_API_KEY=re_... LEAD_EMAIL=office@example.com node server.mjs   # email, free tier
```

Resend's free tier needs no card and no domain: the key plus the office address is
enough, and the email leaves as `onboarding@resend.dev` unless `LEAD_FROM` names a
verified sender. With neither set the record stays local and `office.html` reads it.
The response says which path was used: `{"ok":true,"delivered":"email"}`.

The email carries the phone, the unit, every question the assistant could not answer
in the buyer's own words, and the last lines of the conversation.

## Before it goes to a client

- Replace `office.html` delivery: point `POST /api/lead` at the office's inbox or
  WhatsApp. It already appends to `leads.jsonl`.
- The plan row highlight and the "سجل المكتب · ديمو" link are demo affordances.
- Room areas come from `zt/unit.json`, which is generated from the plan manifest.

Sources: developer brochure p.39, 3 BED STANDARD; room table and plan from the published
tour. No area figure is printed on any page until `zt/unit.json` marks `areas_status` final. Interior views are a representation, not the developer's photographs.
