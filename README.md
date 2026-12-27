# ZED West E5 — buyer assistant demo

A walkable page for one flat at ZED West E5, built from the developer's published plan and
listing data, with an assistant that answers only from that data and says plainly when it has
none. A question the assistant cannot answer is logged on the desk page for the office.

Demo build by the5vs. Every figure comes from the listing data in `zt/unit.json`; the interiors
are a representation, not the developer's photography.

- `index.html` — the building, three rooms to walk into
- `room.html?r=02` — a room, with the assistant panel
- `office.html` — what the office would see: the questions the assistant could not answer
- `for-the-office.html` — one page for the broker

Static files only. Nothing is sent anywhere; anything the desk page shows is stored in the
browser that opened it.
