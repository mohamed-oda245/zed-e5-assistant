# The assistant, one page

**Shape.** Not a chat window on a tour. The answer and the move are one act, so the
assistant is a caption bar across the bottom of the view with the input inside it, and
it never covers the room it is describing. One line at a time, large, over the space it
belongs to. The conversation opens upward when the buyer pulls it.

**First ten seconds.** The desk page, no self-introduction. One line: "شقة 3 غرف نوم في
عمارة E5، على الدور النموذجي. اسألني اللي يهمك." Under it four chips: المساحة
كام، السعر كام، الدور الكام، الاستلام إمتى. A chip is a real message. Gone after the
first answer.

**How a question becomes a move.** Four moves, only the one the data supports:
open the room (three have interiors), open the plan and light the row (the nine that
have none), go up a level (floor, building, compound), or no move at all where the
honest answer is a sentence.

**The six questions buyers ask first.** Price, delivery, availability, view: not in the
data, so the assistant says it will get the office to confirm, asks for a number in the
same breath, and writes the question into the office's record. Size: measured room area from `zt/unit.json`, printed only once the file marks `areas_status` final. Floor: the building comes back on screen, and the block and floor are the office's,
because the brochure states neither and E5 is ten blocks, not a tower.

**Why it cannot invent.** The model returns a route; the app writes the sentence from
`listRooms()`. A number outside that table has no path to the screen.

**The commercial half.** Every deferred question becomes a lead the office receives:
name if given, phone if given, unit, and the exact questions that went unanswered
(`office.html`, and `POST /api/lead` in production).
