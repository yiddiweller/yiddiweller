# Builds

One sequential build number for the whole platform. Not two tracks.

`Build 001`, `Build 002`, `Build 003`, and so on. Beta and production share the
same sequence: a build keeps its number as it moves from one to the other, so
two environments running the same number are running the same thing.

The commit SHA remains the technical source of truth underneath. This file is
the human-readable record, and it is the whole system. No version database, no
tooling, nothing to keep in sync.

---

## Current state

| Environment | Build | Last commit that changed the running system |
| --- | --- | --- |
| Production | **Build 004**, with public-site edits | `d4cd3e9` |
| Beta | **Build 005** | `4af8c0c` |

**Beta is ahead, which is the normal state during testing.** Build 004 was
promoted on 2026-09-16 by fast-forward and is what production runs. Build 005 —
Delivery: Stages A and B, and Stage C's visible Review surfaces (Implementation
D/E) — is on beta, has passed manual acceptance there, and is **not promoted**:
the gates below have to close first. Stage C is now complete (Stages F and G
closed, below); Approvals has its foundation (H1, accepted on beta) and its
domain (H2) — nothing visible yet.

**Production also carries public-site edits made on 2026-11-11**, outside
Build 005 and claiming no build number: the homepage shows the name alone with
Contact beneath it, the Work page and its project pages are removed (`/work`
answers 404), the header is the signature mark alone, the footer reads *Follow
@yiddiweller*, Send message is a pill, and small links have 44px tap targets
(`c92dab4`, `205793a`, `c3f505f`, `7590a0e`, each reached `main` by
fast-forward). On 2026-12-20 the profile icons left the footer: *Follow
@yiddiweller* now opens a black screen with the profiles in the middle, as
icons alone (`a0f2ef1`, `07e7926`); the hairline above the footer is gone
(`dd279e5`). On 2026-12-21 the Atwe icon became the brand's @ mark, traced
from the artwork supplied (`d4cd3e9`). Each was merged into beta,
which therefore still contains `main`. Nothing from Build 005 went with them.

**The commits above are the last ones that changed anything**, which is not
always where the branch now points. A documentation commit changes nothing about
the running system, so it claims no number and does not move the build —
Build 003's own commit was `1e4af21`, and production ran `8d0fd80` on top of it
until this promotion. Beta likewise carries documentation on top of `4af8c0c`,
the last of the three fixes Stage C's manual acceptance produced, including the
commit that recorded that acceptance.

---

## How a number moves

A build number is claimed once, when work is ready for beta, and does not
change afterwards.

```
work merged to beta   →  Build 002 claimed
                         beta = Build 002, production = Build 001
approved and promoted →  production = Build 002
                         both environments now Build 002
next meaningful work  →  Build 003 claimed
```

Beta running a higher number than production is the normal state during
testing, not a discrepancy. It means exactly one thing: a build is being
verified and has not been promoted yet.

**A number is never reused and never reassigned.** If a build is abandoned
rather than promoted, its number is retired with it and the next work takes the
following number. Renumbering would break the one property that makes this
useful, which is that a number always refers to the same code.

---

## What earns a number

A build number marks something worth referring to again in conversation, a
changelog, or a release note.

**Earns one:** a feature, a schema change, a security or infrastructure change,
an accessibility or performance fix people would notice, anything that changes
what the site or platform does.

**Does not:** documentation, comments, a typo corrected and redeployed, or
repeated deploys of the same code. If nothing about the running system is
different, nothing has been built.

When in doubt, do not claim a number. An unnumbered deploy costs nothing; a
number that refers to nothing in particular makes every other number less
trustworthy.

---

## Build log

### Build 005 — Delivery

**Stages A and B are verified on beta, by hand.** Not released, not promoted,
and Build 005 claims no production state. Production has no bucket and has not
been touched by Build 005 at all.

The architecture is locked in [`delivery.md`](./delivery.md). Stage A builds the
storage adapter and Files; Presentations, Reviews and Approvals exist as schema
and nothing else.

- **File bytes live in a private Railway Storage Bucket**, reached through an
  S3 adapter named after nothing. Beta has its five bucket variables through
  Railway Variable References; **production has none and gets none until
  Build 005 is promoted.**
- **A row exists before its bytes.** An upload reserves a `pending` row, the
  browser sends bytes straight to storage, and an authenticated `HEAD` decides
  whether anything becomes `ready` — because a presigned PUT cannot enforce a
  size. Then a server-side copy to a permanent key the browser has no URL for,
  and only then the row.
- **Downloads are a 302 to a sixty-second signed URL**, authorized by one query
  that carries membership, published state, ownership, readiness, visibility and
  archive state together.
- **A shared file is looked at, not only fetched.** One `viewerKind()` maps a
  stored content type to exactly one of five outcomes — image, PDF, video,
  audio, or a download card — and one `FileViewer` component renders all five
  for clients and staff alike. Matches are exact, never by prefix, so
  `image/svg+xml` stays a download card: an SVG served from our own origin is
  stored XSS. Inline URLs last fifteen minutes because seeking in a video is a
  fresh request against the same URL; downloads still last sixty seconds. Full
  view never crops.
- **The bucket expires nothing**, so `npm run storage:sweep` does — bounded,
  idempotent, object before row, and refusing any key that is not `pending/`.
  **Not yet scheduled.**
- Seven tables, additive migration `0004_delivery.sql`, rehearsed against a
  realistic Build 004 database: every row preserved, upgraded schema identical
  to one built from scratch, Build 004 code still writes cleanly to it.

**Stage B — Presentations and immutable Revisions.** Implemented, and
**manually accepted on the real Railway beta deployment** — Studio on a desktop,
the client on a real phone. The full record is in
[`delivery.md`](./delivery.md#stage-b-is-verified-on-beta); the journey it
proves end to end is draft → Studio Preview → publish Revision 1 → client
Revision 1 → edit the private draft → client stays on Revision 1 → publish
Revision 2 → client Revision 2 → client Previous versions → Revision 1 → Studio's
frozen Version 1 → unshare refused → archive refused.

- **`0005_delivery_integrity.sql`**, additive, applied before the first line of
  Presentation code: `presentations.current_revision_id` bound by composite key
  to a Revision **of its own Presentation** where it previously carried no
  foreign key at all, a CHECK that `published` means there is something to show,
  and `display_name_snapshot` required on exactly the revision items that have
  one. Rehearsed on both paths — Build 004 → `0004` → `0005`, and a Stage A
  database already holding Presentation rows → `0005`. Every row preserved;
  upgraded schema byte-identical to a fresh one.
- **Publishing is one transaction with its optimistic gate as the last write**,
  so a loser unwinds the files it shared, the activity it wrote and both
  immutable tables it filled. A test forces that final statement to fail and
  asserts nothing survives.
- **Revision numbers come from a row lock, not a MAX.** Two simultaneous
  publishes produce one Revision and one clean conflict.
- **Publishing shares the files it references**, and staff are shown which ones
  before they press the button. A file a published Presentation shows cannot
  then be unshared.
- **Clients may revisit every published version**; the latest is primary and the
  rest sit behind one quiet control. Withdrawing takes the whole Presentation
  back, history included, and deletes nothing.
- **One `PresentationView` renders the client page, the historical version and
  the staff preview**, with a regression test comparing the structure of two of
  them — the `WorkroomOverview` lesson, applied before it could be learned twice.
- **Manual beta acceptance found one defect and it is fixed.** Studio Preview
  rendered a draft's internal image through the client's file routes, which
  correctly refuse anything unshared — and the same fault left a *published*
  version broken for staff, because a Studio session cannot use client routes at
  all. Paths were being treated as content and frozen into the snapshot; they
  are now supplied per surface at render time, with `clientVisible()` untouched
  and nothing shared early. Four regression tests fail against the old
  behaviour. **Retested on beta and it passes** — the internal image renders in
  Preview, the File is still `internal` afterwards, and one `PresentationView`
  over one `FileViewer` serves all three surfaces.
- **Browser-native confirmations were found during acceptance and replaced.**
  Every occurrence was classified first — needs confirming, belongs inline as
  status, or should never have asked — and what remained was rebuilt on one
  `ConfirmDialog` on native `<dialog>`. Verified by hand on beta: publishing
  reads *Publish presentation? / One file will also be shared with the client. /
  Cancel · Publish.* A source scan keeps a native one from coming back.
- **The client invitation journey failed three times on beta before it
  succeeded**, for three unrelated reasons — a landing page promising what the
  acceptance refused, three refusal layers that answered alike, and a limiter
  keyed on the address rather than the invitation — plus one configuration
  fault, a beta variable set as `CLIENT_AUTH_SECRE`. All four are recorded in
  [`client-auth.md`](./client-auth.md). After them, a real client accepted, the
  Workroom moved to 1 member / 0 waiting, Studio showed HAS ACCESS, and later
  returns went through the ordinary sign-in — the invitation stays single use.

**Stage C — Reviews.** **The basic threaded workflow is built and manually
accepted on real beta; Stage C is not complete.** Migration `0006_reviews.sql` is
applied and accepted on beta; `lib/db/reviews.ts` holds the round lifecycle, the
notes and the anchors; `lib/workrooms/review-view.ts` is the only producer of
client-visible Review data; both worlds have a guarded action layer; and
`ReviewThread` renders the round for the client and for Studio. Implementations
A (schema), B (domain and concurrency), C (authorization and projection) and D/E
(the surfaces) are accepted. **Stage F**, drawing precise anchors, and **Stage
G**, notifications, are not built. The journey and its three defects are
recorded in [`delivery.md`](./delivery.md) under *Reviews are verified on beta*.
*(Since then Stage F and Stage G have both closed, so **Stage C is complete**.)*

- **Every write goes through one module, and every mutation opens by locking
  the Review row** — the round's serialization point. The order is
  `presentations → presentation_reviews → presentation_review_notes` and is
  never acquired upward; `reopenReview` and `publishPresentation` are the only
  two that reach the first, and both take it before the Review.
- **Publishing ends the round on the version it replaces, inside the publish
  transaction**, and touches nothing inside it: no note resolved, nothing
  copied forward, no round created for the new Revision, and an open round
  never blocks a publish.
- **The lock is proved under real simultaneous transactions**, not sequential
  awaits — ten races, each run in both start orders because the first call
  started reliably wins, which one race proved by going the same way six times
  out of six before it was fixed.
- **A type is not a guard**: the CHECK refuses a root that admits to being the
  studio's, but a studio actor cast into the client's shape would have been
  stored as a client. The domain refuses the actor. Found by a test that
  expected the database to catch it and watched it not.
- **One projection for both worlds, and no database identifier anywhere in
  it.** A note is named by its ordinal, an item by its position; a removed
  note's words leave for nobody, Studio included; a withdrawn round projects as
  null; and a stored anchor outside the vocabulary fails closed. The leak tests
  assert against the whole serialized result rather than named fields, and
  prove the markers were really seeded before asserting they are gone.
- **No `version` reaches a browser**, because the round's row lock already does
  what an optimistic check from a form would have done.
- **Every boundary refusal is the same null** — wrong Workroom, Presentation,
  Revision, note, membership or a withdrawn round.

- **A Revision holds one Review round, ever** — a full `UNIQUE`, not a partial
  index over open rows — and the row cannot be deleted or truncated, because a
  unique constraint somebody can delete their way around is not a rule.
- **Feedback belongs to the exact Revision, proved by the database.** A note
  carries its Revision as well as its Review, and two composite foreign keys
  pivot on it, so a note on Revision 2 **cannot** reference an item from
  Revision 1 even inside one Workroom. Tenancy alone had allowed it.
- **Replies are depth one, enforced in PostgreSQL**, not by the interface: a
  reply's parent must itself be a root. This reverses the no-threads rule, on
  the benchmark evidence the Stage B lock said would be re-argued rather than
  inherited.
- **Removal is a tombstone, not a delete** — the author's own, inside fifteen
  minutes, before any reply, never undone, and the body is returned to no
  surface afterwards, staff included.
- **Corrective, not additive.** It drops the eight columns of `0004`'s
  one-response model, which was free only because the table had never held a
  row — and the migration opens with a guard that refuses to run if it ever
  does. Rehearsed on both paths and compared byte-for-byte against a database
  built from scratch.
- **A CHECK passes when its expression is NULL**, and the first closure
  constraint did exactly that for the row it existed to refuse. Found by a test
  asserting against PostgreSQL rather than by reading the SQL.
- **Both Review surfaces are built.** One `ReviewThread`, four routes, and no
  `if (isStaff)` inside it: Studio renders the `ClientReview` the client does,
  from the same component, with its own stylesheet built from the global tokens
  rather than either world's. A page supplies one sentence and a set of server
  actions, and nothing else.
- **What a surface may draw is a capability sidecar**, computed on the server in
  the same request from the same rows — booleans keyed by a note's ordinal, no
  words and no identifiers. It exists because *did this person write it* and
  *are the fifteen minutes still running* are the two questions a page cannot
  answer for itself. **It is guidance, not security**: a test presses every
  control it withholds and watches the domain refuse each one, then asserts the
  round is byte-identical afterwards.
- **Studio's lifecycle is a separate object with no Review content in it** —
  never requested, open, closed, superseded, withdrawn. A withdrawn round
  projects as null to both worlds, correctly, and Studio still has to tell that
  from one nobody asked for. *Take the request back* disappears permanently the
  moment anybody writes, a comment that was taken back included.
- **The studio may correct and take back its own reply**, which Implementation C
  left out while Studio could not write at all. `claimOwnNote` compares the
  author key, so it reaches a studio reply and never a client's words.
- **One `ConfirmDialog` now serves both worlds.** A modal renders in the top
  layer, outside any token root, so `.dialog` composes Studio's token block onto
  itself. Verified in a real browser inside a Workroom.
- **A pre-existing rendering defect was found by reviewing the rendered page**:
  `.roomMeta` was a `<span>` carrying a `margin-top`, so *Previous versions*
  read `Version 120 Sept, 13:49` at every width. One line of CSS.
- **Manual beta acceptance found the item locator missing, and the cause was
  two position spaces.** A draft's `position` is an ordering key with gaps in
  it; a Revision's items were written densely by array index while the frozen
  snapshot kept the draft's numbers. The client's subject picker sent one and
  `createReviewNote` resolved the other. Reproduced through the real form
  against a real database: picking the fourth block attached the note to the
  fifth, and picking the last block was refused outright. A published Revision
  now numbers its blocks by their place in its own sequence, and `readSnapshot`
  renumbers on the way out so Revisions frozen before the fix read correctly —
  immutable rows read rather than rewritten.
- **A note's block and a note's precision are two fields now.** `subject` says
  which block; `anchor` says where inside it and is absent for all of the
  feedback this build can produce. A block that cannot be named renders as
  `Item N` rather than as nothing.
- **A second test defect fell out of it**: an `RSC: 1` request is answered with
  a 307, so the flight half of the leak tests had been reading a zero-byte body.
  It follows the redirect now and asserts the payload is non-empty before
  searching it.
- **Manual beta acceptance then found the tombstone still wearing the note's
  header.** A removed comment read *Yehuda Weller · 23 Sept, 20:44 · This was
  taken back.* — the words were gone and everything around them was not, which
  narrates who took something back and when. A removed note is now its own type
  carrying `{ n, removed: true }` and nothing else, so there is no author, time,
  block, anchor, resolution or edit state on it to render **or to serialize**;
  reading one does not compile. It renders as `Comment removed`, in both worlds,
  for a removed root and a removed reply alike — the copy the Stage C lock had
  specified from the start.
- **A third test defect fell out of that one.** The projection's own
  removed-note test asserted the author's name was absent from the response
  while the same person also wrote the live note beside it, so it would have
  passed however badly the tombstone leaked. Every tombstone fixture is now
  built so the removed note's author, block and resolver appear nowhere else.
- **The publish confirmation did not say it would end a round.** Beta reached
  the moment of publishing Version 3 over Version 2's open round and was told
  only that the client would see something new. It now names the version by
  number and, for an open round and only an open round, adds *Feedback on
  Version 2 will close and remain available as read-only history.* No round, a
  staff-closed round and a withdrawn round say nothing about feedback, because
  publishing changes none of them. Publish semantics are untouched.
- **Implementation D/E is manually accepted on real beta.** Request, general
  and item-level feedback, a studio reply, resolve and reopen, correct, take
  back, close and reopen the round, and publishing over it — the old round
  superseded and readable as history in both worlds, the new version starting
  with none. The three defects above were each found by that walk and each
  retested there after its fix. The one note attached to the wrong block during
  defect A was left as it is rather than rewritten.
- **Move up and Move down never worked.** `moveItem` parked the moving block
  at position `-1` before swapping, and `presentation_items_position_check`
  refused it, so every press threw. The one test of it was refused for a stale
  version first and never reached the write; Stage F1's tests reached it. The
  two blocks now exchange the positions they already hold — the neighbour that
  exists, gaps and all — with no parking step and nothing renumbered. Published
  Revisions are untouched. Studio then stopped offering a move that could not
  happen: the first block has no *Move up*, the last no *Move down*, a lone
  block neither, decided by rendered order rather than by `position`.
- **Reordering is manually accepted on real Railway beta**, on `e2c6148`: *Move
  up* changed the real draft order and *Move down* changed it back; the top
  block rendered only *Move down* and the bottom only *Move up*; after a move
  the controls followed the new order; the impossible edge controls were absent
  from the DOM; and the published version stayed separate from the draft edits.
- **Stage F1 and F2 are built; neither is usable yet.** F1 is one canonical
  anchor parser and the geometry and label primitives. F2 displays what is
  stored: a locator shows an image point or pauses a player at the moment, on
  the note's own Revision only, and Studio's draft page links to that
  Revision's page. Browser-tested locally; **not manually accepted on beta**,
  because nothing a person can reach creates a precise anchor yet.
- **F2 passed a real-beta regression smoke** — Brand Direction, reorder,
  historical Version 2 and its Review, tombstone all intact. Not acceptance of
  precise anchors.
- **Stage F3 — audio capture: implemented, automated tests pass, real-beta
  manual acceptance pass.** A client's new point about a recording can carry a
  moment or a stretch, chosen on the native player with *Use this moment* or
  *Start here* / *End here*, kept in the draft with *Change* and *Clear*, and
  sent through the existing action. Walked on a real iPhone against
  *Schick's Take Home Foods.m4a*: a moment at 0:01 and a stretch 0:01–0:02
  were each kept in the composer, sent, and found again by their locators —
  the client's and Studio's, which opened the immutable Version 2 — seeking to
  0:01 and staying paused. The range interaction was usable on the phone.
  Record: *F3 is verified on beta* in `docs/delivery.md`.
- **Dates and times are New York's, on a 12-hour clock**, everywhere a person
  reads one, in both worlds, through one formatter
  and one component, identical on the server and in the browser. Display only —
  stored timestamps are untouched.
- **Dates are month first**, the U.S. order: *September 24, 2026 · 11:26 PM*
  wherever somebody reads, *Sep 24, 2026 · 11:26 PM* only in Studio's dense list
  rows and board cards. Same zone, same clock, display only. Visually accepted
  on real beta during the F3 walk.
- **A Lead's follow-up is now read as New York time.** It was `new Date(raw)`,
  which reads a `datetime-local` in the server's zone (UTC on Railway): a time
  typed in New York was stored four or five hours early and moved again on
  every later save of the lead. `readWallTime` interprets the field as New York
  wall-clock time in any process or browser zone, and refuses a time the clocks
  skip or repeat. No migration; **historical follow-ups were not rewritten** —
  `docs/studio.md` has a query for reviewing them by hand.
- **An `.m4a` plays inline.** Beta found an iPhone recording labelled *audio*
  in Files and shown as a download card in the Presentation: the viewer's
  exact list had `audio/mp4` but not `audio/x-m4a`, the type Safari and
  Chromium declare for an M4A. It is now on the list, by exact name, so the
  one native `<audio>` renders it and F3 can capture on it. Files show the
  player at once; a Presentation shows it from its next published Revision,
  because each Revision keeps the viewer it froze. **Cleared on a real iPhone**
  in the F3 walk.
- **Stage F4.0 — an `.mov` plays inline: implemented, automated tests pass,
  real-beta manual acceptance pass.** Every iPhone video is an `.mov`, declared
  `video/quicktime`; beta's *IMG_0044.mov* read *video* in Files and was a
  download card everywhere. `video/quicktime` is now on the viewer's list by
  exact name — no parameters, no `video/x-quicktime`, never a file extension —
  so the one native `<video>` renders it. Whether a browser can decode the
  codec inside is the browser's to say; the Download link stays under every
  file. Files show the player at once; a Presentation from its next published
  Revision. Walked on beta in the Files viewer against *IMG_0044.mov* (about
  15 MB): picture, sound, seeking and pausing after a seek all work in desktop
  Chrome and on a real iPhone in Safari, with *Download original* still there.
- **Stage F4.1 — video capture: implemented, automated tests pass, not yet
  walked on beta.** F3's panel and rules, unchanged, now open under a video's
  own native player when the Revision froze it as `video`: *Use this moment*,
  *Start here* / *End here*, *Change*, *Clear*, sent as the same time anchors
  through the same action, and found again by the same locators, paused. A MOV
  frozen as a download before F4.0 never takes a time. The capture module is
  renamed `time-capture.ts`. Audio behaviour is unchanged.
- **Stage F5.1 — image point rules and eligibility: implemented, automated
  tests pass; nothing visible.** One pure module, `point-capture.ts`, turns a
  press into a point on the picture through F1's geometry — refusing the
  letterbox rather than clamping into it — moves one by arrow key, and says it
  as *A point on {name}*. A block whose Revision froze it as an image is marked
  as taking a point; an image frozen as a download never is. No page offers a
  point until F5.2. The F5 decisions — the copy, keyboard placement, and that
  only a press on the picture itself is ever a placement — are locked in
  `docs/delivery.md`.
- **Stage F5.2 — visible image point capture: implemented, automated tests
  pass, real-beta manual acceptance pass.** *Point to it* on a picture the Revision froze
  as an image; a press on the picture places F2's marker, a second press moves
  it, a press beside it is refused and said; arrow keys work too; *Done* gives
  the composer *A point on {name}* with *Change* and *Clear*, and the point is
  sent through the existing action and found again by the existing locators.
  Only the picture's own stage is a placement surface, and only while a point
  is being chosen — never Done, Cancel, a link, the composer or another
  picture.
- **F5.2 walked on a real iPhone** in *Image review test*: Point to it, a
  finger tap, Done, the comment and its point sent and shown afterwards. The
  walk asked for one refinement, F5.2A.
- **Stage F5.2A — drag to fine-tune: implemented, automated tests pass,
  real-beta manual acceptance pass.** While a point is being chosen, its marker can be
  pressed and dragged; the ring stays 22px and an invisible 44px handle takes
  the press. Only a gesture that starts on the marker drags it — anywhere else
  still scrolls or taps — and a drag off the picture leaves the point at the
  last place on it. A sent point's marker is never draggable. Arrows, lines,
  shapes, freehand, colours and several points per comment stay deferred.
- **Stage F5 — image point feedback: closed.** F5.1, F5.2 and F5.2A are
  implemented, their automated tests pass, and they pass real-beta manual
  acceptance on a real iPhone in *Image review test*: a point placed with a
  finger, sent with a comment, shown correctly afterwards, fine-tuned by
  dragging the marker, and read-only once sent. Keyboard placement, the
  letterbox, history, event scoping and malformed anchors rest on the
  automated suites, not the walk. Record: *F5 is verified on beta* in
  `docs/delivery.md`. Arrows, lines, rectangles, freehand, colours, image
  regions, several points per comment, spatial video annotation and PDF
  precision stay deferred.
- **Stage F6.1 — signed media recovery foundation: implemented, automated
  tests pass; nothing visible.** The view URL's lifetime now comes from one
  function, still fifteen minutes, with a beta-only override that can only
  shorten it (honoured only where `SITE_ENV=preview`, and refused by
  `env:check` anywhere else). The rules for recovering a player whose URL has
  expired — one refresh, never a loop, always ending paused — are written and
  tested as data, and the test bucket now lets a signed URL expire. F6.2 will
  wire them to the players. Images and PDFs stay outside automatic recovery;
  `ResponseCacheControl` hardening is deferred.
- **Stage F6.2 — visible audio and video recovery: implemented, automated
  tests pass, not manually accepted.** An audio or video player whose signed
  address has lapsed goes back through our own view route — authorized afresh
  every time, so withdrawn access is refused — and is put back where it was,
  **always paused**. One automatic refresh per window; if it fails, one calm
  line under that player offers *Try again* beside the download. Locators land
  on their own moment and an open precise-time capture keeps its draft through
  a recovery. A refresh leaves one log line with the route and the viewer kind
  only. Images and PDFs are unchanged. In Chromium the lapse is reported about
  thirty seconds after the seek that meets it, so that is when recovery
  begins. The real-beta expiry walk (F6.3) is next.
- **Stage F6.3 — real-beta expiry walk: manual acceptance passes. Stage F6
  — signed media recovery — is closed.** With the view lifetime shortened to
  sixty seconds on beta for the walk only, a lapsed address recovered by itself
  — after a noticeable loading delay, at the position sought, paused, with no
  autoplay — for video in desktop Chrome and in iPhone Safari and for audio in
  iPhone Safari, and a saved audio moment, *At 0:01*, pressed after expiry
  landed at 0:01, paused. The broader rules — one automatic refresh per window,
  withdrawn access refused, *Try again*, capture and locator edge cases,
  history, the log and the leak rules — rest on the automated suites. The
  sixty-second override was then deleted from Railway beta and beta
  redeployed, so the view URL is back to fifteen minutes. `ResponseCacheControl`
  hardening stays deferred, outside F6. Record: *F6 is verified on beta* in
  `docs/delivery.md`.
- **Stage F — precise feedback and return to context — is closed:** F1 the
  anchor foundation, F2 return to context, F3 audio and F4 video moments and
  stretches, F5 image points and F6 signed media recovery are all complete.
  Image regions, arrows, lines, rectangles, freehand drawing, annotation
  colours, several points in one comment, spatial or frame annotation on
  video, PDF precision, zoom and an annotation toolbar remain **deferred
  future annotation capabilities**, not unfinished Stage F work.
- **Stage G0 — return to the exact page after signing in: implemented,
  automated tests pass, real-beta manual acceptance passes — closed.** A
  signed-out link to one
  version of a Presentation, or to one note in Studio, now survives signing in
  and lands on exactly that page, query included, in its own world only — each
  world with its own strict redirect rule, applied at every hop. The address
  grants nothing: the page still checks access when it is reached. Nothing about
  notifications is built, and no new kind of email is sent. Walked on beta in
  both worlds through the real email: a client returned to the exact Revision
  asked for, and Studio to the exact Revision with `?note=1` intact and the note
  open. The unsafe-redirect, isolation, access and leak cases rest on the
  automated suites. Record: *G0 is verified on beta* in `docs/delivery.md`.
- **Stage G1 — the durable notification foundation: closed.** It has no walk
  of its own; the real-beta G2 and G3 runs exercise it. Migration `0007_notifications.sql` adds
  `notification_deliveries`, Stage G's outbox — intent and delivery state only,
  never an address or a word of anybody's feedback — with the rules, renderer,
  claim-and-retry primitives, transport and preview capture a dispatcher will
  need. As G1 shipped nothing used any of it; G2 wires it. The migration only
  adds; existing Review rows are untouched.
- **Stage G2 — Review notifications wired, and the dispatcher: closed —
  real-beta capture-mode smoke passes.** *Ask for feedback* (and asking
  again after a withdrawal) writes one delivery per eligible client member, and
  a round's first root feedback note writes one to the studio inbox naming that
  note — each in the action's own transaction, sharing the request's one
  persisted timestamp. Replies and every other Review action write nothing.
  One dispatcher re-checks access, renders and sends after commit, used by a
  best-effort drain after the response and by `npm run notifications:dispatch`;
  links name the exact immutable Revision. Studio's dialog now says who will be
  emailed, and its confirmation how many. **Beta is capture-only**:
  `NOTIFICATION_REDIRECT_TO` is set nowhere, no deliberate real Stage G email
  has been sent from beta. No new migration.
  Walked on beta in capture mode, confirmed first by `env:check`: *Ask for
  feedback* on a fresh *Notification test* said *Beta captured the email for 1
  client member; no client email was sent.*, the client's first note saved, and
  no Stage G email arrived. Row contents rest on the automated suites.
- **Stage G2.1 — runtime command packaging fix: closed — real-Railway manual
  acceptance passes.** Beta's console showed `npm run
  notifications:dispatch` failing — the runtime image shipped `scripts/` but not
  the `lib/` modules they import; `storage:sweep` had the same defect. The
  runner now ships `lib/` (856 KB of TypeScript source), both commands run in a
  locally built image, and a test holds the rule. No product behaviour changed.
  After `4b2a477` reached beta, `npm run notifications:dispatch` in the Railway
  console completed with `notification.dispatched` (all counts 0 — the web
  drain had already captured the walk's rows). `storage:sweep` shared the fix,
  and has since run on Railway beta (G3).
- **Stage G3 — scheduled operations: closed — accepted on real Railway beta.**
  Two cron services from the same repository and image: `notifications-dispatch` every
  five minutes and `storage-sweep` daily at 08:17 UTC, each exiting after one
  bounded pass, restart policy Never. On beta the dispatcher gets only
  `DATABASE_URL` and `SITE_ENV=preview` — no Resend key — so it cannot send
  even if misconfigured. No code changed. **The redirected real-email walk was
  skipped by the user's choice**: the final email in a real inbox, a real click
  and real Reply-To are not verified by hand; the automated suites cover the
  rest. Setup: `README.md`, *Scheduled jobs*. Verified on beta exactly as set
  up — branch, start command, schedule, and only the listed variables, the
  dispatcher's being `DATABASE_URL` and `SITE_ENV=preview` — with repeated
  successful dispatcher runs on November 2, 2026, and one manual *Run now* of
  the sweep: `sweep.complete`, nothing to clean. One sweep on October 22 took
  about 14½ minutes; later runs were normal, and it is noted, not changed.
  Record: *G3 is verified on beta* in `docs/delivery.md`.
- **Stage G — review notifications — is complete for Build 005 beta**: G0, G1,
  G2, G2.1 and G3 are closed. The redirected real-email walk was skipped by the
  user's choice and does not hold it open.
- **Stage H1 — the Approvals foundation: built, automated tests pass; nothing
  visible, so nothing to accept by hand.** The H0 architecture, with the user's
  five decisions: approval is asked of **named** client members per request
  (not "any active member"), with no mandatory reason to ask for changes; a
  withdrawn request keeps its partial decisions as history; Activity's dormant
  `approval.decided` becomes `approval.approved` and
  `approval.changes_requested`; Studio's wording will be *Ask for approval*.
  Migration `0008_approvals.sql` is corrective and refuses to run over any
  approval row or `approval.decided` Activity row; it reshapes
  `presentation_approvals` into a request and adds
  `presentation_approval_approvers`, with PostgreSQL holding every transition,
  shape, immutability and tenancy rule and — at commit — the agreement between a
  request and its approvers' decisions. `lib/workrooms/approval-rules.ts` holds
  the same rules, pure. **Accepted on real Railway beta**: the implementation
  (`6b7cbe7`) and its docs follow-up (`0d8673b`) deployed, startup ran
  `db:migrate` → `migrate.complete` → `next start` → Ready, with no migration
  refusal, no legacy-row guard failure and no startup error, and beta loads
  normally. (Railway does not log migration filenames individually, so this
  records the deployment succeeding, not a line naming `0008`.)
- **Stage H2 — the Approvals domain: built, automated tests pass; nothing
  visible, so no manual acceptance.** `lib/db/approvals.ts` is the only writer:
  ask (named members, re-resolved inside the Workroom; only the current
  published version), withdraw (partial decisions kept), decide (once, no
  reason; under the request's lock, with eligibility and the content hash
  re-checked), and supersession inside the publish transaction. Unpublishing
  after a decision is **allowed and erases nothing**; a pending request cannot
  be decided while unpublished, and the next publish supersedes it. Audit for
  every action, Activity only when a request is asked about or ends, a
  client-safe view with no ids, server-computed `canDecide`, and Studio's
  lifecycle with lost-access warnings. **No Approval UI, route, action or
  email exists yet** — H3 (Studio) and H4 (client).
- **Approvals is Build 005's remaining product work. Build 005 is not
  complete**, and is not promoted until the gates below are closed.

**Stage A beta acceptance.** Migration `0004` deployed and applied. `npm run
storage:verify` was run **inside the real beta app container against the real
Railway Storage Bucket** and every check passed: presigned PUT accepted,
authenticated HEAD returning a real size and ETag, server-side `CopyObject`,
presigned GET returning the correct bytes, forced `attachment` disposition
honoured, multipart upload, pending deletion, a clean 404 for a missing object,
and **an unsigned GET refused — the bucket is private.**

By hand: Studio Files loaded, `unnamed.png` uploaded, 1.4 MB stored, default
`internal`, Share moved it to `shared`. Then — after `5f3d206` — the client-safe
Preview showed the Files section, the file, a safe type and size, `Open files →`
and the `file.shared` Activity line, with one shared `WorkroomOverview`
component keeping the Preview and the real client overview aligned.

**What Build 005 has still not done**, and none of it is blocked by the above.
These are the gates between beta and production:

- **No production bucket exists**, and none is created until promotion.
- **The sweep is scheduled on beta only.** Production needs its own
  `storage-sweep` cron service, created and verified at promotion.
- **No per-object backup or replication strategy**, which is required before
  Build 005 reaches production — see [`restore-rehearsal.md`](./restore-rehearsal.md).
- **`npm run storage:verify` has not been run in production**, because there is
  nothing there to run it against yet. Beta passing says nothing about a bucket
  that does not exist.
- **The notification dispatcher is scheduled on beta only.** Production needs
  its own `notifications-dispatch` cron service — with production's mail and
  link variables, and never `SITE_ENV` or `NOTIFICATION_REDIRECT_TO` — created
  and verified at promotion.
- **The web services' health check and restart policy live in `railway.json`,
  which Railway stops reading on 2026-12-01.** They must be set in each web
  service's dashboard, beta and production, before then.
- **`npm run env:check` has not been run against production for Build 005's
  variables.** Beta had `CLIENT_AUTH_SECRE` for a whole round of investigation;
  one command would have found it, and one command is the gate.

Separately from those gates, and not claimed either way as a gate: **Stage C is
complete** — Implementations A to E accepted, and Stage F and Stage G, the two
parts it was waiting on, both closed — and **Approvals has its schema
foundation (H1)** and is read or written by no product code yet. Production
will apply `0004` through `0008` together at promotion.

The viewer, Stage B and Stage C's Review surfaces were all on this list and are
no longer: the viewer was accepted on beta by hand — image, PDF, MP4 and video
seeking — Stage B's acceptance is recorded above, and Implementation D/E's is
recorded in [`delivery.md`](./delivery.md).

---

### Build 004 — Client workrooms

Commits `53d07fd` … `6b4ca20`. **In production, verified.** Promoted
2026-09-16 by fast-forward, so production and beta sit on the identical commit
`6b4ca20bafb69db794636baf8b87798b95f806c2`.

**Production acceptance.** The deployment succeeded, migration `0003` completed
successfully, and the Next.js application started. Studio is healthy on
`studio.yiddiweller.com` and **Workrooms** appears in its navigation under
DELIVERY. A controlled test Client, Contact and Project were created against
the live service, a Workroom was created from that Project, its draft state
behaved as designed, and publishing it worked.

Those four records are still in production and are the only rows there that are
not real business data. Archive them when they have served their purpose —
archive, never delete, like everything else in the business core.

**What production acceptance deliberately did not repeat.** After publishing
the production test Workroom, the invitation → acceptance → client sign-in →
revocation journey was **not** run again against production. It was exercised
in full on beta, recorded immediately below, and this entry does not claim
otherwise. Anybody reading this later should treat that journey as verified on
beta and unproven in production until somebody runs it there.

**Beta acceptance.** Exercised by hand against the running beta deployment:
creating a Workroom from a Project and only from a Project, publishing and
unpublishing it, previewing it as a client sees it, inviting a contact,
opening the invitation link more than once without spending it, accepting it,
signing in and out, requesting a fresh sign-in link, reaching one's own
Workroom and being refused somebody else's, the index listing only what the
viewer may open, revoking access and having it take effect on the next
request, restoring it without a new invitation, an archived Workroom
disappearing from the client's world, a contact with live access refusing to
be archived, a project with an open Workroom refusing to be archived, a
project status change appearing in the client's timeline, the Studio surfaces
for all of it, and the public site and contact flow unchanged throughout.

The five that matter most, and where each was proven:

| | Beta | Production |
| --- | --- | --- |
| Invitation delivery — the email arrived | **passed** | not repeated |
| Invitation acceptance | **passed** | not repeated |
| Client reaches their own Workroom | **passed** | not repeated |
| Client sign-out and sign-in again | **passed** | not repeated |
| Membership revocation takes effect immediately | **passed** | not repeated |

"Not repeated" is not "failed" and not "unknown in principle" — it is a
deliberate choice about how far to exercise a live service with a test client,
recorded so nobody later reads the production column as passed.

Phase 4, and the first client-facing build. Each project can now have one
private space the client is invited into. Nothing about the public site
changed, and nothing about Studio changed except gaining a way to run these.

- **A Workroom is not the Project.** It has its own client-facing title and
  summary, written for the client, and `projects.description` and every `notes`
  field stay where they were written. Nothing reaches a client surface except
  through one named projection.
- **A client is never a row in `user`.** Clients have their own Better Auth
  instance: separate tables, cookie name, secret and API path. A client session
  cannot satisfy a Studio guard, a Studio session cannot open a Workroom, and
  holding both at once confuses neither.
- **Access is explicit, per person, per Workroom.** Being a contact at the
  client grants nothing. Revoking is immediate, because membership is read on
  every request rather than trusted from a session, and it never signs anybody
  out of their other Workrooms.
- **Invitations are single-use, expiring, revocable and resendable**, stored as
  a digest, at most one open per person per Workroom. A `GET` never consumes
  one — mail scanners open links before people do — so the link renders a page
  and a `POST` accepts. Acceptance is one transaction and the session is issued
  only after it commits, by Better Auth's own primitives.
- **The URL is an opaque 26-character identifier**, not the row's UUIDv7, whose
  first bits are the moment the work began. It is unguessable, and it is not
  authorization: every read behind it checks membership server-side.
- **Activity arrived as its own table**, five values from a fixed vocabulary and
  two short labels, with no `metadata` column at all — there is nowhere for an
  internal note to be pasted. Audit records the same business events with the
  actor and the field names; neither reads the other.
- **Audit learned who a client is**, by a second actor column rather than by
  pretending a client is a staff row.
- Rate limiting moved to Better Auth's database-backed limiter for **both**
  instances, in separate tables, which closes an item open since Build 002.
- Fixed in Build 002's own code while building this: a mail **delivery** failure
  threw, turning a real address into a 500 and an unknown one into a 200 — an
  enumeration oracle in the endpoint most carefully written not to be one.

**Hardening after beta acceptance.** Five changes, each from something
measured rather than suspected.

- A client sign-in could be sent to `/studio/clients`. Better Auth refuses
  another origin but cannot know that `/studio` is a second product on this
  one, so the rule is now stated where it belongs: an authentication flow for
  a client may only land on a path under `/workrooms`. Both halves carry a
  `callbackURL` and both are sanitised — fixing only the POST body left the
  verification `GET` still redirecting out of the client world.
- Two invitations to the **same person**, for different Workrooms, accepted in
  the same moment, crashed: neither transaction saw the other's uncommitted
  identity and one died on the unique index. Fixing it exposed a second
  collision that is not a race at all — `contacts` does not make email unique,
  a client identity's email does, so two Contacts sharing one address could
  never both hold access and were reaching the same crash. Both are now a
  reuse or a clean refusal.
- Both sign-in endpoints returned the same status and body for a known and an
  unknown address, and took visibly different times doing it: 28–76ms against
  ~15ms, because only one went on to call the mail provider. Delivery is no
  longer part of the request, and the two are now 17.6ms against 16.0ms with
  overlapping ranges.
- `robots.txt` said `Disallow: /workrooms/`, which is a prefix match and so
  left `/workrooms` itself — the index of everybody's private spaces —
  uncovered. The trailing slash is gone.
- The invitation races are now asserted on every table a successful acceptance
  writes to, rather than on the primary record, and one test proves audit and
  activity roll back with the data by making the last write fail.

### Build 003 — Business core

Commits `e64eaeb` … `1e4af21`. **In production, verified.** Promoted
2026-09-15 by fast-forward, so production and beta sit on the identical commit.

The promotion carried `f22b8f8` across with it — the commit that recorded Build
002's production verification, which claimed no number of its own.

**Production acceptance.** The deployment succeeded, `migrate.complete` was
confirmed in the deploy log, and the seven business-core tables were created
while the Build 001 and 002 tables and their data were left exactly as they
were. The public site stayed operational and visually unchanged throughout, the
contact flow kept working, `yiddiweller.com/studio` and
`yiddiweller.com/studio/clients` still answer 404 on the public host, and
`studio.yiddiweller.com` stayed live for the whole promotion. Clients, Contacts,
Leads, Projects, inquiry → Lead, Lead conversion, the relationships, Search,
Audit and archive protection were each exercised against production, and an
end-to-end business workflow passed. **No new production environment variable
was required.**

Phase 3. The first build holding real business data: Clients, Contacts, Leads
and Projects, the two flows that connect them, and the audit foundation that
had to arrive with them rather than after them. Nothing about the public
experience changed.

- Four concepts, never blurred: a Contact is a person, a Client is the
  relationship, a Lead is an opportunity, a Project is work. One table never
  means two of them. The model is `docs/business-core.md`, written before the
  schema and reviewed against fourteen real situations before a migration was
  generated.
- People attach to clients and to projects through relationship tables, so the
  same person can act for two clients without being duplicated. At most one
  primary each, enforced by a partial unique index rather than by care.
- An inquiry becomes a Lead once, by a deliberate act, in one transaction. The
  inquiry itself is never edited: an unprocessed inquiry is one with no Lead
  pointing at it, so there is no second source of truth to disagree with.
- Converting a Lead writes the client, the project, the relationships and the
  Lead's own outcome together or not at all, and only ever once. A Lead can be
  won before there is a project to point at.
- Optimistic concurrency on every editable record, so a save composed against a
  row somebody else has since changed is refused rather than silently
  overwriting them. It compares an integer `version`, because a `timestamptz`
  cannot be compared honestly across the JavaScript boundary — the first design
  compared `updated_at` and would never have matched.
- Append-only audit, enforced by PostgreSQL against `UPDATE`, `DELETE` and
  `TRUNCATE`, written in the same transaction as the change it describes. It
  records that something changed and never what it now says.
- Archive and restore rather than delete, refused where it would leave the data
  nonsensical — a client with live work, a person who is somebody's only named
  contact, a project whose client is archived.
- One search across all four, four indexed queries in PostgreSQL, no search
  service.
- Home now answers "what needs attention" from conditions that are true of
  rows — an inquiry with no lead, a follow-up whose time has passed, live work
  past its target — never from a flag somebody has to remember to set.
- Navigation grew its second group, Business and Studio, and hides what a
  Member's role cannot reach.
- Fixed while building it: the Studio shell's grid track was a bare `1fr`,
  which refuses to shrink below its content, so the first wide element — the
  pipeline board — made every page scroll sideways on a phone.

Two further defects were found during final hardening, after beta acceptance,
and both are fixed:

- **A record's name travelled in the response that refused the request.**
  `generateMetadata` runs independently of the page component, so a guarded page
  still produced its title, and an inactive member's redirect to the sign-in
  page carried `Northwind Trading — Studio`. All four detail pages now check the
  caller before reading, and a test holds it there.
- **A double-press on an inquiry created one lead but two people.** Both
  transactions reached the "we do not know this person" branch and inserted a
  contact; only one won the lead index, and the loser's contact was committed.
  The losing transaction now rolls back entirely and the caller is sent to the
  lead that exists.

### Build 002 — Studio foundation, authentication and design system

Commit `544e7bb`. **In production, verified.** Promoted 2026-09-15 by
fast-forward, so production and beta sit on the identical commit.

A build keeps one number while it is being finished: the authentication work
and the design system that completes it are both Build 002, and the refinement
commits between them claimed no number of their own.

Phase 2. The first build with a private side: Studio, the internal team world,
served by the same application and told apart by `Host`. Nothing about the
public experience changed.

- Magic-link authentication, invite only. No sign-up form, no password, no
  social provider. A user row is created by accepting an invitation or by the
  one-time owner bootstrap script, and by nothing else.
- Two roles, Owner and Member, and a separate active/inactive status.
  Deactivating deletes live sessions, so access ends immediately.
- Single-use invitations, stored as a digest and expiring in seven days.
- Host routing: Studio at the root of its own host once the subdomain is
  connected, `/studio` on beta and localhost, and 404 on the public host.
- Server-side authorization on every page, layout and action.
- Public routes moved into an `app/(public)/` route group so Studio stops
  inheriting the public header, footer and cursor. No URL changed.
- The runtime image no longer carries drizzle-kit, esbuild and tsx, which an
  optional peer dependency had pulled into it.
- The permanent Studio interface: a left rail on desktop and a drawer on small
  screens, one page architecture every future module plugs into, and a token
  set, component language and accessibility standard recorded in
  `docs/studio-design.md`. Locked before the modules exist so that no later
  build has to redesign the application to add a screen.
- Times render in the reader's own timezone, with the server sending labelled
  UTC so nothing is ever quietly wrong.
- Authorization is called inside the component that reads, before it reads.
  Measuring a guarded page showed that a guard in a parent layout does not stop
  its page running — an anonymous request came back with the protected data in
  the body — and that a `loading.tsx` above a guarded page turns a refusal into
  a 200. Both are now rules, and Studio has no loading boundary.

Requires `APP_URL` and `BETTER_AUTH_SECRET` in every environment that serves
it, and one migration, `0001_studio_staff.sql`, which the deploy applies itself.

**Promotion, 2026-09-15.** Two stages, as planned. The code went first with
`STUDIO_HOST` unset, so Studio was unreachable in production while the deploy
and the migration were verified: five Studio tables created, existing inquiry
data intact, the public site and the contact flow unaffected, and
`yiddiweller.com/studio` still answering 404. Then
`studio.yiddiweller.com` was connected through Railway and Namecheap, verified
by Railway, and `STUDIO_HOST` was set. The first Owner was bootstrapped,
magic-link sign-in was confirmed on the real domain, and Home, Team and Settings
were checked by hand.

`APP_URL` is `https://studio.yiddiweller.com` in production — the Studio origin,
not the public one, because Better Auth builds its links and scopes its cookie
from it. No code change was needed to connect the subdomain.

A production database restore had been rehearsed successfully before promotion;
see [`restore-rehearsal.md`](./restore-rehearsal.md) for what it established
and what it did not.

---

### Build 001 — Phase 1 production foundation

Commit `681fc8e`. In production, verified.

The first release with a real backend underneath the site. Nothing about the
public experience changed except two accessibility corrections.

- PostgreSQL becomes the system of record for contact inquiries. Before this,
  an inquiry's only copy was an email in one inbox.
- Drizzle ORM, committed SQL migrations, and a server-only data layer.
- The image is built from a repository Dockerfile instead of Nixpacks, so no
  application secret is written into image metadata.
- Node 22 pinned by the base image.
- Two WCAG AA contrast failures corrected at the smallest compliant adjustment.
- Separate Railway `production` and `beta` environments, each with its own
  PostgreSQL service.

Everything before Build 001 is unnumbered. It predates the convention, and
numbering it retrospectively would invent history.

---

## Recording a build

Add its entry to the log above when it reaches beta, with the commit and what
changed. Update the current state table when it is promoted. That is the whole
procedure.

Tagging is optional and adds nothing the log does not already carry. If you
want one for a particular build, keep the name in the same sequence:

```bash
git tag -a build-002 <commit> -m "Yiddi Weller — Build 002"
git push origin build-002
```

Railway and GitHub go on showing their own commit and deployment identifiers.
Nothing here changes or competes with them, and no interface displays the build
number yet. None should be built until a phase asks for one.

---

## Superseded

An earlier draft of this file proposed two parallel sequences: `Beta 001`
upward for beta, and semantic versions such as `v1.0.0` for production. That is
no longer the convention and should not be reintroduced. It required translating
between two names for the same code, and semantic versioning promises a
meaning about compatibility that a studio platform with one deployment target
does not need to make.

A `v1.0.0` tag was created locally during that draft and never reached GitHub.
It has been deleted. No published tag or reference carried the old scheme.
