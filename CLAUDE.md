# CLAUDE.md

Guidance for working in this repo. Read this first.

> **Status (2026-12-24): finished and live.** Version 1.1 made the app installable and
> usable offline, more private, and gave it releases (see
> [Offline and install](#offline-and-install), [Privacy](#privacy) and
> [Releases](#releases)). It was tested on a Linux laptop, in Brave 159 and Firefox 162,
> and on the maintainer's phone, who also reviewed the new Arabic texts. The tag is
> `v1.1.0`. Not tested yet: iPhone and Safari.
>
> **Not released yet (2026-12-25):** the QR `.png` is larger and always the same size (see
> [Privacy](#privacy)). It was scanned with two programs on the laptop, and from the screen
> with the maintainer's phone. Not from paper yet.
>
> After that, the expected reason to come back is a **real test print** that shows
> something to fix (see [Fixing print issues](#fixing-print-issues)). Roadmap items 6 and
> 7 are on hold: don't start them unless the maintainer asks.
>
> How the card got to where it is:
>
> - **2026-11-26: pre-print review** of two sample PDFs. The card's Latin font is now the
>   embedded Arimo (names like "Łukasz" used to print as garbage), the small print is
>   larger and darker, and Arabic text is drawn 25% larger. Colours stay RGB on purpose.
> - **2026-12-01/02: first real test prints.** The A4 full sheet of EU cards prints at the
>   right size. Details and what is still untested:
>   [Fixing print issues](#fixing-print-issues).
> - **2026-12-09: front redesign**: a bigger name, phone numbers in one column, a short
>   thick divider, and a front QR that grows into whatever room the text leaves. See
>   [The front's layout](#the-fronts-layout). Rejected in the mockups: a pale accent panel
>   behind the QR (prints as dots on cheap printers; the room is better spent on a bigger
>   QR) and accent markers before each contact line (they narrow every line).

## What this is

**Contact Card Builder** — a browser-only web app that turns a simple form
(name, title, company, one or more labelled phones, email, links) into:

- a **print-ready PDF business card**,
- optionally a **QR code `.png`**, and
- optionally a **`.vcf` contact file**,

with a toggle for **"PDF only" vs "all files"**, a **card-size dropdown**
(US 3.5×2 in and EU/ISO 85×55 mm), and a **PDF-layout dropdown**: one card per page
(for a print shop) or a full sheet of 10 cards with cut marks for printing at home
(US cards on Letter, EU cards on A4; a gap between columns and accent-bar bleed make
hand cutting forgiving — `layoutSheet()` / `drawBleed()` in `app.js`).

It is a browser re-implementation of the desktop Python script that originally
produced these files (vCard → QR → PDF). The `.vcf` is the **source of truth**;
the QR encodes the exact same vCard text.

The UI is **bilingual (English + Arabic)** with a language toggle. Arabic flips the
whole layout to right-to-left and renders in the vendored **Amiri** font, in both the
PDF and the live preview. The preview is drawn from the **same layout** as the PDF:
`layoutCard()` in `app.js` computes every element once, in PDF points, and both
`buildPdf()` (jsPDF) and `renderPreview()` (an SVG whose viewBox is the card in points)
draw that list — so what you see is what prints.

## Hard constraints

- **Browser-only.** No backend, no server code, no database.
- **No build step, no bundler, no Node toolchain.** You never need `npm install`
  to run or ship this. Open `index.html` and it works.
- **Hostable free on GitHub Pages** as plain static files, with relative paths only.
- **What is typed never leaves the device.** No requests to other sites, no tracking, no
  sign-up. The browser enforces it (see [Privacy](#privacy)).
- **Works offline**: after the first visit to the site, and opened from disk.
- **Never claim that something works before it was tested**, in the README, the app or a
  commit message.
- Third-party libraries are **vendored** into `lib/` (committed, served by Pages),
  not loaded from a CDN. See `lib/README.md`.

## Conventions

- Plain **HTML / CSS / JS**. No framework. **2-space indentation.**
- **Classic `<script>` tags** (not ES modules), so the app also works when opened
  directly via `file://`. Libraries load **before** `app.js`.
- App logic lives in `app.js`; styles in `style.css`; markup in `index.html`. No `style="…"`
  and no scripts in the markup: the security policy blocks them.
- **After any change to the app's files, update `VERSION` in `sw.js`** (see
  [Offline and install](#offline-and-install)); `tests.html` says what to write.
- Vendored libs are **pinned to a version** and documented in `lib/README.md`.
- **vCard for max import compatibility:** plain `TEL` lines (mirrors the original
  Python script). The QR encodes the exact vCard string.
- **Commit after each small, testable feature** with a short imperative message
  (e.g. `feat: build the vCard string from the form`).
- Keep it approachable — this is a first open-source / learning project; favor
  clear, readable code over clever code.

## Design work

For any visual / UI change, load the **`frontend-design`** skill (Anthropic's plugin for
Claude Code; the repo has no copy of it). Its guidance applies within these project
rules, which win on conflict:

- **The card preview must keep matching the PDF.** Change the card only in
  `layoutCard()` in `app.js`; both the PDF and the preview draw from it. Restyle the
  *app around the card* freely, but never position card content with CSS. New card
  content must keep `layoutCard()`'s `fits` flag honest (it drives the "doesn't fit"
  warning), and must not change cards that already fit.
- **No CDN fonts or assets.** A new typeface must be vendored into `lib/` as `.woff2`
  (with its license, version and source recorded in `lib/README.md`). The app UI uses
  **Readex Pro** (one family, Latin + Arabic); don't add another UI family.
- **The UI never uses the accent color.** App chrome is neutral ink/paper (light and
  dark via `prefers-color-scheme`); the accent appears only on the card and swatches.
- **Bilingual + RTL.** Every layout must work in English and Arabic: use logical
  properties (`inline-start/end`, `margin-inline-*`), never hard-coded left/right, and
  add any new UI text to both languages in the i18n table in `app.js`.
- **The brand purple `#6a35c9` is in two places only**: the icon for installing
  (`icons/`), and the "Purple" chip, which is the default card color (`DEFAULT_ACCENT`).
  Until version 1.1 that chip was `#732da0`; a card that was saved with it keeps it.
- **The accent color is user-editable** — the UI must look right with any accent, so
  don't build the palette around the default purple.
- Quality floor: responsive to phone width, visible keyboard focus,
  `prefers-reduced-motion` respected, WCAG AA contrast.
- Check changes in a real browser in both languages and both card sizes before committing.

## Project structure

```
index.html     # markup; loads style.css, then vendored libs, then app.js
style.css      # all styles
app.js         # all app logic (vCard, QR, PDF, i18n, live preview)
sw.js          # the service worker: keeps a copy of the app for offline use
offline.js     # the page's side of it: offers a new version, and the install button
manifest.webmanifest  # name, icons and colors for installing
icons/         # icons for installing, made from icon.svg; select-arrow.svg for style.css
tests.html     # dev page: open in a browser to run tests.js against app.js
tests.js       # tiny test runner + tests (uses window.ContactCard, and sw.js)
favicon.svg    # tab icon (the header logo on a pixel grid)
lib/           # vendored third-party libs (qrcode-generator, jsPDF, Amiri + Arimo + Readex Pro fonts) + README
docs/          # README assets (screenshot.png)
README.md      # user-facing intro, usage, local run, deploy
LICENSE        # MIT
```

## Roadmap (one commit per step)

The original build (v1: scaffold → form → vCard → QR → PDF → downloads → polish →
GitHub Pages) shipped first; see git history. A second round was planned on 2026-11-16.
Steps 1–5 shipped then, and step 8 in version 1.1 (2026-12-24); **6 and 7 are on hold**
(since 2026-11-17).

1. ✅ **Remember the form between visits** — the whole form is saved to
   `localStorage` and restored on load (same try/catch pattern as the saved language;
   the app still works without storage). **"Clear form"** asks for confirmation first,
   and switching language never clears what was typed.
2. ✅ **Company field** — optional; shown on the card (via `layoutCard()`) and written
   to the vCard as `ORG`, so it lands in the QR too.
3. ✅ **QR density warning** — warns (never blocks) when a printed QR module would be
   under 0.4 mm (`QR_MIN_MODULE_MM`) at the chosen card size, and suggests fewer links
   or unticking "links in QR". `layoutCard()` also tightens the contact-line spacing on
   crowded cards and returns `fits: false` when text still runs off the card or into
   the QR; the same warning bar says so. Cards that already fit print exactly as before.
   *On-screen check (2026-11-16, PDF in Brave):* the warned US card with 5 links
   (0.39 mm modules) only scanned from 250% zoom; the unwarned EU one (0.42 mm) from
   110%. The threshold seems about right, but no printed card has been scanned yet.
4. ✅ **Test page** — `tests.html` runs `tests.js` (a tiny runner + tests) in the
   browser: vCard building and escaping, URLs, Arabic detection, `layoutCard` fit,
   `qrScanCheck`, the back side and file names. **Open it and check it's all green
   before committing a change to `app.js`**, and add tests for new logic there.
5. ✅ **Back side, one-card PDF only, off by default** — "Back of the card"
   (`back: "none" | "qr" | "other"`, saved with the form) adds a second PDF page.
   `layoutCard(data, lang, qr, "back")` lays it out; `hasBack()` gates page 2, the
   preview's Front/Back switch (it flips the card) and the `card-2-sided_…` file name.
   The full sheet stays front-only (duplex alignment would have to be tested on real
   printers first). With the back blank, every PDF is byte-identical to before.
   - *Large QR* (`layoutBack()`): centered QR, accent bar on the far edge (a card turns
     over like a page). Since the 2026-12-09 redesign, the front's QR can be as big as
     this one. The back's is bigger only when a long line shrinks the front's.
   - *Card in the other language* (2026-11-17): 3 optional fields
     (name / title / company in the other language; empty → the front's text). Phone
     labels are translated through `PHONE_LABELS` pairs; custom ones print as
     "Phone"/"هاتف" unless already in the back's script. The back gets **its own QR**
     from the back's details (`backCardData()` → `buildVCard()`), so scanning it saves
     the contact in the back's language; the `.vcf` and QR `.png` downloads stay the
     front's. The UI language decides the front's, so the language toggle swaps each
     filled pair and known labels (`swapCardLanguages()`).

**Shipped out of order, in version 1.1 (2026-12-24):**

8. ✅ **Work offline on GitHub Pages, and be installable** — manifest + service worker. It
   was rated low value on 2026-11-17, because `file://` already works offline and a service
   worker can keep serving old versions after a push. The maintainer asked for it anyway,
   and the second worry is handled: a new version is offered as soon as it's ready. See
   [Offline and install](#offline-and-install).

**On hold (2026-11-17) — start only if the maintainer asks:**

6. *Logo on the back side* — upload an image for the back. Never on the front (crowds
   the layout) and never in the vCard (bloats the QR). Undecided if it comes back: a
   4th "Back of the card" option (logo alone, centered) or a logo beside the large QR,
   and a fixed size or a size choice. A logo would also need its own `localStorage`
   key, so a full storage quota can't stop the form from being saved.
7. *More UI languages* via the i18n table, plus a short `CONTRIBUTING.md`. A new
   right-to-left script would also need a vendored card font (as Amiri is for Arabic).

**Decided against (don't re-propose without a new reason):**
- *Import a `.vcf` into the form* — step 1 covers the need; not worth the complexity.
- *Converting the card's colours to CMYK in the app* (2026-11-26) — without the
  shop's colour profile a formula does worse than the shop's own conversion, and home
  printers take RGB anyway. If a shop print shows coloured fringes on the QR code or
  the small text, the fix is to write only the neutrals (`CARD_INK`, `CARD_GREY`, the
  QR, cut marks) as black-only CMYK (jsPDF's 4-argument `setFillColor` /
  `setTextColor`), keeping the accent RGB.
- *Bleed / crop marks on the one-card PDF* — keeps the PDF exactly card-sized. Revisit
  only if a print shop asks for bleed, and then as an option.

## Offline and install

`sw.js` is a small hand-written service worker, with no library. It saves every file in
`FILES` and answers from that copy first.

- **After changing any file of the app, change `VERSION` in `sw.js`**, or people keep the
  old version. It's a fingerprint of the files: `tests.html` fails when it's wrong, and says
  what to write. A new file goes into `FILES` too; a test checks that nothing is missing.
- **A complete copy or none.** The service worker checks the fingerprint before it saves,
  because GitHub Pages can still give some old files for a few minutes after a push. Then it
  tries again on the next visit.
- It reads each file as soon as it arrives. Asking for all of them first and reading later
  got stuck in Brave with a server that sends `Cache-Control: no-store`: the unread answers
  kept all connections busy.
- **A new version is offered at the end of the form** ("Reload"), only while a reload loses
  nothing (`reloadIsSafe()` in `app.js`): the saved form is the one on the screen, or nothing
  was filled in. So with storage blocked, it isn't offered while something is typed.
  Otherwise the new version starts once the app was closed everywhere.
- **The origin is shared** with the other sites on haythamkhalil.dev. Every cache starts with
  `contact-card-builder-`, and only those are ever deleted. Read with `caches.open(name)` and
  then `match()`; a plain `caches.match()` searches the other sites' copies too. The storage
  keys are `ccb-form` and `ccb-lang`. Never call `localStorage.clear()`.
- The install button only shows in browsers that tell the page it can be installed
  (Chromium). In others it's in their menu. Arabic names in the manifest (`name_localized`)
  follow the browser's language, not the switch on the page.
- `theme-color` in `index.html` applies to the installed app only, so a normal browser tab
  looks as before.
- `icons/icon.svg` says how the PNG icons are made from it.
- From disk, Chromium's console says that the manifest was blocked. That changes nothing.

## Privacy

- **The security policy** in `index.html` makes the browser block all requests to other sites,
  and all sending (`connect-src 'none'`). Keep it strict. If a feature needs more, add only
  that one source. jsPDF has code that can load a script from a CDN for functions this app
  doesn't use; the policy would block that too.
- **The PDF says nothing about how it was made.** jsPDF writes its name and version, and the
  exact time with the time zone. It has no setting for that, so `pdfBlob()` overwrites both
  entries with spaces, which keeps all positions in the file right. A test fails if a new
  version of jsPDF writes them differently.
- **Never read a result from a canvas.** The QR `.png` used to come from one. Measured on
  2026-12-24: Brave changed 260 of 324,900 pixels by 1 of 255, and Firefox with
  `privacy.resistFingerprinting` changed all of them, so that code could not be scanned.
  `qrPng()` writes the file from the QR's squares instead.
- **The QR `.png` is always 3000 × 3000 px** (`QR_PNG_SIZE`), and says 300 dpi. Before
  2026-12-25 it was 10 px per square, so its size followed the contact details, and it got
  blurry when enlarged. Every square is a whole number of pixels, and the pixels left over
  widen the white border: 3000 leaves less over than 2000 or 2400 for the usual codes. There
  is no SVG on purpose: the QR in the PDF is already vector, and at this size enlarging only
  softens a thin edge of each square.
- File names still have the local time in them (`fileTimestamp()`), on purpose: they stay
  unique and in order.
- The promise is said in small, quiet text: in the tagline, and at the end of the form. On
  phones only the second sentence of the tagline shows.

## The front's layout

Since 2026-12-09, `layoutCard()` lays out the front like this:

- **The QR is adaptive.** Every line is measured at its normal size first (the name
  at 13 pt). The QR takes the rest of the width, from `QR_SIZE_MIN` (62% of the card's
  height, the size it always had) up to the full height between the margins (the same
  as the back's large QR). The text keeps the full 10 pt gap to it. Only once the QR
  is down to its smallest can a long line run into the gap, as before.
- **The name** is `NAME_SIZE` (16 pt) when the contact lines have room at their normal
  11.5 pt spacing. On a crowded card it steps down toward `NAME_SIZE_CROWDED` (13 pt).
  At 13 pt every line sits exactly where it used to, so no card that used to fit stops
  fitting. A long name still shrinks to fit the width (down to `NAME_SIZE_MIN`, 9 pt).
- **Phone numbers line up** after the widest label, unless that would push a number
  off the card. Then each number follows its own label, as before.
- **The divider** is a short, thick accent bar (`DIVIDER_LENGTH` × `DIVIDER_WIDTH`),
  centered where the old thin rule was.

The rule from the redesign: **nothing gets smaller than before**, so a card that fit
still fits. It was checked by laying out 5,000 generated cards with the old and the new
code. No card stopped fitting, and no QR, name or company got smaller. `tests.js`
covers each rule ("The front's QR, name and phone column").

## Fixing print issues

**Test prints so far:**

- *2026-12-01, A4 full sheet, EU cards, 100% scaling, low-quality printer and paper:*
  height measured 55 mm, but width 86 mm instead of 85. The PDF was checked and is
  exact (A4 page; vertical cut marks 85.000 mm apart, row marks 55.000 mm). Not
  followed up; likely a hand cut drifting into the 6 mm column gap / 2 mm bleed, or
  ruler reading. If a width error is reported again, ask whether the card was cut, and
  have them measure the two outermost vertical cut marks on an uncut sheet (should be
  176 mm; a 1.2% printer stretch would show ~178 mm) or hold a bank card
  (85.6 × 54 mm) against a printed card.
- *2026-12-02, A4 full sheet, EU cards, Arabic card:* the tester reported the size
  accurate and everything good. **Confirmed: the A4 / EU full sheet prints correctly.**
- *2026-12-04, photo of a cut colour print:* the 4 pt accent bar looked too thin and
  dull, so it is now 8 pt (~2.8 mm, `ACCENT_BAR_WIDTH`), front and back.
  Nothing else moved: text still starts 18 pt from the edge (10 pt clear of the bar),
  and the sheet's 2 mm bleed, column gap and cut marks are unchanged (the bleed strip
  widens with the bar on its own).

The 2026-12-02 result still holds for the sheet's size and cut marks: the 8 pt bar and
the 2026-12-09 redesign didn't move them. But **no card with the 8 pt bar or the
redesigned front has been printed yet.** At the next home print, also check the
redesign: is the 16 pt name and the thick divider as good on paper as on screen, does
the bigger QR scan easily, and is there still clear white between it and the cut edge
(at its biggest it reaches the 14 pt margin)? Try an Arabic card too.

Still never printed: the **US card on Letter**, the **one-card PDF at a print shop**
(including the back side), and a QR scan from paper compared at the US
vs EU module sizes (see *QR scan* below). When one of those is printed, check:

- **Full sheet** (Letter / A4, 10 cards): printed at "Actual size" (100%)? A card
  that's the wrong size is almost always the print dialog's "Fit to page", not the
  code. Do the cut marks line up, and is the column gap wide enough to cut by hand?
  Knobs in `app.js`: `SHEET_COLUMN_GAP` (17 pt ≈ 6 mm between columns; rows touch on
  purpose), `SHEET_BLEED` (5.67 pt = 2 mm of accent bar past the card edge),
  `SHEET_MIN_MARGIN` (28 pt ≈ 10 mm from the paper edge; home printers can't print to
  the edge), and the mark `offset` / `len` in `drawCutMarks()`.
- **QR scan**: the front's QR is adaptive (see [The front's layout](#the-fronts-layout)),
  so to test the threshold, keep it at its smallest with a long line. The test card
  with 5 links and a long email (`manyLinks` and `longEmail` in `tests.js`) gives a US
  card warned as dense (0.39 mm modules) and an EU card that isn't (0.42 mm). If the
  warned one scans easily, lower `QR_MIN_MODULE_MM`; if the unwarned one struggles,
  raise it. With a short email, the same links get the biggest QR (0.47 mm US,
  0.52 mm EU).
- **Text near the edges**: contact lines stop at the card's 14 pt (~5 mm) margin `M` in
  `layoutCard()`, because print shops only promise to cut within ~3 mm. The front's
  QR, at its biggest, and its caption also reach that margin at the top and bottom.
- **Small print**: is the caption under the QR (`CAPTION_SIZE`, 6.5 pt) readable, and
  the grey (`CARD_GREY`, `#575c63`, also the company line) solid rather than dotty?
  On an Arabic card, do the title, company and phone labels read about as large as
  the Latin numbers beside them (`ARABIC_TEXT_SCALE`, 1.25; the name isn't scaled)?
- **Fonts**: the card's Latin text is Arimo (`lib/arimo-font.js`) and its Arabic text
  is Amiri. Both are embedded, so the PDF prints the same on any printer and passes a
  print shop's font check. Characters neither font has (Cyrillic, Greek, Chinese…) are
  listed in a warning (`missingGlyphs()`); to support another script, add it to the
  Arimo subset (see `lib/README.md`).
- **Accent colour at a shop**: colours are RGB and shops convert them to CMYK, so a
  bright accent can come out a little duller. Ask the shop for a proof if the exact
  shade matters (see *Decided against* for why the app doesn't convert).

Any change to the card goes through `layoutCard()` only (see Design work). Before
committing, open `tests.html` (all green), and make sure cards that weren't meant to
change still produce the same PDF: build it from the last commit (`git archive HEAD`)
and from the working tree, then compare the bytes, ignoring the `/CreationDate` and
`/ID` lines. (A font change alters every PDF's bytes; then compare the
`layoutCard()` output instead: every position, size and `fits` flag.)

## Running and testing

Just open `index.html` in a browser (double-click works). `tests.html` works that way too,
but shows the tests that need a server as skipped. To run all of them, serve the folder:

```
python3 -m http.server 8010
```

- **`http://localhost:8010/tests.html`** runs everything. Port 8010 is this project's own,
  because each address with its port has its own storage and offline copy.
- **`http://localhost:8010` makes no offline copy**, so that changes show at once.
  **`http://127.0.0.1:8010` makes one**, like the live site: use it to test that part.
- Run the tests in a Chromium browser and in Firefox. Before a release, also check by hand
  or by script: the app with the server switched off, in both languages; the update from the
  version before; and `exiftool` on every kind of download.

## Releases

Versions are git tags on `main`. A push to `main` updates the live site, so the tag comes
last:

1. All tests pass in both browsers, and `VERSION` in `sw.js` is right.
2. Update the README (and its screenshot, if the app looks different) and the status above.
3. Push `main`, then check on the live site that the new version arrived and works.
4. Once the maintainer has checked it on a phone, and reviewed any new Arabic texts:
   `git tag v1.2.0 && git push origin v1.2.0`.
5. On GitHub: Releases → Draft a new release → choose the tag, and paste short notes for
   people who use the app: what is new, not how it was built.

New things people can use raise the middle number (1.2.0), and fixes the last one (1.1.1).

- `v1.0.0`: the app as finished on 2026-12-24, before offline use. Commit "docs: update
  README and LICENSE".
- `v1.1.0`: offline, installable, more private.
