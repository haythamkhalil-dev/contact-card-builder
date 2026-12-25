# Contact Card Builder

Generate a **print-ready PDF business card**, a **QR code**, and a **`.vcf` contact
file** — entirely in your browser. Your details never leave your device: no backend, no
sign-up, no tracking. Fill in a short form, pick a card size, and download. It works
without internet too.

**▶ Try it live: https://haythamkhalil.dev/contact-card-builder/**

![Contact Card Builder — the live card preview on a proofing board with crop marks and size rulers, the form on the right](docs/screenshot.png)

## Features

- **English & Arabic**, with a one-click language toggle. The Arabic card is fully
  right-to-left and rendered in the **Amiri** font — both in the PDF and the live preview.
- **Live preview that matches the PDF**: it's drawn from the same layout as the printed
  card, real QR code included, and updates as you type.
- **PDF business card** in standard sizes — US 3.5×2 in and EU/ISO 85×55 mm.
- **Print at home**: choose a **full sheet of cards** instead of one card per page —
  10 cards with cut marks on **US Letter** (for US cards) or **A4** (for EU cards).
  A small gap between the columns and an accent bar that runs slightly past the card
  edge make it forgiving to cut by hand. Print at "Actual size" (100%), then cut along
  the marks.
- **Optional back side** for the one-card PDF, on a second page ready for
  double-sided printing: a large, easy-to-scan QR code, or the **card in the other
  language** (an English front with an Arabic back, or the other way round), with
  your name, title and company in that language and phone labels translated. The
  preview flips the card over to show it.
- **QR code** that encodes a vCard, so anyone can scan to save your contact. In the PDF
  it's drawn as **vector squares**, so it stays crisp at any print size. On the card
  it's as big as your details leave room for, so it scans easily. The separate `.png` is
  always **3000 × 3000 px** (25.4 cm or 10 in at 300 dpi) with sharp edges, for print and
  design use.
- **`.vcf` contact file** to import the contact directly into any phone or app.
- Name, title and an optional **company** (saved in the contact as `ORG`), plus one or
  more **labelled phone numbers**, email and links — add/remove rows freely.
- Choose whether your **links go into the QR code and `.vcf`** too. They always print on
  the card; leaving them out makes a simpler QR that older phones scan more reliably.
- A **warning when the QR gets too dense** to scan reliably at the chosen card size,
  with a suggestion for how to simplify it.
- A toggle for **"PDF only"** vs **"all files"** (PDF + QR `.png` + `.vcf`).
- **Accent color** from a row of print-friendly swatches, or any custom color.
- **Ready for a print shop too**: the PDF embeds its fonts, so names in Polish,
  Turkish, Vietnamese and other Latin-script languages print correctly everywhere, and
  the app warns about characters the card can't print. Colours are RGB; shops convert
  them for their inks, so a bright accent may print a little duller. Ask for a proof if
  the exact shade matters.
- **Remembers your details** between visits. They're saved only in your browser
  (`localStorage`), never sent anywhere; **Clear form** wipes them.
- **Works offline** after the first visit, and can be **installed** like an app.
- **Private by design**: a strict security policy makes the browser itself block every
  request to another site, and the files say nothing about the program, the time or the
  time zone they were made in.
- **Light and dark mode** that follow your system setting (the card always stays white,
  as it prints), plus light inline **validation**.

The `.vcf` is the source of truth; the QR encodes the exact same vCard text, using plain
`TEL` lines for maximum import compatibility across phones and apps.

## How it works

- 100% client-side: plain HTML, CSS, and JavaScript — **no build step, no backend, no
  framework.**
- Built on [jsPDF](https://github.com/parallax/jsPDF) and
  [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), plus the
  [Amiri](https://github.com/alif-type/amiri) Arabic font and the
  [Arimo](https://github.com/googlefonts/Arimo) font for the card, and
  [Readex Pro](https://github.com/ThomasJockin/readexpro) for the app's own interface
  (Latin + Arabic) — all **vendored locally** in
  [`lib/`](lib/) so the app is self-contained and works offline.
- The card is laid out once, in PDF points. The PDF and the live preview (an SVG) both
  draw from that one layout, in the same embedded fonts (Arimo for Latin, Amiri for
  Arabic), so the preview shows exactly how everything will fit on the printed card.

- After the first visit, a service worker keeps a copy of the app, so it opens without
  internet. When there is a new version, it says so at the end of the form.
- To install it, press "Install as an app" at the end of the form. If your browser doesn't
  show that, look for "Install" or "Add to Home screen" in its menu.

## Run it locally

Clone or download the repo, then **open `index.html` in your browser** — that's it
(double-clicking the file works).

For a closer-to-production check, serve the folder over http:

```sh
python3 -m http.server 8010
```

…then open `http://localhost:8010`. (The offline copy is only made at
`http://127.0.0.1:8010`, so that your changes show right away at the other address.)

## Run the tests

Open **`tests.html`** in your browser (again, double-clicking works). It checks the
vCard text, link and Arabic handling, whether cards fit and their QR scans, and what is
in the downloaded files, then lists each test as PASS or FAIL. Nothing to install: the
tests live in `tests.js` and call the app through `window.ContactCard`. The tests for
offline use and the security policy need a server, so they show as SKIP when the page is
opened from disk. Serve the folder as above to run them too.

After changing a file of the app, one test fails on purpose and tells you the new version
to write in `sw.js`. Without it, visitors would keep their old offline copy.

## Deploy your own (GitHub Pages — free)

Because it's just static files, you can host your own copy for free:

1. **Fork** this repo (or push your own copy) to GitHub.
2. In the repo, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Select branch **`main`**, folder **`/ (root)`**, and click **Save**.
5. Wait ~1 minute; GitHub shows your live URL
   (`https://<your-username>.github.io/contact-card-builder/`).

Every push to `main` redeploys automatically.

## Project layout

```
index.html   # markup; loads style.css, then the vendored libs, then app.js
style.css    # all styles
app.js       # all app logic (vCard, QR, PDF, preview, validation)
sw.js        # service worker: keeps a copy of the app for offline use
offline.js   # offers a new version, and the install button
manifest.webmanifest  # name, icons and colors for installing
icons/       # icons for installing
tests.html   # open in a browser to run the tests in tests.js
tests.js     # a tiny test runner + the tests
favicon.svg  # browser tab icon
lib/         # vendored libraries (qrcode-generator, jsPDF, Amiri + Arimo + Readex Pro fonts) + notes
docs/        # README assets (screenshot)
```

## License

[MIT](LICENSE) © 2026 Haytham Khalil
